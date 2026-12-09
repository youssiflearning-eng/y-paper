/**
 * Whether a paper may be marked at all.
 *
 * A paper without a mark scheme cannot be marked: the model would be asked to
 * invent the answers, and a student would be shown a mark that means nothing.
 * The student is told so, and no page is spent.
 *
 * The rule lives here, apart from the route, so it can be tested without a
 * Firestore, a model and a signed-in student.
 */

/** The part of a paper this rule needs. */
export interface MarkSchemePaper {
  markSchemeText: string | null;
}

/** True when the paper has no mark scheme, and so cannot be marked. */
export function markSchemeMissing(paper: MarkSchemePaper): boolean {
  return !paper.markSchemeText || paper.markSchemeText.trim().length === 0;
}

/**
 * The answer the marking route gives when the paper has no mark scheme.
 *
 * `422` — the request was understood and the paper is simply not ready to be
 * marked. `refunded` says that no page was spent.
 */
export function markSchemeMissingResponse(): Response {
  return Response.json(
    {
      error: 'mark_scheme_missing',
      detail: 'this paper has no mark scheme, so it cannot be marked yet',
      refunded: true,
    },
    { status: 422 },
  );
}
