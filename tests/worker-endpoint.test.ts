import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * The worker's HTTP contract.
 *
 * The worker holds exactly one secret, WORKER_TOKEN, and it is checked on every
 * request in constant time. A missing token and a wrong token are both 401,
 * with no detail: an endpoint that says "your token is wrong" is an endpoint
 * that tells an attacker the shape of the answer.
 */
const PYTHON = process.env.WORKER_PYTHON || 'python3';
const PORT = Number(process.env.WORKER_TEST_PORT || 8123);
const TOKEN = 'test-worker-token';

function hasFastapi(): boolean {
  const result = spawnSync(PYTHON, ['-c', 'import fastapi, uvicorn'], { stdio: 'ignore' });
  return result.status === 0;
}

async function waitForHealth(url: string, timeoutMs = 30_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

describe('the worker endpoint', () => {
  let server: ChildProcess | null = null;

  before(async () => {
    if (!hasFastapi()) return;
    server = spawn(
      PYTHON,
      ['-m', 'uvicorn', 'app:app', '--host', '127.0.0.1', '--port', String(PORT)],
      {
        cwd: path.join(process.cwd(), 'worker'),
        env: { ...process.env, WORKER_TOKEN: TOKEN },
        stdio: 'ignore',
      },
    );
    const healthy = await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    assert.ok(healthy, 'the worker did not come up');
  });

  after(async () => {
    server?.kill('SIGTERM');
  });

  it('answers the health check with a version', async (t) => {
    if (!hasFastapi()) {
      t.skip('FastAPI is not installed: pip install -r worker/requirements.txt');
      return;
    }
    const response = await fetch(`http://127.0.0.1:${PORT}/health`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as { status: string; version: string };
    assert.equal(body.status, 'ok');
    assert.ok(body.version, 'the health check reports a version');
  });

  it('refuses a request with no token, and one with the wrong token', async (t) => {
    if (!hasFastapi()) {
      t.skip('FastAPI is not installed');
      return;
    }
    const form = new FormData();
    form.append('paper_name', 'Paper');
    form.append('spec', JSON.stringify({ page: { width: 595, height: 842 }, items: [], total: { awarded: 0, max: 0 } }));
    form.append('pdf', new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' }), 'p.pdf');

    const noToken = await fetch(`http://127.0.0.1:${PORT}/render`, { method: 'POST', body: form });
    assert.equal(noToken.status, 401, 'a request with no token is refused');

    const wrongToken = await fetch(`http://127.0.0.1:${PORT}/render`, {
      method: 'POST',
      headers: { authorization: 'Bearer not-the-token' },
      body: form,
    });
    assert.equal(wrongToken.status, 401, 'a request with the wrong token is refused');

    const wrongToken2 = await fetch(`http://127.0.0.1:${PORT}/render`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}x` },
      body: form,
    });
    assert.equal(wrongToken2.status, 401, 'a near-miss token is refused');
  });

  it('accepts the right token and returns a marked PDF with its QA report', async (t) => {
    if (!hasFastapi()) {
      t.skip('FastAPI is not installed');
      return;
    }
    const dir = mkdtempSync(path.join(os.tmpdir(), 'ypaper-worker-'));
    const fixture = JSON.parse(
      readFileSync(path.join(process.cwd(), 'public', 'landing', 'landing-fixture.json'), 'utf8'),
    );

    const paper = buildPaper(dir);
    const form = new FormData();
    form.append('paper_name', 'Physics Paper 2');
    form.append('spec', JSON.stringify(fixture.spec));
    form.append('pdf', new Blob([new Uint8Array(paper)], { type: 'application/pdf' }), 'paper.pdf');

    const response = await fetch(`http://127.0.0.1:${PORT}/render`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}` },
      body: form,
    });
    assert.equal(response.status, 200, 'the right token is accepted');

    const qaHeader = response.headers.get('x-qa-report');
    assert.ok(qaHeader, 'the QA report comes back with the PDF');
    const qa = JSON.parse(qaHeader) as { qa: string; collisions: number; bands_visible: string };
    assert.equal(qa.qa, 'PASS');
    assert.equal(qa.collisions, 0);
    assert.equal(qa.bands_visible, '2/2');

    const bytes = Buffer.from(await response.arrayBuffer());
    assert.ok(bytes.length > 1000, 'a PDF came back');
    assert.equal(bytes.subarray(0, 5).toString(), '%PDF-', 'it is a PDF');
  });
});

function buildPaper(dir: string): Buffer {
  const script = `
import sys
try:
    import pymupdf
except ImportError:
    import fitz as pymupdf
doc = pymupdf.open()
page = doc.new_page(width=595, height=842)
page.insert_text((56, 162), "(a) State the force on the ball and give its size.", fontsize=11)
page.insert_text((528, 160), "[2]", fontsize=10)
page.insert_text((56, 236), "(b) Calculate the work done by gravity.", fontsize=11)
page.insert_text((528, 234), "[3]", fontsize=10)
sys.stdout.buffer.write(doc.tobytes())
`;
  const out = execFileSync(PYTHON, ['-c', script], { maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(path.join(dir, 'paper.pdf'), out);
  return out;
}
