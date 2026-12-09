import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * The catalogue.
 *
 * Every past paper of Biology, Physics and Chemistry has to be reachable in
 * four taps, and the picker has to know which components were sat in which
 * session.
 */
describe('the paper catalogue', () => {
  it('holds Biology, Physics and Chemistry, and nothing else', async () => {
    const { SUBJECTS } = await import('@/lib/catalogue');
    assert.deepEqual(
      SUBJECTS.map((s) => s.slug).sort(),
      ['biology', 'chemistry', 'physics'],
    );
    // the Cambridge codes: Biology 9700, Chemistry 9701, Physics 9702
    assert.deepEqual(
      SUBJECTS.map((s) => s.code).sort(),
      ['9700', '9701', '9702'],
    );
    for (const subject of SUBJECTS) {
      assert.equal(
        new Set(SUBJECTS.map((s) => s.code)).size,
        SUBJECTS.length,
        'every subject has its own code',
      );
      assert.match(subject.code, /^97\d{2}$/, `${subject.name} has a Cambridge code`);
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

  it('sits Paper 5 in the October/November series only', async () => {
    const { componentsFor } = await import('@/lib/catalogue');
    assert.equal(
      componentsFor('9702', 'march-june').some((c) => c.slug === 'paper-5'),
      false,
    );
    assert.equal(
      componentsFor('9702', 'october-november').some((c) => c.slug === 'paper-5'),
      true,
    );
  });

  it('holds a lot of papers', async () => {
    const { catalogueSize } = await import('@/lib/catalogue');
    const size = catalogueSize();
    assert.ok(size > 200, `the catalogue holds ${size} papers`);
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
