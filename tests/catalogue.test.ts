import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * The catalogue.
 *
 * Every past paper of A Level and IGCSE Biology, Chemistry and Physics has to
 * be reachable in four taps, and the picker has to know which components were
 * sat in which session.
 */
describe('the paper catalogue', () => {
  it('holds IGCSE Biology, Physics and Chemistry, and nothing else', async () => {
    const { SUBJECTS } = await import('@/lib/catalogue');
    assert.deepEqual(
      SUBJECTS.map((s) => s.slug).sort(),
      ['igcse-biology', 'igcse-chemistry', 'igcse-physics'],
    );
    // the Cambridge IGCSE codes
    assert.deepEqual(SUBJECTS.map((s) => s.code).sort(), ['0610', '0620', '0625']);
    assert.equal(
      new Set(SUBJECTS.map((s) => s.code)).size,
      SUBJECTS.length,
      'every subject has its own code',
    );
    for (const subject of SUBJECTS) {
      assert.match(subject.code, /^06\d{2}$/, `${subject.name} has an IGCSE code`);
    }
  });

  it('is one qualification, because a student sits one', async () => {
    const { LEVELS, subjectsOfLevel } = await import('@/lib/catalogue');
    assert.deepEqual(LEVELS.map((l) => l.slug), ['igcse']);
    assert.deepEqual(
      subjectsOfLevel('igcse').map((s) => s.code).sort(),
      ['0610', '0620', '0625'],
    );
    for (const subject of subjectsOfLevel('igcse')) {
      // Core and Extended, plus the practical and its written alternative
      assert.equal(subject.components.length, 6, `${subject.code} has six components`);
    }
  });

  it('covers every year of the current syllabus in both sessions', async () => {
    const { YEARS, SESSIONS, SUBJECTS, componentsFor } = await import('@/lib/catalogue');
    assert.equal(YEARS.length, 11);
    assert.equal(YEARS[0], 2026);
    assert.deepEqual(
      [...YEARS].sort((a, b) => b - a),
      YEARS,
      'the newest year is first',
    );
    assert.deepEqual(
      SESSIONS.map((s) => s.slug),
      ['march-june', 'october-november'],
    );
    for (const subject of SUBJECTS) {
      for (const year of YEARS) {
        for (const session of SESSIONS) {
          const components = componentsFor(subject.code, session.slug);
          assert.ok(components.length >= 4, `${subject.code} ${year} ${session.slug} has papers`);
        }
      }
    }
  });

  it('sits the IGCSE practical papers in the March/June series only', async () => {
    const { componentsFor } = await import('@/lib/catalogue');
    for (const code of ['0610', '0620', '0625']) {
      assert.equal(
        componentsFor(code, 'march-june').some((c) => c.slug === 'paper-6'),
        true,
      );
      assert.equal(
        componentsFor(code, 'october-november').some((c) => c.slug === 'paper-6'),
        false,
      );
    }
  });

  it('holds a lot of papers', async () => {
    const { catalogueSize } = await import('@/lib/catalogue');
    const size = catalogueSize();
    assert.equal(size, 330, `the catalogue holds ${size} papers`);
  });

  it('gives every paper a stable path and a stable id', async () => {
    const { paperKey, paperPath, paperTitle, SUBJECTS, YEARS, SESSIONS } = await import(
      '@/lib/catalogue'
    );
    const ref = {
      code: '0625',
      year: 2024,
      session: 'march-june' as const,
      component: 'paper-2',
    };
    assert.equal(paperPath(ref), '/p/0625/2024/march-june/paper-2');
    assert.equal(paperKey(ref), '0625-2024-march-june-paper-2');
    assert.match(paperTitle(ref), /Physics/);
    assert.match(paperTitle(ref), /2024 March \/ June/);
    assert.match(paperTitle(ref), /^IGCSE Physics/);
    const chemistry = { code: '0620', year: 2024, session: 'march-june' as const, component: 'paper-4' };
    assert.equal(paperPath(chemistry), '/p/0620/2024/march-june/paper-4');
    assert.match(paperTitle(chemistry), /^IGCSE Chemistry/);
    // every paper in the catalogue has a path that matches the route
    for (const subject of SUBJECTS) {
      for (const year of YEARS) {
        for (const session of SESSIONS) {
          assert.match(
            paperPath({
              code: subject.code,
              year,
              session: session.slug,
              component: 'paper-1',
            }),
            /^\/p\/\d{4}\/\d{4}\/[a-z-]+\/paper-\d$/,
          );
        }
      }
    }
  });
});
