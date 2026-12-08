import { NextResponse } from "next/server";
import { z } from "zod";
import { signRoleToken } from "@/lib/auth-token";
import { jsonBadRequest, parseJsonBody } from "@/lib/api-utils";

const sessionSchema = z.object({
  role: z.enum([
    "Operations Director",
    "Academic Scheduler",
    "Student / Club Lead",
  ]),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await parseJsonBody(request);
  } catch {
    return jsonBadRequest("Malformed JSON payload");
  }

  const parsed = sessionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonBadRequest("Invalid role requested");
  }

  const token = signRoleToken(parsed.data.role);
  const response = NextResponse.json(
    { role: parsed.data.role, token },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );

  response.cookies.set("campusgrid_session", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 86_400,
  });

  return response;
}
