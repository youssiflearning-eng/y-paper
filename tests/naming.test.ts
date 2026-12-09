import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * The name rule.
 *
 * A student may only ever read "Y-Paper AI". No provider, no model, no
 * version — in the copy, the errors, the metadata, the PDFs, the client bundle
 * or an accessible name.
 *
 * The list below is the banned-term list. It lives in the test file, on
 * purpose: a grep that shares a constant with the code it checks proves
 * nothing.
 */
const BANNED = [
  'gemini',
  'google ai',
  'aistudio',
  'ai studio',
  'generative language',
  'vertex',
  'openrouter',
  'groq',
  'z.ai',
  'glm-',
  'cerebras',
  'anthropic',
  'claude',
  'openai',
  'gpt-',
  'llama',
  'mistral',
  'hydrogen',
];

/** Files a student can read: copy, components, static assets. */
const USER_FACING_DIRS = ['app', 'components', 'messages', 'locales', 'public'];

/**
 * The prefix that would put a secret in the browser. Assembled, not written.
 *
 * The Firebase web configuration is the one exception: it is public by design
 * (it is in every Firebase web app) and it is protected by the security rules
 * in `firestore.rules` and `storage.rules`, not by secrecy. Those six names are
 * allowed; nothing else is.
 */
const PUBLIC_PREFIX = ['NEXT', 'PUBLIC'].join('_') + '_';
const ALLOWED_PUBLIC = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_APP_ID',
  'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
];

function walk(dir: string, out: string[] = []): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry === 'node_modules' || entry === '.next' || entry === '.git') continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

describe('the AI has one name and it is Y-Paper AI', () => {
  it('no user-facing file mentions a provider or a model', () => {
    const hits: string[] = [];
    for (const dir of USER_FACING_DIRS) {
      for (const file of walk(path.join(process.cwd(), dir))) {
        // the vendored pdf.js worker is a build artifact, not our copy
        if (file.endsWith('pdf.worker.min.mjs')) continue;
        const text = readFileSync(file, 'utf8').toLowerCase();
        for (const term of BANNED) {
          if (text.includes(term)) hits.push(`${path.relative(process.cwd(), file)}: ${term}`);
        }
      }
    }
    assert.deepEqual(hits, [], `provider names reached a user-facing file:\n${hits.join('\n')}`);
  });

  it('the name is defined in exactly one place', () => {
    const brand = readFileSync(path.join(process.cwd(), 'lib', 'brand.ts'), 'utf8');
    const exports = brand.match(/export const AI_NAME = '([^']+)';/);
    assert.ok(exports, 'AI_NAME is not defined in lib/brand.ts');
    assert.equal(exports![1], 'Y-Paper AI');
  });

  it('the two student-facing failure sentences name only Y-Paper AI', async () => {
    const { AI_NAME, AI_BUSY_MESSAGE, AI_UNREADABLE_MESSAGE, AI_UNAVAILABLE_MESSAGE } = await import(
      '@/lib/brand'
    );
    assert.equal(AI_NAME, 'Y-Paper AI');
    for (const sentence of [AI_BUSY_MESSAGE, AI_UNREADABLE_MESSAGE, AI_UNAVAILABLE_MESSAGE]) {
      assert.ok(sentence.includes('Y-Paper AI'));
      const lower = sentence.toLowerCase();
      for (const term of BANNED) {
        assert.ok(!lower.includes(term), `the sentence mentions ${term}`);
      }
    }
  });

  it('no configuration-shaped variable is public', () => {
    const hits: string[] = [];
    for (const file of walk(process.cwd())) {
      if (
        file.includes(`${path.sep}node_modules${path.sep}`) ||
        file.includes(`${path.sep}.next${path.sep}`) ||
        file.includes(`${path.sep}.git${path.sep}`) ||
        file.includes(`${path.sep}.firebase${path.sep}`) ||
        file.endsWith('.pdf')
      ) {
        continue;
      }
      const text = readFileSync(file, 'utf8');
      // the needle is built at runtime so this file does not contain it either
      if (!text.includes(PUBLIC_PREFIX)) continue;
      const names = text.match(/NEXT_PUBLIC_[A-Z0-9_]+/g) ?? [];
      const offending = names.filter((name) => !ALLOWED_PUBLIC.includes(name));
      if (offending.length > 0) {
        hits.push(`${path.relative(process.cwd(), file)}: ${[...new Set(offending)].join(', ')}`);
      }
    }
    assert.deepEqual(hits, [], `a public variable is declared in: ${hits.join(', ')}`);
  });
});
