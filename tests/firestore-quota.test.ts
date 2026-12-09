/**
 * The quota against a real Firestore.
 *
 * The pure tests in `quota.test.ts` prove the decisions. This file proves the
 * thing the decisions depend on: that a claim happens inside one transaction,
 * that parallel claims never take more pages than the limit allows, that the
 * same request twice is one claim, and that a claim that produced no marking
 * leaves the live ledger so the page costs the student nothing.
 *
 * It runs against the local Firestore emulator and is skipped when there is no
 * emulator, so `npm test` stays honest on a machine without one.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;

/** Is somebody actually listening on the emulator's address? */
function reachable(host: string, port: number): Promise<boolean> {
  const net = require('node:net') as typeof import('node:net');
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const done = (alive: boolean) => {
      socket.destroy();
      resolve(alive);
    };
    socket.setTimeout(2000);
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.once('timeout', () => done(false));
    socket.connect(port, host);
  });
}

describe('the quota ledger, against a real Firestore', { skip: !HOST }, () => {
  const user = 'student-under-test';
  // the claim the parallel burst took, and the one it refused
  let taken = '';
  let refused = '';

  /** Empty this student's tree, so the test starts from a clean slate. */
  async function wipe() {
    const { db } = await import('@/lib/db');
    const store = db();
    const root = store.doc(`users/${user}`);
    const papers = await root.collection('papers').get();
    for (const paper of papers.docs) {
      const pages = await paper.ref.collection('pages').get();
      for (const page of pages.docs) {
        const ops = await page.ref.collection('ops').get();
        await Promise.all(ops.docs.map((op) => op.ref.delete()));
        await page.ref.delete();
      }
      const marks = await paper.ref.collection('marks').get();
      await Promise.all(marks.docs.map((mark) => mark.ref.delete()));
      await paper.ref.delete();
    }
    for (const who of [user, 'another-student']) {
      const claims = await store.collection(`users/${who}/quotaClaims`).get();
      await Promise.all(claims.docs.map((row) => row.ref.delete()));
    }
  }

  before(async () => {
    const [host, port] = String(HOST).split(':');
    if (!(await reachable(host, Number(port)))) {
      throw new Error(
        `no Firestore emulator is listening on ${HOST}. Start one with npm run test:firebase.`,
      );
    }
    process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'y-papers';
    process.env.QUOTA_LIMIT = '5';
    await wipe();
  });

  after(async () => {
    await wipe();
  });

  it('counts only the claims inside the window', async () => {
    const { claimPage, getQuota } = await import('@/lib/quota');

    const first = await claimPage({
      userId: user,
      idemKey: 'claim-a',
      paperId: 'paper-1',
      pageNo: 1,
      inkVersion: 1,
    });
    assert.equal(first.status, 'reserved');
    assert.equal(first.alreadyClaimed, false);

    const quota = await getQuota(user);
    assert.equal(quota.used, 1);
    assert.equal(quota.limit, 5);
    assert.equal(quota.remaining, 4);
    assert.equal(quota.mode, 'rolling');
    assert.ok(quota.resets_at, 'the chip says when the page frees up');
  });

  it('gives the same claim back when the same request arrives twice', async () => {
    const { claimPage } = await import('@/lib/quota');

    const again = await claimPage({
      userId: user,
      idemKey: 'claim-a',
      paperId: 'paper-1',
      pageNo: 1,
      inkVersion: 1,
    });
    assert.equal(again.alreadyClaimed, true);
    assert.equal(again.claimId, 'claim-a');
    assert.equal(again.status, 'reserved');
  });

  it('refuses the sixth page and holds the line under parallel requests', async () => {
    const { claimPage, getQuota } = await import('@/lib/quota');

    // five claims in flight at once, on top of the one already taken
    const attempts = await Promise.all(
      ['claim-b', 'claim-c', 'claim-d', 'claim-e', 'claim-f'].map((idemKey) =>
        claimPage({
          userId: user,
          idemKey,
          paperId: 'paper-1',
          pageNo: 2,
          inkVersion: 1,
        }),
      ),
    );

    const reservedIds = attempts
      .filter((a) => a.status === 'reserved')
      .map((a) => a.claimId)
      .filter((id): id is string => typeof id === 'string');
    const refusedIds = attempts.filter((a) => a.status === 'quota_exceeded').length;
    assert.equal(reservedIds.length + refusedIds, 5);
    assert.equal(reservedIds.length, 4, 'four of the five fit; the fifth is refused');
    assert.equal(refusedIds, 1);
    taken = reservedIds[0];

    const quota = await getQuota(user);
    assert.equal(quota.used, 5);
    assert.equal(quota.remaining, 0);
  });

  it('gives the page back when the marking produced nothing', async () => {
    const { getQuota, releasePageMark } = await import('@/lib/quota');

    // one of the live claims is the one that failed
    await releasePageMark(user, taken, 'the worker did not return a marking');

    const quota = await getQuota(user);
    assert.equal(quota.used, 4);
    assert.equal(quota.remaining, 1);
  });

  it('lets the student take a refunded page again', async () => {
    const { claimPage, getQuota } = await import('@/lib/quota');

    // the same ink, after the page was given back: it may be taken again
    const repeat = await claimPage({
      userId: user,
      idemKey: taken,
      paperId: 'paper-1',
      pageNo: 2,
      inkVersion: 1,
    });
    assert.equal(repeat.status, 'reserved');
    assert.equal(repeat.alreadyClaimed, false);

    // and it counts against the limit again, so the limit is never exceeded
    const quota = await getQuota(user);
    assert.equal(quota.used, 5);
    assert.equal(quota.remaining, 0);
  });

  it('counts a committed claim against the limit', async () => {
    const { commitPageMark, getQuota } = await import('@/lib/quota');

    await commitPageMark(user, taken, 'run-1');
    const quota = await getQuota(user);
    assert.equal(quota.used, 5);
    assert.equal(quota.remaining, 0);
  });

  it('takes back a claim whose marking never came back', async () => {
    const { claimPage, getQuota, releasePageMark } = await import('@/lib/quota');
    const { db } = await import('@/lib/db');

    // a page is given back, so there is room for the expired claim
    await releasePageMark(user, taken, 'the marking never came back');

    // a claim from yesterday: the marking never came back for it
    const old = Date.now() - 25 * 60 * 60 * 1000;
    await db()
      .doc(`users/${user}/quotaClaims/claim-old`)
      .set({
        key: 'claim-old',
        paperId: 'paper-1',
        page: 9,
        inkVersion: 1,
        state: 'reserved',
        createdAt: new Date(old),
      });

    const again = await claimPage({
      userId: user,
      idemKey: 'claim-old',
      paperId: 'paper-1',
      pageNo: 9,
      inkVersion: 1,
    });
    assert.equal(again.status, 'reserved');
    assert.equal(again.alreadyClaimed, false);

    // it counts now, because it is live again
    const quota = await getQuota(user);
    assert.equal(quota.used, 5);
  });

  it('one student cannot spend another student’s pages', async () => {
    const { claimPage, getQuota } = await import('@/lib/quota');

    const other = await claimPage({
      userId: 'another-student',
      idemKey: 'claim-a',
      paperId: 'paper-1',
      pageNo: 1,
      inkVersion: 1,
    });
    assert.equal(other.status, 'reserved');

    const mine = await getQuota(user);
    assert.equal(mine.used, 5);

    const theirs = await getQuota('another-student');
    assert.equal(theirs.used, 1);
    assert.equal(theirs.remaining, 4);
  });
});
