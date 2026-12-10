/**
 * The one account that runs y-Paper.
 *
 * The list is a build-time constant (NEXT_PUBLIC_* values are inlined when the
 * bundle is built), so the owner flag cannot be flipped by calling the API,
 * editing localStorage or writing to Firestore. The server reads the same list
 * and re-checks the signed token on every request, so a client that lies about
 * who it is gets nothing: the limits are applied to the token, not the session.
 */
const BUILT_IN_OWNERS = ["youssif.a.ibrahim@gmail.com"];

export const OWNER_EMAILS: string[] = (process.env.NEXT_PUBLIC_OWNER_EMAILS || BUILT_IN_OWNERS.join(","))
  .split(/[\s,;]+/)
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const OWNER_EMAIL = OWNER_EMAILS[0] ?? "";

/**
 * The owner is unlimited by default. Setting NEXT_PUBLIC_OWNER_PAYS=true makes
 * the owner account spend credits like every other account, for testing or for
 * a stricter site: it changes nothing else about who may open /admin.
 */
export const OWNER_PAYS = (process.env.NEXT_PUBLIC_OWNER_PAYS ?? "").toLowerCase() === "true";

/** True only for an address on the list. Never trusts anything else. */
export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return OWNER_EMAILS.includes(email.trim().toLowerCase());
}
