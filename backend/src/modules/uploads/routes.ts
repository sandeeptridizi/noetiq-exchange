import { Router } from "express";
import { sellerOf } from "../../middleware/auth.js";
import { singleFile, storeFile } from "./storage.js";

export const uploadRouter = Router();

uploadRouter.post("/", singleFile, async (req, res) => {
  const file = await storeFile(req.file, {
    sellerId: sellerOf(req).sellerId,
    visibility: "public",
    imagesOnly: req.query["kind"] === "image",
  });
  res.status(201).json({ url: file.url, name: file.name, sizeKb: Math.max(1, Math.round(file.sizeBytes / 1024)) });
});
