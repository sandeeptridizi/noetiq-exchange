import type { NextFunction, Request, Response } from "express";
import { forbidden, unauthorized } from "../lib/errors.js";
import { type TokenAccount, verifyAccessToken } from "../lib/security.js";
import { db } from "../prisma/db.js";

export interface SellerAuth {
  sellerId: string;
  sessionId: string;
  sellerType: "owner" | "developer" | "broker";
}

export interface BuyerAuth {
  buyerId: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: SellerAuth;
      buyer?: BuyerAuth;
    }
  }
}

/**
 * Resolves the bearer token to a live session of the given account type.
 * The session row is checked on every call so revoking a device takes effect at once.
 */
async function liveSession(req: Request, accountType: TokenAccount) {
  const header = req.headers.authorization;
  const claims = header?.startsWith("Bearer ") ? await verifyAccessToken(header.slice(7)) : null;
  if (!claims || claims.accountType !== accountType) return null;

  const session = await db.orm.public.Session.where({ id: claims.sessionId }).first();
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt < new Date() ||
    session.accountType !== accountType ||
    session.accountId !== claims.accountId
  ) {
    return null;
  }
  return session;
}

export async function requireSeller(req: Request, _res: Response, next: NextFunction) {
  const session = await liveSession(req, "seller");
  if (!session) throw unauthorized();

  const seller = await db.orm.public.Seller.where({ id: session.accountId }).first();
  if (!seller || seller.deletedAt) throw unauthorized();
  if (seller.status !== "active") throw forbidden("This account is not active. Contact support.");

  req.auth = { sellerId: seller.id, sessionId: session.id, sellerType: seller.sellerType };
  next();
}

export function sellerOf(req: Request): SellerAuth {
  if (!req.auth) throw unauthorized();
  return req.auth;
}

async function buyerFor(req: Request): Promise<BuyerAuth | null> {
  const session = await liveSession(req, "buyer");
  if (!session) return null;
  const buyer = await db.orm.public.Buyer.where({ id: session.accountId }).first();
  if (!buyer || buyer.deletedAt) return null;
  if (buyer.status !== "active") throw forbidden("This account is not active. Contact support.");
  return { buyerId: buyer.id, sessionId: session.id };
}

export async function requireBuyer(req: Request, _res: Response, next: NextFunction) {
  const buyer = await buyerFor(req);
  if (!buyer) throw unauthorized();
  req.buyer = buyer;
  next();
}

/** For public routes that guests may call: attaches the buyer when a valid token is sent. */
export async function optionalBuyer(req: Request, _res: Response, next: NextFunction) {
  if (req.headers.authorization) {
    const buyer = await buyerFor(req);
    // A stale token must fail loudly so the client refreshes it, rather than acting as a guest.
    if (!buyer) throw unauthorized();
    req.buyer = buyer;
  }
  next();
}

export function buyerOf(req: Request): BuyerAuth {
  if (!req.buyer) throw unauthorized();
  return req.buyer;
}
