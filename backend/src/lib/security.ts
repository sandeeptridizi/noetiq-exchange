import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { env } from "../config/env.js";

const key = new TextEncoder().encode(env.JWT_SECRET);

export const randomToken = () => randomBytes(32).toString("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const generateOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const hashOtp = (identifier: string, code: string) =>
  createHmac("sha256", env.JWT_SECRET).update(`${identifier}:${code}`).digest("hex");

export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export type TokenAccount = "seller" | "buyer" | "admin" | "super_admin";
const TOKEN_ACCOUNTS: readonly string[] = ["seller", "buyer", "admin", "super_admin"];

export interface AccessClaims {
  accountType: TokenAccount;
  accountId: string;
  sessionId: string;
}

export function signAccessToken({ accountType, accountId, sessionId }: AccessClaims) {
  return new SignJWT({ sid: sessionId, typ: accountType })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(accountId)
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TOKEN_MINUTES}m`)
    .sign(key);
}

export async function verifyAccessToken(token: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    const typ = payload["typ"];
    if (typeof typ !== "string" || !TOKEN_ACCOUNTS.includes(typ) || !payload.sub || typeof payload["sid"] !== "string") {
      return null;
    }
    return { accountType: typ as TokenAccount, accountId: payload.sub, sessionId: payload["sid"] };
  } catch {
    return null;
  }
}
