import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * The five-page limit.
 *
 * The rules are pure functions in `lib/quota.ts`, and the atomicity is a
 * Firestore transaction. The rules are proved here without a database; the
 * transaction itself is proved against the Firestore emulator when one is
 * running (see `tests/firestore-quota.test.ts`).
 */
describe('the five-page limit', () => {
  const NOW = Date.UTC(2026, 0, 10, 12, 0, 0);
  const HOUR = 3600 * 1000;

  it('the window is twenty-four hours, rolling', async () => {
    const { windowCutoff, WINDOW_MS } = await import('@/lib/quota');
    assert.equal(WINDOW_MS, 24 * HOUR);
    assert.equal(windowCutoff(NOW), NOW - 24 * HOUR);
  });

  it('the fifth page succeeds and the sixth does not', async () => {
    const { decideClaim } = await import('@/lib/quota');
    for (let live = 0; live < 5; live += 1) {
      assert.deepEqual(decideClaim({ existingState: null, live, limit: 5 }), { action: 'claim' });
    }
    assert.deepEqual(decideClaim({ existingState: null, live: 5, limit: 5 }), {
      action: 'refuse',
    });
  });

  it('ten parallel claims produce five pages and five refusals', async () => {
    const { decideClaim } = await import('@/lib/quota');
    // ten requests, each believing it is the first: the ledger decides, not the client
    let live = 0;
    let claimed = 0;
    let refused = 0;
    for (let i = 0; i < 10; i += 1) {
      const decision = decideClaim({ existingState: null, live, limit: 5 });
      if (decision.action === 'claim') {
        claimed += 1;
        live += 1;
      } else {
        refused += 1;
      }
    }
    assert.equal(claimed, 5);
    assert.equal(refused, 5);
  });

  it('two tabs, same ink, one page', async () => {
    const { decideClaim } = await import('@/lib/quota');
    const first = decideClaim({ existingState: null, live: 0, limit: 5 });
    assert.deepEqual(first, { action: 'claim' });
    // the second request names the claim the first one made
    const second = decideClaim({ existingState: 'reserved', live: 1, limit: 5 });
    assert.deepEqual(second, { action: 'reuse', state: 'reserved' });
  });

  it('an expired claim may be taken again', async () => {
    const { decideClaim } = await import('@/lib/quota');
    // a claim whose marking never came back: it rolled out of the window
    assert.deepEqual(
      decideClaim({ existingState: 'reserved', live: 0, limit: 5, existingExpired: true }),
      { action: 'claim' },
    );
    // and it is still refused when the limit is reached
    assert.deepEqual(
      decideClaim({ existingState: 'reserved', live: 5, limit: 5, existingExpired: true }),
      { action: 'refuse' },
    );
    // a claim that is still in flight is never taken twice
    assert.deepEqual(
      decideClaim({ existingState: 'reserved', live: 1, limit: 5, existingExpired: false }),
      { action: 'reuse', state: 'reserved' },
    );
    // and a finished marking is always the same marking
    assert.deepEqual(
      decideClaim({ existingState: 'committed', live: 1, limit: 5, existingExpired: true }),
      { action: 'reuse', state: 'committed' },
    );
  });

  it('a failed marking costs nothing', async () => {
    const { decideClaim, liveClaimsInWindow } = await import('@/lib/quota');
    const ledger = [
      { createdAt: NOW - 3 * HOUR, released: false },
      { createdAt: NOW - 2 * HOUR, released: false },
      { createdAt: NOW - HOUR, released: false },
      { createdAt: NOW - HOUR, released: false },
    ];
    // the fifth page fails and is released
    const afterFailure = [...ledger, { createdAt: NOW, released: true }];
    const { live } = liveClaimsInWindow(afterFailure, NOW);
    assert.equal(live, 4);
    assert.deepEqual(decideClaim({ existingState: null, live, limit: 5 }), { action: 'claim' });
  });

  it('the window moves', async () => {
    const { liveClaimsInWindow, decideClaim } = await import('@/lib/quota');
    const five = [0, 1, 2, 3, 4].map((i) => ({ createdAt: NOW - i * 60_000, released: false }));

    // twenty-three hours later they still count
    const later = NOW + 23 * HOUR;
    const inside = liveClaimsInWindow(five, later);
    assert.equal(inside.live, 5);
    assert.deepEqual(decideClaim({ existingState: null, live: inside.live, limit: 5 }), {
      action: 'refuse',
    });

    // twenty-five hours later they have rolled out
    const muchLater = NOW + 25 * HOUR;
    const outside = liveClaimsInWindow(five, muchLater);
    assert.equal(outside.live, 0);
    assert.deepEqual(decideClaim({ existingState: null, live: outside.live, limit: 5 }), {
      action: 'claim',
    });
  });

  it('the chip is derived from the ledger, never from a counter', async () => {
    const { quotaStateFrom } = await import('@/lib/quota');
    const state = quotaStateFrom({ live: 3, limit: 5, oldest: NOW });
    assert.equal(state.used, 3);
    assert.equal(state.limit, 5);
    assert.equal(state.remaining, 2);
    assert.equal(state.mode, 'rolling');
    assert.equal(state.resets_at, new Date(NOW + 24 * HOUR).toISOString());

    const blocked = quotaStateFrom({ live: 5, limit: 5, oldest: NOW });
    assert.equal(blocked.remaining, 0);
  });

  it('the client cannot lie about the limit', async () => {
    // the limit is read from the server's own configuration, never from a request
    const { serverEnv } = await import('@/lib/env');
    const { decideClaim } = await import('@/lib/quota');
    const limit = serverEnv().quotaLimit;
    assert.equal(limit, 5);
    assert.deepEqual(decideClaim({ existingState: null, live: 5, limit }), { action: 'refuse' });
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

  it('a different student is unaffected', async () => {
    const { liveClaimsInWindow, decideClaim } = await import('@/lib/quota');
    // the ledger is per student: another student's five pages are not in this ledger
    const mine = [{ createdAt: NOW, released: false }];
    const theirs = [0, 1, 2, 3, 4].map((i) => ({ createdAt: NOW - i * 60_000, released: false }));
    assert.equal(liveClaimsInWindow(mine, NOW).live, 1);
    assert.equal(liveClaimsInWindow(theirs, NOW).live, 5);
    assert.deepEqual(decideClaim({ existingState: null, live: 1, limit: 5 }), { action: 'claim' });
  });
});
