/**
 * Deleting a student, against a real Firestore.
 *
 * The browser cannot do this: the marking runs and the quota ledger are the
 * server's record and the rules refuse a browser write to them. So the delete
 * is the server's, and it has to be complete — a paper left behind, or a mark
 * that survives its paper, would be a student's work left in the database.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;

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

describe('deleting a student', { skip: !HOST }, () => {
  const user = 'student-who-leaves';

  it('leaves nothing of the student behind', async (t) => {
    const [host, port] = String(HOST).split(':');
    if (!(await reachable(host, Number(port)))) {
      t.skip(`no Firestore emulator on ${HOST}`);
      return;
    }
    process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'y-papers';

    const { db } = await import('@/lib/db');
    const { deleteStudentRecords } = await import('@/lib/account');

    // a student with a paper, some ink, a mark and a claim
    const root = db().doc(`users/${user}`);
    const paper = root.collection('papers').doc('paper-1');
    await paper.set({ title: 'a paper' });
    await paper.collection('pages').doc('1').set({ version: 1 });
    await paper.collection('pages').doc('1').collection('ops').doc('op-1').set({
      kind: 'stroke',
      points: [],
    });
    await paper.collection('marks').doc('run-1').set({ page: 1, totalAwarded: 3, totalMax: 5 });
    await root.collection('quotaClaims').doc('claim-1').set({ state: 'committed' });
    await root.collection('audit').doc('note-1').set({ action: 'joined' });

    await deleteStudentRecords(user);

    // nothing of the student is left
    assert.equal((await root.collection('papers').get()).size, 0);
    assert.equal((await root.collection('quotaClaims').get()).size, 0);
    assert.equal((await root.collection('audit').get()).size, 0);
    assert.equal((await root.get()).exists, false);
  });
});
