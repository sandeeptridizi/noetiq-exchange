import type { CookieOptions, Request, Response } from "express";
import { env, isDev } from "../../config/env.js";
import { unauthorized } from "../../lib/errors.js";
import { addDays } from "../../lib/format.js";
import { randomToken, sha256, signAccessToken, type TokenAccount } from "../../lib/security.js";
import { db } from "../../prisma/db.js";
import { buyerProfile } from "../buyer/profile.js";
import { sellerProfile } from "../profile/service.js";

interface AccountSessions {
  accountType: TokenAccount;
  /** Key the profile is returned under, next to `accessToken`. */
  profileKey: string;
  profile: (accountId: string) => Promise<unknown>;
  /** True while the account exists, is not deleted and may sign in. */
  isActive: (accountId: string) => Promise<boolean>;
  touchLogin: (accountId: string) => Promise<unknown>;
}

/** Refresh-token sessions for one account table; each gets its own cookie and path. */
function sessionsFor(config: AccountSessions) {
  const { accountType } = config;
  const cookie = `nx_${accountType}_refresh`;
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: !isDev,
    path: `/api/auth/${accountType}`,
  };

  async function respond(res: Response, accountId: string, sessionId: string, refreshToken: string, status = 200) {
    res.cookie(cookie, refreshToken, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000 });
    res.status(status).json({
      accessToken: await signAccessToken({ accountType, accountId, sessionId }),
      [config.profileKey]: await config.profile(accountId),
    });
  }

  return {
    async start(req: Request, res: Response, accountId: string, status = 200) {
      const refreshToken = randomToken();
      const session = await db.orm.public.Session.create({
        accountType,
        accountId,
        refreshTokenHash: sha256(refreshToken),
        userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
        ipAddress: req.ip ?? null,
        expiresAt: addDays(env.REFRESH_TOKEN_DAYS),
      });
      await config.touchLogin(accountId);
      await respond(res, accountId, session.id, refreshToken, status);
    },

    /** Swaps the refresh token for a new one; the old one stops working immediately. */
    async refresh(req: Request, res: Response) {
      const token = req.cookies?.[cookie];
      if (typeof token !== "string") throw unauthorized();

      const next = randomToken();
      const session = await db.orm.public.Session.where({ refreshTokenHash: sha256(token), accountType })
        .where((s) => s.revokedAt.isNull())
        .where((s) => s.expiresAt.gt(new Date()))
        .update({ refreshTokenHash: sha256(next), expiresAt: addDays(env.REFRESH_TOKEN_DAYS) });
      if (!session || !(await config.isActive(session.accountId))) {
        res.clearCookie(cookie, cookieOptions);
        throw unauthorized();
      }
      await respond(res, session.accountId, session.id, next);
    },

    async end(req: Request, res: Response) {
      const token = req.cookies?.[cookie];
      if (typeof token === "string") {
        await db.orm.public.Session.where({ refreshTokenHash: sha256(token), accountType }).update({
          revokedAt: new Date(),
        });
      }
      res.clearCookie(cookie, cookieOptions);
      res.status(204).end();
    },
  };
}

const usable = (account: { status: string; deletedAt: Date | null } | null) =>
  Boolean(account && !account.deletedAt && account.status === "active");

export const sellerSessions = sessionsFor({
  accountType: "seller",
  profileKey: "seller",
  profile: sellerProfile,
  isActive: async (id) => usable(await db.orm.public.Seller.where({ id }).first()),
  touchLogin: (id) => db.orm.public.Seller.where({ id }).update({ lastLoginAt: new Date() }),
});

export const buyerSessions = sessionsFor({
  accountType: "buyer",
  profileKey: "buyer",
  profile: buyerProfile,
  isActive: async (id) => usable(await db.orm.public.Buyer.where({ id }).first()),
  touchLogin: (id) => db.orm.public.Buyer.where({ id }).update({ lastLoginAt: new Date() }),
});
