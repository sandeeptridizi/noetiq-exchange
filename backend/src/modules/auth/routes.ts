import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { ApiError, conflict, forbidden } from "../../lib/errors.js";
import { shortCode, slugify } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { email, parse, password, phone } from "../../lib/validate.js";
import { db } from "../../prisma/db.js";
import { cityByName } from "../meta/service.js";
import { checkOtp, sendOtp } from "./otp.js";
import { sellerSessions } from "./sessions.js";

export const authRouter = Router();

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

function assertActive(seller: { status: string; deletedAt: Date | null }) {
  if (seller.deletedAt || seller.status !== "active") throw forbidden("This account is not active. Contact support.");
}

authRouter.post("/otp/request", attempts, async (req, res) => {
  const body = parse(z.object({ phone, purpose: z.enum(["login", "register", "reset_password"]) }), req.body);
  res.json(await sendOtp("seller", body.phone, body.purpose));
});

// Whether a number is registered is only revealed to someone who received its code.
const noAccount = () => new ApiError(404, "NO_ACCOUNT", "No seller account uses this number. Register first.");

authRouter.post("/otp/verify", attempts, async (req, res) => {
  const body = parse(z.object({ phone, code }), req.body);
  const otp = await checkOtp("seller", body.phone, "login", body.code);
  const seller = await db.orm.public.Seller.where({ phone: body.phone }).first();
  await otp.consume();
  if (!seller) throw noAccount();
  assertActive(seller);
  if (!seller.phoneVerifiedAt) {
    await db.orm.public.Seller.where({ id: seller.id }).update({ phoneVerifiedAt: new Date() });
  }
  await sellerSessions.start(req, res, seller.id);
});

const registerSchema = z
  .object({
    phone,
    code,
    email,
    name: z.string().trim().min(2, "Enter your full name.").max(100),
    sellerType: z.enum(["owner", "developer", "broker"]),
    company: z.string().trim().max(150).optional(),
    city: z.string().min(1, "Choose a city."),
    reraId: z.string().trim().max(50).optional(),
    password: password.optional(),
  })
  .refine((v) => v.sellerType === "owner" || v.company, { path: ["company"], message: "Enter your company name." });

authRouter.post("/register", attempts, async (req, res) => {
  const body = parse(registerSchema, req.body);
  const otp = await checkOtp("seller", body.phone, "register", body.code);

  if (await db.orm.public.Seller.where({ phone: body.phone }).first()) {
    throw conflict("This mobile number already has an account. Log in instead.", { phone: "Already registered." });
  }
  if (await db.orm.public.Seller.where({ email: body.email }).first()) {
    throw conflict("That email is already registered.", { email: "That email is already registered." });
  }
  const city = await cityByName(body.city);
  await otp.consume();

  const seller = await db.orm.public.Seller.create({
    name: body.name,
    phone: body.phone,
    email: body.email,
    sellerType: body.sellerType,
    companyName: body.company || null,
    reraNumber: body.reraId || null,
    cityId: city.id,
    slug: `${slugify(body.company || body.name)}-${shortCode("s", 5).slice(2).toLowerCase()}`,
    passwordHash: body.password ? await bcrypt.hash(body.password, 12) : null,
    phoneVerifiedAt: new Date(),
    preferences: { operatingCities: [city.name], specialisations: [] },
  });
  await notifySeller(seller.id, {
    kind: "system",
    title: "Welcome to NOETIQ Exchange",
    body: "Complete your profile and upload KYC documents to get the Verified Seller badge.",
    href: "/profile?tab=verification",
  });
  await sellerSessions.start(req, res, seller.id, 201);
});

// Compared against when no account exists, so both outcomes take the same time.
const DUMMY_HASH = bcrypt.hashSync("no-such-account", 12);

authRouter.post("/login", attempts, async (req, res) => {
  const body = parse(z.object({ email, password: z.string().min(1, "Enter your password.").max(72) }), req.body);
  const seller = await db.orm.public.Seller.where({ email: body.email }).first();
  const matches = await bcrypt.compare(body.password, seller?.passwordHash ?? DUMMY_HASH);
  if (!seller?.passwordHash || !matches) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }
  assertActive(seller);
  await sellerSessions.start(req, res, seller.id);
});

authRouter.post("/password/reset", attempts, async (req, res) => {
  const body = parse(z.object({ phone, code, password }), req.body);
  const otp = await checkOtp("seller", body.phone, "reset_password", body.code);
  const seller = await db.orm.public.Seller.where({ phone: body.phone }).first();
  await otp.consume();
  if (!seller) throw noAccount();
  assertActive(seller);
  await db.orm.public.Seller.where({ id: seller.id }).update({ passwordHash: await bcrypt.hash(body.password, 12) });
  await db.orm.public.Session.where({ accountType: "seller", accountId: seller.id })
    .where((s) => s.revokedAt.isNull())
    .updateAll({ revokedAt: new Date() });
  await sellerSessions.start(req, res, seller.id);
});

authRouter.post("/refresh", limiter(300), sellerSessions.refresh);
authRouter.post("/logout", sellerSessions.end);
