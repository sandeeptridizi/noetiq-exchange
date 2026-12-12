import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { ApiError, conflict, forbidden } from "../../lib/errors.js";
import { notifyBuyer } from "../../lib/notify.js";
import { email, parse, phone } from "../../lib/validate.js";
import { db } from "../../prisma/db.js";
import { checkOtp, sendOtp } from "../auth/otp.js";
import { buyerSessions } from "../auth/sessions.js";
import { categorySlugs, cityByName } from "../meta/service.js";

/** Mounted at /api/auth/buyer. Mirrors the seller flow, minus password reset (buyers recover with an OTP login). */
export const buyerAuthRouter = Router();

const limiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many attempts. Wait a few minutes." } },
  });
const attempts = limiter(40);

const code = z.string().regex(/^\d{6}$/, "Enter the 6-digit code.");

function assertActive(buyer: { status: string; deletedAt: Date | null }) {
  if (buyer.deletedAt || buyer.status !== "active") throw forbidden("This account is not active. Contact support.");
}

buyerAuthRouter.post("/otp/request", attempts, async (req, res) => {
  const body = parse(z.object({ phone, purpose: z.enum(["login", "register"]) }), req.body);
  res.json(await sendOtp("buyer", body.phone, body.purpose));
});

// Whether a number is registered is only revealed to someone who received its code.
buyerAuthRouter.post("/otp/verify", attempts, async (req, res) => {
  const body = parse(z.object({ phone, code }), req.body);
  const otp = await checkOtp("buyer", body.phone, "login", body.code);
  const buyer = await db.orm.public.Buyer.where({ phone: body.phone }).first();
  await otp.consume();
  if (!buyer) throw new ApiError(404, "NO_ACCOUNT", "No buyer account uses this number. Create an account first.");
  assertActive(buyer);
  if (!buyer.phoneVerifiedAt) {
    await db.orm.public.Buyer.where({ id: buyer.id }).update({ phoneVerifiedAt: new Date() });
  }
  await buyerSessions.start(req, res, buyer.id);
});

const registerSchema = z.object({
  phone,
  code,
  email,
  name: z.string().trim().min(2, "Enter your full name.").max(100),
  buyerType: z.enum(["individual", "investor", "corporate"]).default("individual"),
  city: z.string().min(1, "Choose a city.").max(60),
  interests: z.array(z.string().max(40)).max(20).default([]),
});

buyerAuthRouter.post("/register", attempts, async (req, res) => {
  const body = parse(registerSchema, req.body);
  const otp = await checkOtp("buyer", body.phone, "register", body.code);

  if (await db.orm.public.Buyer.where({ phone: body.phone }).first()) {
    throw conflict("This mobile number already has an account. Log in instead.", { phone: "Already registered." });
  }
  if (await db.orm.public.Buyer.where({ email: body.email }).first()) {
    throw conflict("That email is already registered.", { email: "That email is already registered." });
  }
  const city = await cityByName(body.city);
  const interests = await categorySlugs(body.interests);
  await otp.consume();

  const buyer = await db.orm.public.Buyer.create({
    name: body.name,
    phone: body.phone,
    email: body.email,
    buyerType: body.buyerType,
    phoneVerifiedAt: new Date(),
    preferences: { city: city.name, interests },
  });
  await notifyBuyer(buyer.id, {
    kind: "system",
    title: "Welcome to NOETIQ Exchange",
    body: "Complete your profile to get better property recommendations.",
    href: "/dashboard/profile",
  });
  await buyerSessions.start(req, res, buyer.id, 201);
});

// Compared against when no account exists, so both outcomes take the same time.
const DUMMY_HASH = bcrypt.hashSync("no-such-account", 12);

buyerAuthRouter.post("/login", attempts, async (req, res) => {
  const body = parse(z.object({ email, password: z.string().min(1, "Enter your password.").max(72) }), req.body);
  const buyer = await db.orm.public.Buyer.where({ email: body.email }).first();
  const matches = await bcrypt.compare(body.password, buyer?.passwordHash ?? DUMMY_HASH);
  if (!buyer?.passwordHash || !matches) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }
  assertActive(buyer);
  await buyerSessions.start(req, res, buyer.id);
});

buyerAuthRouter.post("/refresh", limiter(300), buyerSessions.refresh);
buyerAuthRouter.post("/logout", buyerSessions.end);
