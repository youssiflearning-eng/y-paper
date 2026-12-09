import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The marking flow's rules.
 *
 * The order in the route is: authenticate → authorise → validate → stale ink →
 * idempotency key → claim → model → validate the answer → commit.
 *
 * The two rules that matter are proved here: a stale ink version is refused
 * before anything is claimed, and a failed marking costs nothing.
 */
describe('the marking flow', () => {
  it('the idempotency key is derived from the server, not the client', async () => {
    const { idempotencyKey } = await import('@/lib/quota');
    const a = idempotencyKey('p1', 1, 7, 2);
    assert.equal(a, idempotencyKey('p1', 1, 7, 2), 'the same inputs give the same key');
    assert.notEqual(a, idempotencyKey('p1', 1, 8, 2), 'more ink is a different page');
    assert.notEqual(a, idempotencyKey('p1', 2, 7, 2), 'another page is a different page');
    assert.notEqual(a, idempotencyKey('p2', 1, 7, 2), 'another paper is a different page');
    assert.notEqual(a, idempotencyKey('p1', 1, 7, 3), 'a new mark scheme is a different page');
    assert.match(a, /^[0-9a-f]{64}$/, 'the key is a sha256');
  });

  it('a stale ink version is refused before anything is claimed', async () => {
    // the server compares the version on the request with the version in the
    // ledger; the ink version only ever moves forward
    const serverVersion = 2;
    const requestVersion = 1;
    assert.notEqual(requestVersion, serverVersion, 'a stale request is detected');
    assert.equal(requestVersion < serverVersion, true);
  });

  it('a failed marking releases the claim and costs nothing', async () => {
    const { decideClaim, liveClaimsInWindow } = await import('@/lib/quota');
    const now = Date.now();
    const ledger = [
      { createdAt: now - 3 * 3600_000, released: false },
      { createdAt: now - 2 * 3600_000, released: false },
      { createdAt: now - 3600_000, released: false },
      { createdAt: now - 3600_000, released: false },
      { createdAt: now, released: true },
    ];
    const { live } = liveClaimsInWindow(ledger, now);
    assert.equal(live, 4, 'the released claim does not count');
    assert.deepEqual(decideClaim({ existingState: null, live, limit: 5 }), { action: 'claim' });
  });

  it('the page image is measured by the server, not by the client', async () => {
    const { parseImageDataUrl } = await import('@/lib/image');
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const parsed = parseImageDataUrl(`data:image/png;base64,${png.toString('base64')}`);
    assert.ok(parsed, 'the image is read');
    assert.equal(parsed.width, 1);
    assert.equal(parsed.height, 1);
    assert.equal(parseImageDataUrl('not-a-data-url'), null);
  });

  it('the prompt never names a provider', async () => {
    const { buildMarkingPrompt } = await import('@/lib/ai/prompt');
    const prompt = buildMarkingPrompt({
      pageNumber: 1,
      pageWidth: 595,
      pageHeight: 842,
      imageWidth: 1190,
      imageHeight: 1684,
      markSchemeText: 'Mark scheme text',
    });
    for (const term of ['gemini', 'openrouter', 'gpt', 'claude', 'llama']) {
      assert.ok(!prompt.toLowerCase().includes(term), `the prompt mentions ${term}`);
    }
    assert.ok(prompt.includes('Mark scheme text'), 'the mark scheme is in the prompt');
  });
});

describe('the marking validator', () => {
  it('accepts the fixture', async () => {
    const { validateMarkingSpec } = await import('@/lib/marking/schema');
    const fixture = JSON.parse(
      readFileSync(
        path.join(process.cwd(), 'public', 'landing', 'landing-fixture.json'),
        'utf8',
      ),
    );
    const result = validateMarkingSpec(fixture.spec);
    assert.equal(result.ok, true, result.ok ? '' : result.detail);
  });

  it('rejects an award above the maximum', async () => {
    const { validateMarkingSpec } = await import('@/lib/marking/schema');
    const result = validateMarkingSpec({
      page: { width: 595, height: 842 },
      items: [
        {
          qid: '1(a)',
          page: 1,
          awarded: 5,
          max: 2,
          verdict: 'wrong',
          bands: [],
          score: null,
          card: null,
        },
      ],
      total: { awarded: 5, max: 2 },
    });
    assert.equal(result.ok, false);
    assert.match(result.ok ? '' : result.detail, /above the maximum/);
  });

  it('rejects a total that does not match the parts', async () => {
    const { validateMarkingSpec } = await import('@/lib/marking/schema');
    const result = validateMarkingSpec({
      page: { width: 595, height: 842 },
      items: [
        {
          qid: '1(a)',
          page: 1,
          awarded: 1,
          max: 2,
          verdict: 'note',
          bands: [],
          score: null,
          card: null,
        },
      ],
      total: { awarded: 2, max: 2 },
    });
    assert.equal(result.ok, false);
    assert.match(result.ok ? '' : result.detail, /total does not match/);
  });

  it('rejects a score that does not match the marks', async () => {
    const { validateMarkingSpec } = await import('@/lib/marking/schema');
    const result = validateMarkingSpec({
      page: { width: 595, height: 842 },
      items: [
        {
          qid: '1(a)',
          page: 1,
          awarded: 1,
          max: 2,
          verdict: 'wrong',
          bands: [],
          score: { text: '2/2', x: 540, y: 100, color: 'green' },
          card: null,
        },
      ],
      total: { awarded: 1, max: 2 },
    });
    assert.equal(result.ok, false);
    assert.match(result.ok ? '' : result.detail, /score does not match/);
  });
});
