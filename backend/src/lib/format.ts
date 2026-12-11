import { randomBytes } from "node:crypto";

/** Decimal columns arrive as strings. */
export const num = (v: string | number | null | undefined) => (v == null ? undefined : Number(v));
export const money = (v: number) => v.toFixed(2);
export const iso = (v: Date | null | undefined) => v?.toISOString();
export const addDays = (days: number, from = new Date()) => new Date(from.getTime() + days * 86_400_000);

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "item"
  );
}

// No 0/O/1/I, so codes can be read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function shortCode(prefix: string, length = 7) {
  const bytes = randomBytes(length);
  let out = "";
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return `${prefix}-${out}`;
}
