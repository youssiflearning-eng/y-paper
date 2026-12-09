import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import PostgresAdapter from '@auth/pg-adapter';
import { getPool } from './db';
import { serverEnv } from './env';

const env = serverEnv();

/**
 * Google-only sign-in. The server is the record: the user row, the session and
 * the quota override all live in our own Postgres.
 */
export const authConfig: NextAuthConfig = {
  adapter: PostgresAdapter(getPool() as never),
  session: { strategy: 'database', maxAge: 30 * 24 * 60 * 60 },
  trustHost: true,
  secret: env.authSecret,
  providers: [
    Google({
      clientId: env.googleClientId,
      clientSecret: env.googleClientSecret,
      authorization: { params: { scope: 'openid email profile' } },
    }),
  ],
  pages: { signIn: '/', error: '/' },
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        (session.user as unknown as { id: string }).id = user.id;
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

/**
 * A session read that never takes the page down.
 *
 * If the database is unreachable (it is not configured yet on a fresh deploy)
 * the reader is simply signed out, and the reason is logged server-side.
 */
export async function getSession() {
  try {
    return await auth();
  } catch (error) {
    console.error('[auth] session read failed:', (error as Error).message);
    return null;
  }
}

export function isGoogleConfigured(): boolean {
  return Boolean(env.googleClientId && env.googleClientSecret);
}
