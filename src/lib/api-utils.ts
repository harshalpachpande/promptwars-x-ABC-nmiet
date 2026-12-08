import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { verifyRoleToken } from "./auth-token";
import type { UserRole } from "./types";

const VALID_ROLES = new Set<UserRole>([
  "Operations Director",
  "Academic Scheduler",
  "Student / Club Lead",
]);

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function jsonValidationError(error: ZodError) {
  return NextResponse.json(
    {
      error: "Validation failed",
      details: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
    { status: 400 }
  );
}

export function jsonBadRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function jsonUnauthorized(message: string) {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function jsonForbidden(message: string) {
  return NextResponse.json({ error: message }, { status: 403 });
}

function extractCookieToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === "campusgrid_session") {
      return rest.join("=") || null;
    }
  }
  return null;
}

export type RoleResolution =
  | { ok: true; role: UserRole }
  | { ok: false; status: 400 | 401; error: string };

/**
 * Resolves the caller's campus role.
 * If an HMAC-signed token is present (x-campusgrid-token or campusgrid_session cookie),
 * it is verified with constant-time signature checks; tampered/expired tokens return 401.
 */
export function resolveRequestRole(request: Request): RoleResolution {
  const tokenHeader =
    request.headers.get("x-campusgrid-token") ?? extractCookieToken(request);

  if (tokenHeader) {
    const verified = verifyRoleToken(tokenHeader);
    if (!verified) {
      return {
        ok: false,
        status: 401,
        error: "Invalid or expired role session token",
      };
    }
    return { ok: true, role: verified };
  }

  const roleHeader = request.headers.get("x-campusgrid-role");
  if (!roleHeader) {
    return { ok: true, role: "Operations Director" };
  }
  if (VALID_ROLES.has(roleHeader as UserRole)) {
    return { ok: true, role: roleHeader as UserRole };
  }
  return { ok: false, status: 400, error: "Invalid x-campusgrid-role header" };
}

export async function parseJsonBody(
  request: Request,
  maxBytes = 256_000
): Promise<unknown> {
  const raw = await request.text();
  if (raw.length > maxBytes) {
    throw new Error("PAYLOAD_TOO_LARGE");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("INVALID_JSON");
  }
}
