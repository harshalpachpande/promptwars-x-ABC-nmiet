import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import { recommendRooms } from "@/lib/algorithms/allocator";
import {
  jsonBadRequest,
  jsonForbidden,
  jsonOk,
  jsonUnauthorized,
  jsonValidationError,
  parseJsonBody,
  resolveRequestRole,
} from "@/lib/api-utils";
import { allocatePayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const roleRes = resolveRequestRole(request);
  if (!roleRes.ok) {
    return roleRes.status === 401
      ? jsonUnauthorized(roleRes.error)
      : jsonBadRequest(roleRes.error);
  }

  let body: unknown;
  try {
    body = await parseJsonBody(request);
  } catch (err) {
    if (err instanceof Error && err.message === "PAYLOAD_TOO_LARGE") {
      return jsonBadRequest("Payload exceeds maximum allowed size");
    }
    return jsonBadRequest("Malformed JSON payload");
  }

  const parsed = allocatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  if (
    roleRes.role === "Student / Club Lead" &&
    (parsed.data.request.category === "Exam" ||
      parsed.data.request.priority === "critical")
  ) {
    return jsonForbidden(
      "Student / Club Lead role cannot allocate Exam or Critical-priority sessions."
    );
  }

  const rooms = parsed.data.rooms ?? CAMPUS_ROOMS;
  const bookings = parsed.data.bookings ?? INITIAL_BOOKINGS;
  const result = recommendRooms(parsed.data.request, rooms, bookings);

  return jsonOk(result);
}
