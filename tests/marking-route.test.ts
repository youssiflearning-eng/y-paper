import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { markSchemeMissing, markSchemeMissingResponse } from '../lib/marking/eligibility';

/**
 * The rule that a paper without a mark scheme is not marked.
 *
 * It matters twice: the model must never be asked to invent the answers, and
 * the student must not spend a page on a paper that cannot be marked. The
 * answer the route gives is `422`, and it says that nothing was charged.
 */
describe('a paper with no mark scheme', () => {
  it('cannot be marked', () => {
    assert.equal(markSchemeMissing({ markSchemeText: null }), true);
    assert.equal(markSchemeMissing({ markSchemeText: '' }), true);
    assert.equal(markSchemeMissing({ markSchemeText: '   \n ' }), true);
  });

  it('may be marked once the scheme is there', () => {
    assert.equal(markSchemeMissing({ markSchemeText: '2 marks for the weight' }), false);
  });

  it('the route answers 422 and spends nothing', async () => {
    const response = markSchemeMissingResponse();
    assert.equal(response.status, 422);

    const body = (await response.json()) as { error?: string; refunded?: boolean };
    assert.equal(body.error, 'mark_scheme_missing');
    assert.equal(body.refunded, true);
  });
});
