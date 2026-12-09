import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDatabase, insertUser, insertMarkRun } from './helpers/postgres';

/**
 * The quota, against a real Postgres.
 *
 * Five corrected pages per user per rolling 24 hours. The server counts them.
 * Nothing in the browser can change the count.
 */
describe('the five-page limit', () => {
  let db: Awaited<ReturnType<typeof startTestDatabase>>;

  before(async () => {
    db = await startTestDatabase();
  });

  after(async () => {
    await db?.stop();
  });

  async function freshUser(id: string) {
    await insertUser(id);
    const { query } = await import('@/lib/db');
    await query(`delete from page_marks where user_id = $1`, [id]);
  }

  it('counts the ledger, not a counter column', async () => {
    await freshUser('quota-count');
    const { getQuota, claimPage, commitPageMark } = await import('@/lib/quota');
    const { createPaper } = await import('@/lib/papers');
    const paper = await createPaper({
      userId: 'quota-count',
      code: '9702',
      year: 2024,
      session: 's23',
      component: 'p2',
      questionBlob: null,
      markSchemeBlob: null,
      markSchemeText: 'Mark scheme',
    });

    const before = await getQuota('quota-count');
    assert.equal(before.used, 0);
    assert.equal(before.remaining, 5);
    assert.equal(before.mode, 'rolling');

    const claim = await claimPage({
      userId: 'quota-count',
      idemKey: 'k1',
      paperId: paper.id,
      pageNo: 1,
      inkVersion: 1,
    });
    assert.equal(claim.status, 'reserved');
    await insertMarkRun('run-1', paper.id, 'quota-count');
    await commitPageMark(claim.claimId!, 'run-1');

    const after = await getQuota('quota-count');
    assert.equal(after.used, 1);
    assert.equal(after.remaining, 4);
  });

  it('allows exactly five pages and refuses the sixth', async () => {
    await freshUser('quota-five');
    const { claimPage } = await import('@/lib/quota');

    for (let page = 1; page <= 5; page += 1) {
      const claim = await claimPage({
        userId: 'quota-five',
        idemKey: `key-${page}`,
        paperId: 'p1',
        pageNo: page,
        inkVersion: 1,
      });
      assert.equal(claim.status, 'reserved', `page ${page} should be allowed`);
    }

    const sixth = await claimPage({
      userId: 'quota-five',
      idemKey: 'key-6',
      paperId: 'p1',
      pageNo: 6,
      inkVersion: 1,
    });
    assert.equal(sixth.status, 'quota_exceeded');
    assert.equal(sixth.claimId, null);
  });

  it('serialises parallel claims: ten tabs produce five pages and five refusals', async () => {
    await freshUser('quota-parallel');
    const { claimPage } = await import('@/lib/quota');

    const claims = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        claimPage({
          userId: 'quota-parallel',
          idemKey: `parallel-${i}`,
          paperId: 'p1',
          pageNo: i + 1,
          inkVersion: 1,
        }),
      ),
    );

    const reserved = claims.filter((c) => c.status === 'reserved');
    const refused = claims.filter((c) => c.status === 'quota_exceeded');
    assert.equal(reserved.length, 5, 'exactly five claims may be reserved');
    assert.equal(refused.length, 5, 'the other five are refused');
  });

  it('refunds a released claim: a failure never costs a page', async () => {
    await freshUser('quota-refund');
    const { claimPage, releasePageMark, getQuota } = await import('@/lib/quota');

    const claim = await claimPage({
      userId: 'quota-refund',
      idemKey: 'refund-1',
      paperId: 'p1',
      pageNo: 1,
      inkVersion: 1,
    });
    assert.equal(claim.status, 'reserved');

    await releasePageMark(claim.claimId!, 'provider_error');
    const quota = await getQuota('quota-refund');
    assert.equal(quota.used, 0, 'a released claim is not counted');
    assert.equal(quota.remaining, 5);
  });

  it('is idempotent: the same ink twice costs one page', async () => {
    await freshUser('quota-idem');
    const { claimPage, getQuota } = await import('@/lib/quota');

    const first = await claimPage({
      userId: 'quota-idem',
      idemKey: 'same-key',
      paperId: 'p1',
      pageNo: 1,
      inkVersion: 7,
    });
    const second = await claimPage({
      userId: 'quota-idem',
      idemKey: 'same-key',
      paperId: 'p1',
      pageNo: 1,
      inkVersion: 7,
    });

    assert.equal(first.status, 'reserved');
    assert.equal(second.alreadyClaimed, true);
    assert.equal(second.claimId, first.claimId);
    const quota = await getQuota('quota-idem');
    assert.equal(quota.used, 1, 'a double tap costs one page, not two');
  });

  it('refunds an abandoned claim that never committed', async () => {
    await freshUser('quota-expire');
    const { claimPage, getQuota } = await import('@/lib/quota');
    const { query } = await import('@/lib/db');

    // five claims that the server died on
    for (let i = 0; i < 5; i += 1) {
      await claimPage({
        userId: 'quota-expire',
        idemKey: `dead-${i}`,
        paperId: 'p1',
        pageNo: i + 1,
        inkVersion: 1,
      });
    }
    assert.equal((await getQuota('quota-expire')).used, 5);

    // the function died before committing: the rows are older than ten minutes
    await query(
      `update page_marks set expires_at = now() - interval '1 minute'
        where user_id = 'quota-expire' and status = 'reserved'`,
    );

    const next = await claimPage({
      userId: 'quota-expire',
      idemKey: 'after-expiry',
      paperId: 'p1',
      pageNo: 6,
      inkVersion: 1,
    });
    assert.equal(next.status, 'reserved', 'the expired claims are refunded first');
  });

  it('lets the owner override the limit from the database', async () => {
    await freshUser('quota-owner');
    const { claimPage } = await import('@/lib/quota');
    const { query } = await import('@/lib/db');

    for (let i = 0; i < 5; i += 1) {
      await claimPage({
        userId: 'quota-owner',
        idemKey: `owner-${i}`,
        paperId: 'p1',
        pageNo: i + 1,
        inkVersion: 1,
      });
    }
    const blocked = await claimPage({
      userId: 'quota-owner',
      idemKey: 'owner-6',
      paperId: 'p1',
      pageNo: 6,
      inkVersion: 1,
    });
    assert.equal(blocked.status, 'quota_exceeded');

    // the override is a column, never an API
    await query(`update users set quota_override = 'unlimited' where id = 'quota-owner'`);
    const allowed = await claimPage({
      userId: 'quota-owner',
      idemKey: 'owner-7',
      paperId: 'p1',
      pageNo: 7,
      inkVersion: 1,
    });
    assert.equal(allowed.status, 'reserved');

    await query(`update users set quota_override = 'blocked' where id = 'quota-owner'`);
    const stopped = await claimPage({
      userId: 'quota-owner',
      idemKey: 'owner-8',
      paperId: 'p1',
      pageNo: 8,
      inkVersion: 1,
    });
    assert.equal(stopped.status, 'quota_exceeded');
  });

  it('keeps one student out of another student’s ledger', async () => {
    await freshUser('quota-a');
    await freshUser('quota-b');
    const { claimPage, getQuota } = await import('@/lib/quota');

    for (let i = 0; i < 5; i += 1) {
      await claimPage({
        userId: 'quota-a',
        idemKey: `a-${i}`,
        paperId: 'p1',
        pageNo: i + 1,
        inkVersion: 1,
      });
    }
    assert.equal((await getQuota('quota-a')).used, 5);
    assert.equal((await getQuota('quota-b')).used, 0);
  });
});
