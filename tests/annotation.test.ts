import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * The annotation QA.
 *
 * The v6 rules are the product: Multiply-blended bands, 22 pt scores beside
 * the printed [n] box, a 19 pt total at the top of page 1, handwritten cards,
 * and a QA report that says PASS or the run is not shippable.
 *
 * The engine is Python (PyMuPDF), so this test runs the real worker binary.
 * When PyMuPDF is not installed the test SKIPS rather than passes: a green
 * suite that quietly did nothing is worse than an honest skip.
 */
const PYTHON = process.env.WORKER_PYTHON || 'python3';

function run(
  cmd: string,
  args: string[],
  opts: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd ?? process.cwd(),
      env: { ...process.env, ...opts.env },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

async function hasPymupdf(): Promise<boolean> {
  const probe = await run(PYTHON, ['-c', 'import pymupdf; print(pymupdf.__doc__ or "ok")']);
  if (probe.code !== 0) {
    const alt = await run(PYTHON, ['-c', 'import fitz; print("ok")']);
    return alt.code === 0;
  }
  return true;
}

/** A paper with two printed [n] boxes and two ruled answer lines. */
function buildPaper(): Buffer {
  const script = `
import io, json, sys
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
page.draw_line((56, 200), (540, 200), color=(0.75, 0.75, 0.75), width=0.6)
page.draw_line((56, 274), (540, 274), color=(0.75, 0.75, 0.75), width=0.6)
sys.stdout.buffer.write(doc.tobytes())
`;
  // eslint-disable-next-line no-sync
  const { execFileSync } = require('node:child_process');
  return execFileSync(PYTHON, ['-c', script], { maxBuffer: 64 * 1024 * 1024 });
}

describe('the annotation engine (v6)', () => {
  it('renders the fixture and the QA report says PASS', async (t) => {
    if (!(await hasPymupdf())) {
      t.skip('PyMuPDF is not installed: pip install -r worker/requirements.txt');
      return;
    }
    const worker = path.join(process.cwd(), 'worker', 'annotator.py');
    assert.ok(existsSync(worker), 'the annotator is in the repo');

    const dir = mkdtempSync(path.join(os.tmpdir(), 'ypaper-qa-'));
    const paper = path.join(dir, 'paper.pdf');
    const spec = path.join(dir, 'spec.json');
    const out = path.join(dir, 'out.pdf');
    writeFileSync(paper, buildPaper());

    const fixture = JSON.parse(
      readFileSync(path.join(process.cwd(), 'public', 'landing', 'landing-fixture.json'), 'utf8'),
    );
    writeFileSync(spec, JSON.stringify(fixture.spec));

    const result = await run(PYTHON, [worker, paper, spec, out]);
    assert.equal(result.code, 0, `the annotator failed: ${result.stderr}`);
    assert.ok(existsSync(out), 'the marked PDF was written');

    const qa = JSON.parse(result.stdout.slice(0, result.stdout.lastIndexOf('}') + 1)) as {
      qa: string;
      collisions: number;
      cards: number;
      bands_visible: string;
      scores_on_answer: number;
      scores: { text: string; qid: string }[];
    };

    assert.equal(qa.qa, 'PASS', `QA did not pass: ${result.stdout}`);
    assert.equal(qa.collisions, 0, 'no two marks may collide');
    assert.equal(qa.bands_visible, '2/2', 'every band must show on the page');
    assert.equal(qa.scores_on_answer, 0, 'no score may land in the answer area');
    assert.equal(qa.cards, 1, 'the fixture has one correction card');
    assert.deepEqual(
      qa.scores.map((s) => s.text).sort(),
      ['1/3', '2/2'],
      'the handwritten scores are the fixture scores',
    );
  });

  it('writes "Y-Paper AI" into the PDF properties and no provider name', async (t) => {
    if (!(await hasPymupdf())) {
      t.skip('PyMuPDF is not installed');
      return;
    }
    const worker = path.join(process.cwd(), 'worker', 'annotator.py');
    const dir = mkdtempSync(path.join(os.tmpdir(), 'ypaper-meta-'));
    const paper = path.join(dir, 'paper.pdf');
    const spec = path.join(dir, 'spec.json');
    const out = path.join(dir, 'out.pdf');
    writeFileSync(paper, buildPaper());
    const fixture = JSON.parse(
      readFileSync(path.join(process.cwd(), 'public', 'landing', 'landing-fixture.json'), 'utf8'),
    );
    writeFileSync(spec, JSON.stringify(fixture.spec));

    await run(PYTHON, [worker, paper, spec, out]);

    const meta = await run(PYTHON, [
      '-c',
      `
import json, sys
try:
    import pymupdf
except ImportError:
    import fitz as pymupdf
doc = pymupdf.open(sys.argv[1])
sys.stdout.write(json.dumps(doc.metadata))
`,
      out,
    ]);
    const metadata = JSON.parse(meta.stdout) as Record<string, string>;
    assert.equal(metadata.author, 'Y-Paper AI');
    assert.equal(metadata.creator, 'Y-Paper AI');
    assert.equal(metadata.producer, 'Y-Paper AI');
    assert.ok(metadata.keywords?.includes('Y-Paper AI'), 'the keywords say it too');

    const blob = JSON.stringify(metadata).toLowerCase();
    for (const banned of ['gemini', 'openai', 'anthropic', 'claude', 'llama', 'gpt-']) {
      assert.ok(!blob.includes(banned), `the PDF properties mention ${banned}`);
    }
  });

  it('the handwritten font is committed, because Helvetica is not acceptable', () => {
    const font = path.join(process.cwd(), 'worker', 'fonts', 'GochiHand-Regular.ttf');
    assert.ok(existsSync(font), 'worker/fonts/GochiHand-Regular.ttf is missing');
    assert.ok(readFileSync(font).length > 8000, 'the font file is suspiciously small');
  });
});
