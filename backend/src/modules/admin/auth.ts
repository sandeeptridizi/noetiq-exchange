import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { isDev } from "../../config/env.js";
import { ApiError, badRequest, forbidden } from "../../lib/errors.js";
import { email, parse } from "../../lib/validate.js";
import { db } from "../../prisma/db.js";
import { checkOtp, sendOtp } from "../auth/otp.js";
import { adminSessions } from "../auth/sessions.js";
import type { StaffType } from "./profile.js";

/**
 * Mounted at /api/auth/admin. Staff sign in with email and password, then a
 * one-time code sent to their phone. The code is only issued after the password
 * checks out, so holding a valid code proves both steps.
 */
export const adminAuthRouter = Router();

const limiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many attempts. Wait a few minutes." } },
  });
const attempts = limiter(30);

/** Super Admin first: an email is expected in one table only. */
async function staffByEmail(address: string): Promise<{ type: StaffType; account: StaffLogin } | null> {
  const superAdmin = await db.orm.public.SuperAdmin.where({ email: address }).first();
  if (superAdmin) return { type: "super_admin", account: superAdmin };
  const admin = await db.orm.public.Admin.where({ email: address }).first();
  return admin ? { type: "admin", account: admin } : null;
}

interface StaffLogin {
  id: string;
  name: string;
  phone: string | null;
  passwordHash: string;
  status: string;
  deletedAt: Date | null;
}

function assertActive(account: StaffLogin) {
  if (account.deletedAt || account.status !== "active") {
    throw forbidden("This staff account is suspended. Contact a Super Admin.");
  }
}

// Compared against when no account exists, so both outcomes take the same time.
const DUMMY_HASH = bcrypt.hashSync("no-such-account", 12);

adminAuthRouter.post("/login", attempts, async (req, res) => {
  const body = parse(z.object({ email, password: z.string().min(1, "Enter your password.").max(72) }), req.body);
  const found = await staffByEmail(body.email);
  const matches = await bcrypt.compare(body.password, found?.account.passwordHash ?? DUMMY_HASH);
  if (!found || !matches) throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  assertActive(found.account);
  if (!isDev) {
    // No SMS provider is connected yet, and the second step is not optional.
    throw new ApiError(503, "OTP_UNAVAILABLE", "Two-step sign-in needs the SMS service, which isn't connected yet.");
  }
  const { devCode } = await sendOtp(found.type, body.email, "login");
  res.json({ phoneHint: found.account.phone?.slice(-4) ?? null, devCode });
});

adminAuthRouter.post("/otp/verify", attempts, async (req, res) => {
  const body = parse(z.object({ email, code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") }), req.body);
  const found = await staffByEmail(body.email);
  if (!found) throw badRequest("That code has expired. Request a new one.", { code: "That code has expired." });
  const otp = await checkOtp(found.type, body.email, "login", body.code);
  assertActive(found.account);
  await otp.consume();
  await adminSessions.start(req, res, found.account.id, 200, found.type);
});

adminAuthRouter.post("/refresh", limiter(300), adminSessions.refresh);
adminAuthRouter.post("/logout", adminSessions.end);
