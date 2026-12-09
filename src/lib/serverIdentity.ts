import { createPublicKey, createVerify, type JsonWebKey as NodeJsonWebKey } from "node:crypto";
import { isOwnerEmail } from "@/lib/owner";

/**
 * Who is asking?
 *
 * Every signed-in browser sends the Firebase ID token it already holds. This
 * checks the signature against Google's published keys, so the answer comes from
 * the token itself and not from anything the page can type into the request.
 * Nothing here reads or exposes a provider key.
 */
export type Identity = { uid: string; email: string; owner: boolean };

const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
let cache: { at: number; keys: Record<string, NodeJsonWebKey> } = { at: 0, keys: {} };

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

function projectId(): string {
  return process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "";
}

export async function identityFrom(request: Request): Promise<Identity | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const parts = match[1].split(".");
  if (parts.length !== 3) return null;
  const [rawHeader, rawBody, rawSig] = parts;

  let head: { alg?: string; kid?: string };
  let claims: { sub?: string; email?: string; exp?: number; iat?: number; aud?: string; iss?: string; email_verified?: boolean };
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

  let valid = false;
  try {
    const key = createPublicKey({ key: jwk, format: "jwk" });
    valid = createVerify("RSA-SHA256").update(`${rawHeader}.${rawBody}`).verify(key, b64(rawSig));
  } catch {
    return null;
  }
  if (!valid) return null;

  const now = Date.now() / 1000;
  if (typeof claims.exp === "number" && claims.exp < now - 30) return null;
  if (typeof claims.iat === "number" && claims.iat > now + 120) return null;
  if (claims.iss && claims.iss !== "https://securetoken.google.com/" + projectId()) return null;
  const aud = projectId();
  if (aud && claims.aud !== aud) return null;
  const uid = claims.sub;
  if (!uid) return null;

  const email = (claims.email ?? "").trim().toLowerCase();
  // an owner address only counts when Google says the address is verified
  const owner = claims.email_verified !== false && isOwnerEmail(email);
  return { uid, email, owner };
}

export function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : null;
}
