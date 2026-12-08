import { createHmac, timingSafeEqual } from "node:crypto";
import type { UserRole } from "./types";

const VALID_ROLES = new Set<UserRole>([
  "Operations Director",
  "Academic Scheduler",
  "Student / Club Lead",
]);

function getSigningSecret(): string {
  return (
    process.env.CAMPUSGRID_AUTH_SECRET ??
    "campusgrid-local-dev-hmac-key-2026"
  );
}

/**
 * Issues a signed HMAC-SHA256 role token with an expiration timestamp.
 */
export function signRoleToken(role: UserRole, ttlSeconds = 86_400): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ role, exp })).toString(
    "base64url"
  );
  const sig = createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 role token using constant-time comparison.
 * Returns null if tampered, malformed, or expired.
 */
export function verifyRoleToken(token: string): UserRole | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { role?: unknown; exp?: unknown };

    if (
      typeof parsed.role !== "string" ||
      !VALID_ROLES.has(parsed.role as UserRole)
    ) {
      return null;
    }
    if (
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed.role as UserRole;
  } catch {
    return null;
  }
}
