import { NextResponse } from "next/server";
import type { ZodError } from "zod";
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

export function jsonForbidden(message: string) {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function resolveRequestRole(request: Request): UserRole | null {
  const header = request.headers.get("x-campusgrid-role");
  if (!header) return "Operations Director";
  if (VALID_ROLES.has(header as UserRole)) {
    return header as UserRole;
  }
  return null;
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
