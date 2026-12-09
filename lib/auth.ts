import { cookies } from 'next/headers';
import { adminAuth } from './firebase/server';
import { SESSION_COOKIE } from './firebase/client';

/**
 * Who is asking.
 *
 * The identity is a Firebase ID token. The browser signs in with Google through
 * Firebase Auth, the token travels in a cookie (for the pages) and in an
 * Authorization header (for the API), and the server verifies the signature
 * against Google's public keys before it believes a single thing in it.
 */
export interface SessionUser {
  id: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

export interface Session {
  user: SessionUser;
}

/** Verify a Firebase ID token. Returns null for anything that is not one. */
export async function verifyFirebaseToken(token: string | null | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const decoded = await (await adminAuth()).verifyIdToken(token);
    return {
      id: decoded.uid,
      email: decoded.email ?? null,
      name: decoded.name ?? null,
      picture: typeof decoded.picture === 'string' ? decoded.picture : null,
    };
  } catch {
    return null;
  }
}

function cookieToken(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const [scheme, value] = header.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !value) return null;
  return value.trim() || null;
}

/** The student behind an API request, from the header or the cookie. */
export async function userFromRequest(request: Request): Promise<SessionUser | null> {
  const token = bearerToken(request) ?? cookieToken(request.headers.get('cookie'));
  return verifyFirebaseToken(token);
}

/**
 * The session for a page render.
 *
 * A read that never takes the page down: if the token is missing or stale the
 * reader is simply signed out.
 */
export async function getSession(): Promise<Session | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const user = await verifyFirebaseToken(token);
    return user ? { user } : null;
  } catch (error) {
    console.error('[auth] session read failed:', (error as Error).message);
    return null;
  }
}

/** True when Firebase Auth is set up on this deployment. */
export function isAuthConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
}
