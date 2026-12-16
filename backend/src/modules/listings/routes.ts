import { Router } from "express";
import { z } from "zod";
import { pageQuery } from "../../lib/cursor.js";
import { idParam, parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { listingSchema } from "./schema.js";
import * as listings from "./service.js";

export const listingRouter = Router();

const submitFlag = z.object({ submit: z.boolean().default(false) });

const flag = z.enum(["1", "true"]).optional().transform(Boolean);

const listQuery = pageQuery(20, 100).extend({
  status: z.enum(listings.LISTING_STATUSES).optional(),
  category: z.string().max(40).optional(),
  transaction: z.enum(["sale", "lease", "rent"]).optional(),
  projectId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  tracked: flag,
  attention: flag,
  sort: z.enum(["updated", "views", "enquiries", "price"]).default("updated"),
});

/** One page of the seller's listings: `{ items, nextCursor }`. */
listingRouter.get("/", async (req, res) => {
  res.json(await listings.listListings(sellerOf(req).sellerId, parse(listQuery, req.query)));
});

listingRouter.post("/", async (req, res) => {
  const { submit } = parse(submitFlag, req.body);
  const input = parse(listingSchema, req.body);
  res.status(201).json(await listings.saveListing(sellerOf(req).sellerId, null, input, submit));
});

listingRouter.get("/:id", async (req, res) => {
  res.json(await listings.getListing(sellerOf(req).sellerId, idParam(req.params["id"], "Listing")));
});

listingRouter.put("/:id", async (req, res) => {
  const { submit } = parse(submitFlag, req.body);
  const input = parse(listingSchema, req.body);
  res.json(await listings.saveListing(sellerOf(req).sellerId, idParam(req.params["id"], "Listing"), input, submit));
});

listingRouter.delete("/:id", async (req, res) => {
  await listings.deleteListing(sellerOf(req).sellerId, idParam(req.params["id"], "Listing"));
  res.status(204).end();
});

listingRouter.post("/:id/deactivate", async (req, res) => {
  res.json(await listings.deactivateListing(sellerOf(req).sellerId, idParam(req.params["id"], "Listing")));
});

listingRouter.post("/:id/renew", async (req, res) => {
  res.json(await listings.renewListing(sellerOf(req).sellerId, idParam(req.params["id"], "Listing")));
});

listingRouter.post("/:id/duplicate", async (req, res) => {
  res.status(201).json(await listings.duplicateListing(sellerOf(req).sellerId, idParam(req.params["id"], "Listing")));
});

listingRouter.patch("/:id/availability", async (req, res) => {
  const { availability } = parse(
    z.object({ availability: z.enum(["available", "sold", "leased", "rented", "unavailable"]) }),
    req.body,
  );
  res.json(await listings.setAvailability(sellerOf(req).sellerId, idParam(req.params["id"], "Listing"), availability));
});

listingRouter.post("/:id/feature", async (req, res) => {
  res.json(await listings.featureWithCredit(sellerOf(req).sellerId, idParam(req.params["id"], "Listing")));
});
