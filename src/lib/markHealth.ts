/**
 * A count of the marking channels that are switched on, and nothing else.
 * No provider is named, no key is read back out, no key material leaves the
 * server: this only says how many places y-Paper's AI can be reached from.
 */
const KEY_NAME = /(GEMINI|GOOGLE_API|GOOGLE_GENAI|MARKING_API|GROQ|NIM|NVIDIA)/;

export type MarkHealth = { channels: number; modelOverrides: number; ready: boolean };

export function markHealth(): MarkHealth {
  const seen = new Set<string>();
  for (const [name, value] of Object.entries(process.env)) {
    if (!value || value.trim().length < 9) continue;
    if (!KEY_NAME.test(name.toUpperCase())) continue;
    if (name.toUpperCase().endsWith("_MODEL")) continue;
    seen.add(name);
  }
  const modelOverrides = ["MARKING_MODEL", "GROQ_MODEL", "NIM_MODEL", "GEMINI_MODEL"].filter((name) =>
    Boolean(process.env[name]?.trim()),
  ).length;
  return { channels: seen.size, modelOverrides, ready: seen.size > 0 };
}
