import { isDev } from "../../config/env.js";
import { ApiError, badRequest } from "../../lib/errors.js";
import { generateOtp, hashOtp, safeEqual, type TokenAccount } from "../../lib/security.js";
import { db } from "../../prisma/db.js";

export type OtpPurpose = "login" | "register" | "reset_password";

const TTL_MS = 5 * 60_000;
const RESEND_AFTER_MS = 30_000;
const MAX_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

// Seller and buyer codes are separate, so one can never be replayed on the other.
const history = (accountType: TokenAccount, identifier: string, purpose: OtpPurpose) =>
  db.orm.public.OtpCode.where({ accountType, identifier, purpose }).orderBy((o) => o.createdAt.desc());

const hashFor = (accountType: TokenAccount, phone: string, code: string) =>
  hashOtp(accountType === "seller" ? phone : `${accountType}:${phone}`, code);

export async function sendOtp(accountType: TokenAccount, phone: string, purpose: OtpPurpose) {
  const recent = await history(accountType, phone, purpose)
    .where((o) => o.createdAt.gt(new Date(Date.now() - 3_600_000)))
    .limit(MAX_PER_HOUR)
    .all();
  if (recent.length >= MAX_PER_HOUR) {
    throw new ApiError(429, "OTP_LIMIT", "Too many codes requested. Try again in an hour.");
  }
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < RESEND_AFTER_MS) {
    throw new ApiError(429, "OTP_COOLDOWN", "Wait 30 seconds before asking for another code.");
  }
  if (!isDev) {
    // No SMS provider is connected yet; never hand a code back outside development.
    throw new ApiError(503, "OTP_UNAVAILABLE", "SMS login is not available yet. Use email and password.");
  }

  const code = generateOtp();
  await db.orm.public.OtpCode.create({
    accountType,
    identifier: phone,
    channel: "sms",
    purpose,
    codeHash: hashFor(accountType, phone, code),
    expiresAt: new Date(Date.now() + TTL_MS),
  });
  console.log(`[dev] ${accountType} OTP for ${phone} (${purpose}): ${code}`);
  return { devCode: code };
}

/** Verifies the newest code. Call `consume` once the action it guards has succeeded. */
export async function checkOtp(accountType: TokenAccount, phone: string, purpose: OtpPurpose, code: string) {
  const invalid = (message: string) => badRequest(message, { code: message });
  const otp = await history(accountType, phone, purpose).first();
  if (!otp || otp.consumedAt || otp.expiresAt < new Date()) throw invalid("That code has expired. Request a new one.");
  if (otp.attempts >= MAX_ATTEMPTS) throw invalid("Too many wrong attempts. Request a new code.");
  if (!safeEqual(otp.codeHash, hashFor(accountType, phone, code))) {
    await db.orm.public.OtpCode.where({ id: otp.id }).update({ attempts: otp.attempts + 1 });
    throw invalid("That code is incorrect. Try again.");
  }
  return {
    async consume() {
      const used = await db.orm.public.OtpCode.where({ id: otp.id })
        .where((o) => o.consumedAt.isNull())
        .updateAll({ consumedAt: new Date() });
      if (!used.length) throw invalid("That code has already been used.");
    },
  };
}
