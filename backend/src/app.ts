import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { apiRouter } from "./modules/index.js";
import { PUBLIC_UPLOAD_DIR } from "./modules/uploads/storage.js";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
if (env.CORS_ORIGINS.length) app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());

// Listing and project media only; KYC documents live outside this folder.
app.use("/uploads", express.static(PUBLIC_UPLOAD_DIR, { index: false, maxAge: "7d" }));

app.get("/", (_req, res) => {
  res.json({ message: "Server healthy!" });
});
app.use("/api", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
