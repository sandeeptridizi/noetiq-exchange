import type { NextFunction, Request, Response } from "express";
import { forbidden, unauthorized } from "../lib/errors.js";
import { verifyAccessToken } from "../lib/security.js";
import { db } from "../prisma/db.js";

export interface SellerAuth {
  sellerId: string;
  sessionId: string;
  sellerType: "owner" | "developer" | "broker";
}

declare global {
  namespace Express {
    interface Request {
      auth?: SellerAuth;
    }
  }
}

/** Checks the session row on every call so revoking a device takes effect at once. */
export async function requireSeller(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const claims = header?.startsWith("Bearer ") ? await verifyAccessToken(header.slice(7)) : null;
  if (!claims) throw unauthorized();

  const session = await db.orm.public.Session.where({ id: claims.sessionId }).first();
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt < new Date() ||
    session.accountType !== "seller" ||
    session.accountId !== claims.sellerId
  ) {
    throw unauthorized();
  }

  const seller = await db.orm.public.Seller.where({ id: claims.sellerId }).first();
  if (!seller || seller.deletedAt) throw unauthorized();
  if (seller.status !== "active") throw forbidden("This account is not active. Contact support.");

  req.auth = { sellerId: seller.id, sessionId: session.id, sellerType: seller.sellerType };
  next();
}

export function sellerOf(req: Request): SellerAuth {
  if (!req.auth) throw unauthorized();
  return req.auth;
}
