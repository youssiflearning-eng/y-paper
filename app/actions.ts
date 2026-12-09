'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { signIn, signOut } from '@/lib/auth';
import { isGoogleConfigured } from '@/lib/auth';
import { deletePaper, listPapers } from '@/lib/papers';
import { deletePaperFiles } from '@/lib/blob';
import { query } from '@/lib/db';

/** Google-only sign-in. */
export async function signInWithGoogle(): Promise<void> {
  if (!isGoogleConfigured()) {
    redirect('/?signin=unavailable');
  }
  await signIn('google', { redirectTo: '/papers' });
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: '/' });
}

/** Delete one paper and everything that belongs to it. */
export async function deletePaperAction(formData: FormData): Promise<void> {
  const paperId = String(formData.get('paperId') ?? '');
  const session = await authSession();
  if (!session?.user) redirect('/');
  const paper = await deletePaper(session.user.id, paperId);
  if (paper) {
    await deletePaperFiles([paper.question_blob, paper.mark_scheme_blob]);
  }
  revalidatePath('/papers');
  revalidatePath('/settings');
}

export async function deleteAllPapersAction(): Promise<void> {
  const session = await authSession();
  if (!session?.user) redirect('/');
  const papers = await listPapers(session.user.id);
  await deletePaperFiles(papers.map((p) => p.question_blob).concat(papers.map((p) => p.mark_scheme_blob)));
  await query(`delete from papers where user_id = $1`, [session.user.id]);
  revalidatePath('/papers');
  revalidatePath('/settings');
}

/** Delete the account, its papers and its quota ledger. */
export async function deleteAccountAction(): Promise<void> {
  const session = await authSession();
  if (!session?.user) redirect('/');
  const userId = session.user.id;
  const papers = await listPapers(userId);
  await deletePaperFiles(papers.map((p) => p.question_blob).concat(papers.map((p) => p.mark_scheme_blob)));
  await query(`delete from users where id = $1`, [userId]);
  revalidatePath('/');
}

async function authSession() {
  const { getSession } = await import('@/lib/auth');
  return getSession();
}
