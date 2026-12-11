import type { CookieOptions, Request, Response } from "express";
import { env, isDev } from "../../config/env.js";
import { unauthorized } from "../../lib/errors.js";
import { addDays } from "../../lib/format.js";
import { randomToken, sha256, signAccessToken } from "../../lib/security.js";
import { db } from "../../prisma/db.js";
import { sellerProfile } from "../profile/service.js";

export const REFRESH_COOKIE = "nx_seller_refresh";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: !isDev,
  path: "/api/auth/seller",
};

async function respondWithSession(res: Response, sellerId: string, sessionId: string, refreshToken: string, status = 200) {
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000 });
  res.status(status).json({
    accessToken: await signAccessToken({ sellerId, sessionId }),
    seller: await sellerProfile(sellerId),
  });
}

export async function startSession(req: Request, res: Response, sellerId: string, status = 200) {
  const refreshToken = randomToken();
  const session = await db.orm.public.Session.create({
    accountType: "seller",
    accountId: sellerId,
    refreshTokenHash: sha256(refreshToken),
    userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
    ipAddress: req.ip ?? null,
    expiresAt: addDays(env.REFRESH_TOKEN_DAYS),
  });
  await db.orm.public.Seller.where({ id: sellerId }).update({ lastLoginAt: new Date() });
  await respondWithSession(res, sellerId, session.id, refreshToken, status);
}

/** Swaps the refresh token for a new one; the old one stops working immediately. */
export async function refreshSession(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (typeof token !== "string") throw unauthorized();

  const next = randomToken();
  const session = await db.orm.public.Session.where({ refreshTokenHash: sha256(token), accountType: "seller" })
    .where((s) => s.revokedAt.isNull())
    .where((s) => s.expiresAt.gt(new Date()))
    .update({ refreshTokenHash: sha256(next), expiresAt: addDays(env.REFRESH_TOKEN_DAYS) });
  const seller = session && (await db.orm.public.Seller.where({ id: session.accountId }).first());
  if (!session || !seller || seller.deletedAt || seller.status !== "active") {
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    throw unauthorized();
  }
  await respondWithSession(res, seller.id, session.id, next);
}

export async function endSession(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (typeof token === "string") {
    await db.orm.public.Session.where({ refreshTokenHash: sha256(token) }).update({ revokedAt: new Date() });
  }
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
}
