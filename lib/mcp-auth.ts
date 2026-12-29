import crypto from "node:crypto";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { getPublicOrigin } from "mcp-handler";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the Bearer token sent to /api/mcp against server-side MCP_API_KEY.
 * Fails closed (returns undefined -> 401) if MCP_API_KEY is unset or does not match.
 */
export function verifyMcpBearerToken(
  _req: Request,
  bearerToken?: string
): AuthInfo | undefined {
  const expectedKey = process.env.MCP_API_KEY?.trim();
  if (!expectedKey || !bearerToken) {
    return undefined;
  }

  if (!safeEqual(bearerToken.trim(), expectedKey)) {
    return undefined;
  }

  return {
    token: bearerToken.trim(),
    clientId: "policyproof-mcp-client",
    scopes: ["policies:create"],
  };
}

function parseUrlSafely(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function isLocalDevOrigin(parsed: URL): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  );
}

export function getAllowedMcpOrigins(req: Request): Set<string> {
  const allowed = new Set<string>();

  try {
    const publicUrl = parseUrlSafely(getPublicOrigin(req));
    if (publicUrl) {
      allowed.add(publicUrl.origin);
    }
  } catch {
    // Ignore malformed request URL; explicit allowlist still applies
  }

  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredAppUrl) {
    const appUrl = parseUrlSafely(configuredAppUrl);
    if (appUrl) {
      allowed.add(appUrl.origin);
    }
  }

  const extraOrigins = process.env.MCP_ALLOWED_ORIGINS?.trim();
  if (extraOrigins) {
    for (const entry of extraOrigins.split(",")) {
      const parsed = parseUrlSafely(entry.trim());
      if (parsed) {
        allowed.add(parsed.origin);
      }
    }
  }

  return allowed;
}

/**
 * Validates the HTTP Origin header per MCP Streamable HTTP transport security guidance
 * to protect against DNS rebinding and cross-site browser requests.
 *
 * Non-browser clients (Claude connectors, MCP Inspector CLI, curl) omit Origin,
 * which is allowed because Bearer authentication is still strictly required.
 */
export function validateMcpOrigin(
  req: Request
): { ok: true; origin: string | null } | { ok: false; origin: string } {
  const originHeader = req.headers.get("origin");
  if (!originHeader) {
    return { ok: true, origin: null };
  }

  const parsed = parseUrlSafely(originHeader);
  if (!parsed) {
    return { ok: false, origin: originHeader };
  }

  if (isLocalDevOrigin(parsed)) {
    return { ok: true, origin: parsed.origin };
  }

  const allowed = getAllowedMcpOrigins(req);
  if (!allowed.has(parsed.origin)) {
    return { ok: false, origin: originHeader };
  }

  return { ok: true, origin: parsed.origin };
}

export function resolveAppBaseUrl(req?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (req) {
    try {
      return getPublicOrigin(req).replace(/\/+$/, "");
    } catch {
      // Fall through to relative base
    }
  }

  return "";
}
