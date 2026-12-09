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
  it('holds A Level and IGCSE Biology, Physics and Chemistry, and nothing else', async () => {
    const { SUBJECTS } = await import('@/lib/catalogue');
    assert.deepEqual(
      SUBJECTS.map((s) => s.slug).sort(),
      [
        'a-level-biology',
        'a-level-chemistry',
        'a-level-physics',
        'igcse-biology',
        'igcse-chemistry',
        'igcse-physics',
      ],
    );
    // the Cambridge codes, A Level above IGCSE
    assert.deepEqual(
      SUBJECTS.map((s) => s.code).sort(),
      ['0610', '0620', '0625', '9700', '9701', '9702'],
    );
    assert.equal(
      new Set(SUBJECTS.map((s) => s.code)).size,
      SUBJECTS.length,
      'every subject has its own code',
    );
    for (const subject of SUBJECTS) {
      // 970x for A Level; 0610, 0620 and 0625 for IGCSE
      const pattern = subject.levelSlug === 'a-level' ? /^97\d{2}$/ : /^06\d{2}$/;
      assert.match(subject.code, pattern, `${subject.level} ${subject.name} has a Cambridge code`);
    }
  });

  it('keeps the two qualifications apart and complete', async () => {
    const { LEVELS, subjectsOfLevel } = await import('@/lib/catalogue');
    assert.deepEqual(
      LEVELS.map((l) => l.slug),
      ['a-level', 'igcse'],
    );
    assert.deepEqual(
      subjectsOfLevel('a-level').map((s) => s.code).sort(),
      ['9700', '9701', '9702'],
    );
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

  it('sits A Level Paper 5 in the October/November series only', async () => {
    const { componentsFor } = await import('@/lib/catalogue');
    for (const code of ['9700', '9701', '9702']) {
      assert.equal(
        componentsFor(code, 'march-june').some((c) => c.slug === 'paper-5'),
        false,
      );
      assert.equal(
        componentsFor(code, 'october-november').some((c) => c.slug === 'paper-5'),
        true,
      );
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
    assert.ok(size > 600, `the catalogue holds ${size} papers`);
  });

  it('gives every paper a stable path and a stable id', async () => {
    const { paperKey, paperPath, paperTitle, SUBJECTS, YEARS, SESSIONS } = await import(
      '@/lib/catalogue'
    );
    const ref = {
      code: '9702',
      year: 2024,
      session: 'march-june' as const,
      component: 'paper-2',
    };
    assert.equal(paperPath(ref), '/p/9702/2024/march-june/paper-2');
    assert.equal(paperKey(ref), '9702-2024-march-june-paper-2');
    assert.match(paperTitle(ref), /Physics/);
    assert.match(paperTitle(ref), /2024 March \/ June/);
    assert.match(paperTitle(ref), /^A Level Physics/);
    // and an IGCSE one, so the level is in the title for both
    const igcse = { code: '0625', year: 2024, session: 'march-june' as const, component: 'paper-4' };
    assert.equal(paperPath(igcse), '/p/0625/2024/march-june/paper-4');
    assert.match(paperTitle(igcse), /^IGCSE Physics/);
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
