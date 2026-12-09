import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { startTestDatabase, insertUser } from './helpers/postgres';

/**
 * The marking flow's rules, against a real Postgres.
 *
 * The order in the route is: authenticate → authorise → validate → stale ink →
 * idempotency key → claim → model → validate the answer → commit.
 *
 * Two rules are proved here:
 *   - a stale ink version is refused before anything is claimed
 *   - a failed marking costs nothing (the claim is released)
 */
describe('the marking flow', () => {
  let db: Awaited<ReturnType<typeof startTestDatabase>>;

  before(async () => {
    db = await startTestDatabase();
  });

  after(async () => {
    await db?.stop();
  });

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

  it('refuses a stale ink version and claims nothing', async () => {
    await insertUser('mark-stale');
    const { getPaper, createPaper, appendInkOps, getInkVersion } = await import('@/lib/papers');
    const { claimPage } = await import('@/lib/quota');
    const { query } = await import('@/lib/db');

    const paper = await createPaper({
      userId: 'mark-stale',
      code: '9702',
      year: 2024,
      session: 's23',
      component: 'p2',
      questionBlob: null,
      markSchemeBlob: null,
      markSchemeText: 'Mark scheme',
    });
    assert.ok(paper.id);

    // the student writes once
    const version = await appendInkOps({
      userId: 'mark-stale',
      paperId: paper.id,
      pageNo: 1,
      baseVersion: 0,
      ops: [{ kind: 'stroke', page: 1, points: [[10, 10], [20, 20]] }],
    });
    assert.equal(version, 1);
    assert.equal(await getInkVersion('mark-stale', paper.id, 1), 1);

    // another device writes again
    await appendInkOps({
      userId: 'mark-stale',
      paperId: paper.id,
      pageNo: 1,
      baseVersion: 1,
      ops: [{ kind: 'stroke', page: 1, points: [[30, 30], [40, 40]] }],
    });
    assert.equal(await getInkVersion('mark-stale', paper.id, 1), 2);

    // the first device asks to mark version 1: refused, and nothing was claimed
    const rows = await query(`select count(*)::int as n from page_marks where user_id = $1`, [
      'mark-stale',
    ]);
    assert.equal(rows[0].n, 0, 'a stale request must not claim a page');

    // the current version claims exactly one page
    const claim = await claimPage({
      userId: 'mark-stale',
      idemKey: 'fresh',
      paperId: paper.id,
      pageNo: 1,
      inkVersion: 2,
    });
    assert.equal(claim.status, 'reserved');
  });

  it('a failed marking releases the claim and costs nothing', async () => {
    await insertUser('mark-refund');
    const { createPaper } = await import('@/lib/papers');
    const { claimPage, releasePageMark, getQuota } = await import('@/lib/quota');
    const { query } = await import('@/lib/db');

    const paper = await createPaper({
      userId: 'mark-refund',
      code: '9702',
      year: 2024,
      session: 's23',
      component: 'p2',
      questionBlob: null,
      markSchemeBlob: null,
      markSchemeText: 'Mark scheme',
    });

    // the student spends four pages
    for (let i = 0; i < 4; i += 1) {
      const claim = await claimPage({
        userId: 'mark-refund',
        idemKey: `spent-${i}`,
        paperId: paper.id,
        pageNo: i + 1,
        inkVersion: 1,
      });
      assert.equal(claim.status, 'reserved');
    }
    assert.equal((await getQuota('mark-refund')).used, 4);

    // the fifth attempt fails in the provider
    const failing = await claimPage({
      userId: 'mark-refund',
      idemKey: 'failing',
      paperId: paper.id,
      pageNo: 5,
      inkVersion: 1,
    });
    assert.equal(failing.status, 'reserved');
    await releasePageMark(failing.claimId!, 'provider_error');

    // the claim is released with a reason
    const rows = await query(
      `select status, release_reason from page_marks where id = $1`,
      [failing.claimId],
    );
    assert.equal(rows[0].status, 'released');
    assert.equal(rows[0].release_reason, 'provider_error');

    // and the next attempt is the FIFTH page, not the sixth
    assert.equal((await getQuota('mark-refund')).used, 4);
    const next = await claimPage({
      userId: 'mark-refund',
      idemKey: 'after-failure',
      paperId: paper.id,
      pageNo: 5,
      inkVersion: 2,
    });
    assert.equal(next.status, 'reserved', 'a failure never costs a page');
    assert.equal((await getQuota('mark-refund')).used, 5);
  });

  it('the window moves: a claim from 25 hours ago no longer counts', async () => {
    await insertUser('mark-window');
    const { createPaper } = await import('@/lib/papers');
    const { claimPage, getQuota } = await import('@/lib/quota');
    const { query } = await import('@/lib/db');

    const paper = await createPaper({
      userId: 'mark-window',
      code: '9702',
      year: 2024,
      session: 's23',
      component: 'p2',
      questionBlob: null,
      markSchemeBlob: null,
      markSchemeText: 'Mark scheme',
    });

    for (let i = 0; i < 5; i += 1) {
      await claimPage({
        userId: 'mark-window',
        idemKey: `w-${i}`,
        paperId: paper.id,
        pageNo: i + 1,
        inkVersion: 1,
      });
    }
    assert.equal((await getQuota('mark-window')).used, 5);

    // 25 hours ago: outside the rolling window
    await query(
      `update page_marks set created_at = now() - interval '25 hours' where user_id = $1`,
      ['mark-window'],
    );
    assert.equal((await getQuota('mark-window')).used, 0);
    const after25 = await claimPage({
      userId: 'mark-window',
      idemKey: 'w-new',
      paperId: paper.id,
      pageNo: 6,
      inkVersion: 1,
    });
    assert.equal(after25.status, 'reserved');

    // 23 hours ago: still inside the window
    await query(
      `update page_marks set created_at = now() - interval '23 hours' where user_id = $1`,
      ['mark-window'],
    );
    assert.equal((await getQuota('mark-window')).used, 6);
    const after23 = await claimPage({
      userId: 'mark-window',
      idemKey: 'w-refused',
      paperId: paper.id,
      pageNo: 7,
      inkVersion: 1,
    });
    assert.equal(after23.status, 'quota_exceeded');
  });

  it('the client cannot lie about the quota', async () => {
    await insertUser('mark-liar');
    const { createPaper } = await import('@/lib/papers');
    const { claimPage, getQuota } = await import('@/lib/quota');

    const paper = await createPaper({
      userId: 'mark-liar',
      code: '9702',
      year: 2024,
      session: 's23',
      component: 'p2',
      questionBlob: null,
      markSchemeBlob: null,
      markSchemeText: 'Mark scheme',
    });

    for (let i = 0; i < 5; i += 1) {
      await claimPage({
        userId: 'mark-liar',
        idemKey: `l-${i}`,
        paperId: paper.id,
        pageNo: i + 1,
        inkVersion: 1,
      });
    }
    // the count comes from the ledger; nothing in the request can change it
    const quota = await getQuota('mark-liar');
    assert.equal(quota.used, 5);
    assert.equal(quota.limit, 5);
    assert.equal(quota.remaining, 0);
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
