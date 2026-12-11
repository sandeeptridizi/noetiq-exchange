import { z } from "zod";
import { badRequest, notFound } from "./errors.js";

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    fields[issue.path.join(".") || "body"] ??= issue.message;
  }
  throw badRequest(Object.values(fields)[0] ?? "Invalid request.", fields);
}

const uuid = z.uuid();

/** Route ids are UUIDs; anything else cannot exist, so answer 404 rather than a driver error. */
export function idParam(value: unknown, what: string): string {
  const result = uuid.safeParse(value);
  if (!result.success) throw notFound(what);
  return result.data;
}

export const phone = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.");
export const email = z.email("Enter a valid email address.").max(254).transform((v) => v.toLowerCase());
export const password = z
  .string()
  .min(8, "Use at least 8 characters with letters and numbers.")
  .max(72, "Passwords can be at most 72 characters.")
  .regex(/[A-Za-z]/, "Use at least 8 characters with letters and numbers.")
  .regex(/\d/, "Use at least 8 characters with letters and numbers.");
