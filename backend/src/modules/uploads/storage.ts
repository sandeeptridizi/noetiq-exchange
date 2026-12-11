import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { badRequest } from "../../lib/errors.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../uploads");
export const PUBLIC_UPLOAD_DIR = path.join(ROOT, "public");
const PRIVATE_UPLOAD_DIR = path.join(ROOT, "private");

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const singleFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 5 },
}).single("file");

/** Type is decided by the file's first bytes, never by its name or declared mime type. */
function sniff(buffer: Buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: "png", mime: "image/png" };
  }
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return { ext: "webp", mime: "image/webp" };
  }
  if (buffer.toString("ascii", 0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  return null;
}

export async function storeFile(
  file: Express.Multer.File | undefined,
  options: { sellerId: string; visibility: "public" | "private"; imagesOnly?: boolean },
) {
  if (!file) throw badRequest("Choose a file to upload.");
  const type = sniff(file.buffer);
  if (!type || (options.imagesOnly && !type.mime.startsWith("image/"))) {
    throw badRequest(options.imagesOnly ? "Upload a JPG, PNG or WebP image." : "Upload a PDF, JPG, PNG or WebP file.");
  }

  const name = `${randomUUID()}.${type.ext}`;
  const base = options.visibility === "public" ? PUBLIC_UPLOAD_DIR : PRIVATE_UPLOAD_DIR;
  await mkdir(path.join(base, options.sellerId), { recursive: true });
  await writeFile(path.join(base, options.sellerId, name), file.buffer);

  const storageKey = `${options.sellerId}/${name}`;
  return {
    storageKey,
    url: options.visibility === "public" ? `/uploads/${storageKey}` : "",
    name: file.originalname.slice(0, 200),
    mimeType: type.mime,
    sizeBytes: file.size,
  };
}

/** Media a seller may attach: their own uploads, or an https link. */
export function isAllowedMediaUrl(url: string, sellerId: string) {
  if (url.startsWith(`/uploads/${sellerId}/`)) return !url.includes("..");
  return url.startsWith("https://");
}
