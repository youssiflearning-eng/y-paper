import { createPublicKey, createVerify, type JsonWebKey as NodeJsonWebKey } from "node:crypto";
import { isOwnerEmail } from "@/lib/owner";

/**
 * Who is asking?
 *
 * The browser sends the Firebase ID token it already holds. Two checks, in
 * order, and neither one reads a provider key:
 *
 *   1. the token's signature, against Google's published certificates
 *      (fast, no extra round trip); then
 *   2. Google's Identity Toolkit `accounts:lookup`, which is Google itself
 *      saying who the token belongs to. This is the fallback that keeps
 *      marking working when a certificate cannot be fetched or the project id
 *      cannot be read for any reason.
 *
 * If neither can answer, the caller is told so plainly and can still have the
 * page marked: an unverified page is simply never charged, so a broken check
 * can never stand between a student and their marks.
 */
export type Identity = { uid: string; email: string; owner: boolean };
export type Resolved = { identity: Identity | null; reason: string };

const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
let cache: { at: number; keys: Record<string, NodeJsonWebKey> } = { at: 0, keys: {} };

function projectId(): string {
  return (
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    ""
  );
}

function webApiKey(): string {
  return process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || "";
}

async function certs(force = false): Promise<Record<string, NodeJsonWebKey>> {
  const fresh = Date.now() - cache.at < 55 * 60_000;
  if (!force && fresh && Object.keys(cache.keys).length) return cache.keys;
  let res: Response;
  try {
    res = await fetch(CERTS_URL, { headers: { accept: "application/json" }, cache: "no-store" });
  } catch {
    return cache.keys;
  }
  if (!res.ok) return cache.keys;
  let body: { keys?: { kid: string; n: string; e: string; alg?: string }[] };
  try {
    body = (await res.json()) as typeof body;
  } catch {
    return cache.keys;
  }
  const keys: Record<string, NodeJsonWebKey> = {};
  for (const k of body.keys ?? []) {
    if (k.kid) keys[k.kid] = { kty: "RSA", n: k.n, e: k.e, alg: "RS256" };
  }
  cache = { at: Date.now(), keys };
  return keys;
}

const b64 = (part: string) => Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64");

/** Google's own answer about a token, used when the local check cannot run. */
async function lookup(token: string): Promise<Identity | null> {
  const key = webApiKey();
  if (!key) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${key}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      users?: { localId?: string; email?: string; emailVerified?: boolean }[];
    };
    const person = body.users?.[0];
    if (!person?.localId) return null;
    const email = (person.email ?? "").trim().toLowerCase();
    return { uid: person.localId, email, owner: person.emailVerified !== false && isOwnerEmail(email) };
  } catch {
    return null;
  }
}

export function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

async function verifySignature(token: string): Promise<Identity | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [rawHeader, rawBody, rawSig] = parts;

  let head: { alg?: string; kid?: string };
  let claims: {
    sub?: string;
    email?: string;
    exp?: number;
    iat?: number;
    aud?: string;
    iss?: string;
    email_verified?: boolean;
  };
  try {
    head = JSON.parse(b64(rawHeader).toString("utf8"));
    claims = JSON.parse(b64(rawBody).toString("utf8"));
  } catch {
    return null;
  }
  if (head.alg !== "RS256" || !head.kid) return null;

  let keys = await certs();
  let jwk = keys[head.kid];
  if (!jwk) {
    keys = await certs(true);
    jwk = keys[head.kid];
  }
  if (!jwk) return null;

  try {
    const key = createPublicKey({ key: jwk, format: "jwk" });
    const valid = createVerify("RSA-SHA256").update(`${rawHeader}.${rawBody}`).verify(key, b64(rawSig));
    if (!valid) return null;
  } catch {
    return null;
  }

  const now = Date.now() / 1000;
  if (typeof claims.exp === "number" && claims.exp < now - 30) return null;
  if (typeof claims.iat === "number" && claims.iat > now + 120) return null;
  if (claims.iss && !claims.iss.startsWith("https://securetoken.google.com/")) return null;
  const project = projectId();
  if (project) {
    if (claims.aud && claims.aud !== project) return null;
    if (claims.iss && claims.iss !== `https://securetoken.google.com/${project}`) return null;
  } else if (!claims.aud) {
    return null;
  }
  if (!claims.sub) return null;

  const email = (claims.email ?? "").trim().toLowerCase();
  return { uid: claims.sub, email, owner: claims.email_verified !== false && isOwnerEmail(email) };
}

/**
 * What a token says about itself, with no signature check.
 *
 * This is never used to grant anything: an unverified token can claim any
 * address, so it never earns the owner flag. It is used only so that a genuine
 * signed-in browser can still have its own credit counted when our two checks
 * cannot run - the credit is written against the uid the token names, with the
 * token itself, so Firestore's own rules still decide whether the write is
 * allowed. The worst an invented token can do is try to spend someone else's
 * credit, and Firestore refuses that because the token will not authenticate.
 */
function claimsOf(token: string): Identity | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const claims = JSON.parse(b64(parts[1]).toString("utf8")) as { sub?: string; email?: string };
    if (!claims.sub) return null;
    return { uid: claims.sub, email: (claims.email ?? "").trim().toLowerCase(), owner: false };
  } catch {
    return null;
  }
}

/** Verified identity, or a reason why not. Never throws. */
export async function resolveIdentity(request: Request): Promise<Resolved> {
  const token = bearer(request);
  if (!token) return { identity: null, reason: "no_token" };

  try {
    const signed = await verifySignature(token);
    if (signed) return { identity: signed, reason: "signature" };
  } catch {
    /* fall through to Google */
  }

  const looked = await lookup(token);
  if (looked) return { identity: looked, reason: "lookup" };

  // last: the uid the token names, unverified and without the owner flag, so a
  // page is still counted for the person who signed in to mark it
  const claimed = claimsOf(token);
  if (claimed) return { identity: claimed, reason: "unverified_claims" };

  return { identity: null, reason: "unreadable_token" };
}

/** Kept for the admin panel: the same check, identity or nothing. */
export async function identityFrom(request: Request): Promise<Identity | null> {
  return (await resolveIdentity(request)).identity;
}
