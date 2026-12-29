import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "policyproof_finance_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getSessionSecret(): string {
  const secret = process.env.FINANCE_SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "FINANCE_SESSION_SECRET must be set in environment variables (at least 16 characters)."
    );
  }
  return secret;
}

function getAdminPassword(): string {
  const password = process.env.FINANCE_ADMIN_PASSWORD;
  if (!password) {
    throw new Error(
      "FINANCE_ADMIN_PASSWORD must be set in environment variables."
    );
  }
  return password;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
}

export function verifyFinancePassword(candidate: string): boolean {
  const expected = getAdminPassword();
  return safeEqual(candidate, expected);
}

export function createFinanceSessionToken(): string {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `finance.${expiresAt}`;
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

export function verifyFinanceSessionToken(token: string | undefined): boolean {
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [role, expiresAtRaw, providedSig] = parts;
  if (role !== "finance") return false;

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }

  const payload = `${role}.${expiresAtRaw}`;
  const expectedSig = signPayload(payload);
  return safeEqual(providedSig, expectedSig);
}

export async function isFinanceAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    return verifyFinanceSessionToken(token);
  } catch {
    return false;
  }
}

export async function setFinanceSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = createFinanceSessionToken();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearFinanceSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
