import type { CookieOptions, Request, Response } from "express";
import { env, isDev } from "../../config/env.js";
import { unauthorized } from "../../lib/errors.js";
import { addDays } from "../../lib/format.js";
import { randomToken, sha256, signAccessToken, type TokenAccount } from "../../lib/security.js";
import { db } from "../../prisma/db.js";
import { buyerProfile } from "../buyer/profile.js";
import { sellerProfile } from "../profile/service.js";
import { adminProfile, staffAccount } from "../admin/profile.js";

interface AccountSessions {
  /** Names the refresh cookie and its path, /api/auth/<scope>. */
  scope: string;
  /** Account tables that sign in through this scope; the first is the default. */
  accountTypes: [TokenAccount, ...TokenAccount[]];
  /** Key the profile is returned under, next to `accessToken`. */
  profileKey: string;
  profile: (accountId: string, accountType: TokenAccount) => Promise<unknown>;
  /** True while the account exists, is not deleted and may sign in. */
  isActive: (accountId: string, accountType: TokenAccount) => Promise<boolean>;
  touchLogin: (accountId: string, accountType: TokenAccount) => Promise<unknown>;
}

/** Refresh-token sessions for one sign-in scope; each gets its own cookie and path. */
function sessionsFor(config: AccountSessions) {
  const { scope, accountTypes } = config;
  const cookie = `nx_${scope}_refresh`;
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: !isDev,
    path: `/api/auth/${scope}`,
  };

  async function respond(
    res: Response,
    accountType: TokenAccount,
    accountId: string,
    sessionId: string,
    refreshToken: string,
    status = 200,
  ) {
    res.cookie(cookie, refreshToken, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000 });
    res.status(status).json({
      accessToken: await signAccessToken({ accountType, accountId, sessionId }),
      [config.profileKey]: await config.profile(accountId, accountType),
    });
  }

  return {
    async start(req: Request, res: Response, accountId: string, status = 200, accountType = accountTypes[0]) {
      const refreshToken = randomToken();
      const session = await db.orm.public.Session.create({
        accountType,
        accountId,
        refreshTokenHash: sha256(refreshToken),
        userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
        ipAddress: req.ip ?? null,
        expiresAt: addDays(env.REFRESH_TOKEN_DAYS),
      });
      await config.touchLogin(accountId, accountType);
      await respond(res, accountType, accountId, session.id, refreshToken, status);
    },

    /** Swaps the refresh token for a new one; the old one stops working immediately. */
    async refresh(req: Request, res: Response) {
      const token = req.cookies?.[cookie];
      if (typeof token !== "string") throw unauthorized();

      const next = randomToken();
      const session = await db.orm.public.Session.where({ refreshTokenHash: sha256(token) })
        .where((s) => s.accountType.in(accountTypes))
        .where((s) => s.revokedAt.isNull())
        .where((s) => s.expiresAt.gt(new Date()))
        .update({ refreshTokenHash: sha256(next), expiresAt: addDays(env.REFRESH_TOKEN_DAYS) });
      const accountType = session?.accountType as TokenAccount | undefined;
      if (!session || !accountType || !(await config.isActive(session.accountId, accountType))) {
        res.clearCookie(cookie, cookieOptions);
        throw unauthorized();
      }
      await respond(res, accountType, session.accountId, session.id, next);
    },

    async end(req: Request, res: Response) {
      const token = req.cookies?.[cookie];
      if (typeof token === "string") {
        await db.orm.public.Session.where({ refreshTokenHash: sha256(token) })
          .where((s) => s.accountType.in(accountTypes))
          .update({ revokedAt: new Date() });
      }
      res.clearCookie(cookie, cookieOptions);
      res.status(204).end();
    },
  };
}

const usable = (account: { status: string; deletedAt: Date | null } | null) =>
  Boolean(account && !account.deletedAt && account.status === "active");

export const sellerSessions = sessionsFor({
  scope: "seller",
  accountTypes: ["seller"],
  profileKey: "seller",
  profile: sellerProfile,
  isActive: async (id) => usable(await db.orm.public.Seller.where({ id }).first()),
  touchLogin: (id) => db.orm.public.Seller.where({ id }).update({ lastLoginAt: new Date() }),
});

export const buyerSessions = sessionsFor({
  scope: "buyer",
  accountTypes: ["buyer"],
  profileKey: "buyer",
  profile: buyerProfile,
  isActive: async (id) => usable(await db.orm.public.Buyer.where({ id }).first()),
  touchLogin: (id) => db.orm.public.Buyer.where({ id }).update({ lastLoginAt: new Date() }),
});

/** Super Admins and Admins share one sign-in; the session row records which table the account is in. */
export const adminSessions = sessionsFor({
  scope: "admin",
  accountTypes: ["super_admin", "admin"],
  profileKey: "admin",
  profile: (id, type) => adminProfile(type as "super_admin" | "admin", id),
  isActive: async (id, type) => usable(await staffAccount(type as "super_admin" | "admin", id)),
  touchLogin: (id, type) =>
    type === "super_admin"
      ? db.orm.public.SuperAdmin.where({ id }).update({ lastLoginAt: new Date() })
      : db.orm.public.Admin.where({ id }).update({ lastLoginAt: new Date() }),
});
