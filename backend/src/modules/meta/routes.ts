import { Router } from "express";
import { referenceData } from "./service.js";

export const metaRouter = Router();

metaRouter.get("/", async (_req, res) => {
  res.json(await referenceData());
});
