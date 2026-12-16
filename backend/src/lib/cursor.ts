import { and, or, type Condition } from "@prisma/orm-postgres/orm-client";
import { z } from "zod";
import { badRequest } from "./errors.js";

/**
 * Keyset ("cursor") pagination. A list is read in a fixed order whose last key
 * is the unique id; the cursor holds the sort values of the last row sent, and
 * the next page is every row that sorts after it. Unlike page/offset, the
 * database never reads and throws away the rows before the cursor, and rows
 * added or removed while someone is paging do not shift what they see next.
 *
 * Usage, for an order on plain non-null columns (the ORM builds the keyset):
 *
 *   const { cursor, limit } = parse(pageQuery(), req.query);
 *   const after = decodeCursor(cursor, { createdAt: "date", id: "string" });
 *   let q = Model.orderBy([(m) => m.createdAt.desc(), (m) => m.id.desc()]);
 *   if (after) q = q.cursor(after);
 *   const { rows, nextCursor } = cut(await q.limit(limit + 1).all(), limit, (m) => ({ createdAt: m.createdAt, id: m.id }));
 *   res.json({ items: rows.map(toThing), nextCursor });
 *
 * The ORM's cursor() refuses orders on nullable columns (nulls placement) and
 * on expressions; build those keysets with seek().
 *
 * Timestamps are stored with millisecond precision (timestamptz(3)), so a JS
 * Date round-trips exactly and equality on it is safe.
 */

export type CursorValue = string | number | Date | null;
type Kind = "date" | "string" | "number";
export type CursorKind = Kind | `${Kind}?`;
type ValueOf<K extends CursorKind> = K extends `${infer B extends Kind}?` ? ValueOf<B> | null : K extends "date" ? Date : K extends "number" ? number : string;
export type CursorShape = Record<string, CursorKind>;
export type CursorOf<S extends CursorShape> = { [P in keyof S]: ValueOf<S[P]> };

/** Query string for a list: an opaque cursor from the previous response and a page size. */
export const pageQuery = (defaultLimit = 20, maxLimit = 100) =>
  z.object({
    cursor: z.string().max(1024).optional(),
    limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
  });

export function encodeCursor(values: Readonly<Record<string, CursorValue>>): string {
  const plain = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]));
  return Buffer.from(JSON.stringify(plain)).toString("base64url");
}

const invalid = () => badRequest("This list has changed. Reload it and try again.");

/** Reads a cursor back into typed sort values; `shape` names each key and its type ("date?" allows null). */
export function decodeCursor<S extends CursorShape>(raw: string | undefined, shape: S): CursorOf<S> | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    throw invalid();
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw invalid();
  const source = parsed as Record<string, unknown>;
  const out: Record<string, CursorValue> = {};
  for (const [key, kind] of Object.entries(shape)) {
    const v = source[key];
    const nullable = kind.endsWith("?");
    const base = (nullable ? kind.slice(0, -1) : kind) as Kind;
    if (v === null && nullable) out[key] = null;
    else if (base === "number" && typeof v === "number" && Number.isFinite(v)) out[key] = v;
    else if (base === "string" && typeof v === "string" && v.length <= 400) out[key] = v;
    else if (base === "date" && typeof v === "string" && !Number.isNaN(new Date(v).getTime())) out[key] = new Date(v);
    else throw invalid();
  }
  return out as CursorOf<S>;
}

/** What a column must offer to take part in a seek() keyset. */
export interface Seekable {
  isNull(): Condition;
}

/**
 * One sort key for seek(): the column, its direction, the cursor's value for it
 * and whether the column can hold null (ordered with `{ nulls: "last" }`).
 */
export type SeekKey = readonly [column: Seekable, direction: "asc" | "desc", value: CursorValue, nullable?: boolean];

// Operands are typed per column codec; decodeCursor already checked each value's type.
type Comparable = Seekable & { eq(v: unknown): Condition; lt(v: unknown): Condition; gt(v: unknown): Condition };

/**
 * The condition "sorts after the cursor row" for an ORDER BY over `keys`, for
 * orders the ORM's cursor() refuses (nullable columns). For keys (a, b, id):
 * a beyond, or a equal and b beyond, or a and b equal and id beyond. With nulls
 * last, null sorts after every value, and nothing in that column sorts after a null.
 */
export function seek(keys: readonly SeekKey[]): Condition {
  const branches: Condition[] = [];
  const equal: Condition[] = [];
  for (const [column, direction, value, nullable] of keys) {
    const col = column as Comparable;
    if (value === null) {
      equal.push(col.isNull());
      continue;
    }
    const beyond = direction === "desc" ? col.lt(value) : col.gt(value);
    const after = nullable ? or(beyond, col.isNull()) : beyond;
    branches.push(equal.length ? and(...equal, after) : after);
    equal.push(col.eq(value));
  }
  if (!branches.length) throw invalid();
  return branches.length === 1 ? branches[0]! : or(...branches);
}

export type Page<T> = { items: T[]; nextCursor: string | null };

/**
 * Trims a result read with `limit + 1` rows to the page, and makes the cursor
 * for the next page from the last row kept (null when nothing follows).
 */
export function cut<R>(rows: R[], limit: number, key: (row: R) => Readonly<Record<string, CursorValue>>) {
  if (rows.length <= limit) return { rows, nextCursor: null as string | null };
  const kept = rows.slice(0, limit);
  return { rows: kept, nextCursor: encodeCursor(key(kept[kept.length - 1]!)) as string | null };
}

/** Escapes a search word for ILIKE and wraps it in wildcards. */
export const likeText = (word: string) => `%${word.replace(/[\\%_]/g, "\\$&")}%`;

/** Splits a search box value into words (at most 6, to bound the query). */
export const searchWords = (q: string | undefined) =>
  (q ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
