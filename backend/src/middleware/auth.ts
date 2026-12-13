import type { NextFunction, Request, Response } from "express";
import { forbidden, unauthorized } from "../lib/errors.js";
import { type TokenAccount, verifyAccessToken } from "../lib/security.js";
import { db } from "../prisma/db.js";
import { type Permission, permissionsOf, type StaffType } from "../modules/admin/profile.js";

export interface SellerAuth {
  sellerId: string;
  sessionId: string;
  sellerType: "owner" | "developer" | "broker";
}

export interface BuyerAuth {
  buyerId: string;
  sessionId: string;
}

export interface AdminAuth {
  type: StaffType;
  id: string;
  name: string;
  sessionId: string;
  permissions: Permission[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: SellerAuth;
      buyer?: BuyerAuth;
      admin?: AdminAuth;
    }
  }
}

/**
 * Resolves the bearer token to a live session of the given account type.
 * The session row is checked on every call so revoking a device takes effect at once.
 */
async function liveSession(req: Request, ...accountTypes: TokenAccount[]) {
  const header = req.headers.authorization;
  const claims = header?.startsWith("Bearer ") ? await verifyAccessToken(header.slice(7)) : null;
  if (!claims || !accountTypes.includes(claims.accountType)) return null;
  const accountType = claims.accountType;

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

/** Super Admins and Admins. Permissions are read on every call, so a role change applies at once. */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const session = await liveSession(req, "super_admin", "admin");
  if (!session) throw unauthorized();
  const type = session.accountType as StaffType;
  const account =
    type === "super_admin"
      ? await db.orm.public.SuperAdmin.where({ id: session.accountId }).first()
      : await db.orm.public.Admin.where({ id: session.accountId }).first();
  if (!account || account.deletedAt) throw unauthorized();
  if (account.status !== "active") throw forbidden("This staff account is suspended. Contact a Super Admin.");

  const roleId = type === "admin" ? (account as unknown as { roleId: string | null }).roleId : null;
  req.admin = {
    type,
    id: account.id,
    name: account.name,
    sessionId: session.id,
    permissions: await permissionsOf(type, roleId),
  };
  next();
}

export function adminOf(req: Request): AdminAuth {
  if (!req.admin) throw unauthorized();
  return req.admin;
}

/** Use after requireAdmin. */
export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!adminOf(req).permissions.includes(permission)) {
      throw forbidden("Your role doesn't include this part of the admin panel.");
    }
    next();
  };
}
