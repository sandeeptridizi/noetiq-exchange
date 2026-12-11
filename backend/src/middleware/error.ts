import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ApiError } from "../lib/errors.js";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found." } });
}

export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error);

  if (error instanceof ApiError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message, fields: error.fields } });
    return;
  }
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "The file is too large." : "Upload failed.";
    res.status(400).json({ error: { code: error.code, message } });
    return;
  }
  const type = (error as { type?: string } | null)?.type;
  if (type === "entity.parse.failed" || type === "entity.too.large") {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: "Could not read the request body." } });
    return;
  }

  console.error(`[${req.method} ${req.originalUrl}]`, error);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}
