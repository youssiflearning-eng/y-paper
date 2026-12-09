/**
 * The product's voice.
 *
 * A student is marking a paper, not shopping for a model: the only name a student
 * ever sees for the AI is "Y-Paper AI". It lives in ONE place, and every string that
 * mentions it imports it. Do not inline the name anywhere else, and do not let a
 * provider name, model name or version reach a user-facing string.
 */
export const AI_NAME = 'Y-Paper AI';

/** The product wordmark. */
export const PRODUCT_NAME = 'y-Paper';

/**
 * The two sentences a student can ever read about a marking failure.
 * Everything else is a code.
 */
export const AI_BUSY_MESSAGE = `${AI_NAME} is busy. Try again in a moment.`;
export const AI_UNAVAILABLE_MESSAGE =
  `${AI_NAME} is not available right now. Try again in a moment.`;
export const AI_UNREADABLE_MESSAGE =
  `${AI_NAME} could not read that page. The page was not used up. ` +
  `Try again, or mark it again with a little more writing on it.`;
