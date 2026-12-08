import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import { triageMaintenanceTicket } from "@/lib/algorithms/triage";
import {
  jsonBadRequest,
  jsonOk,
  jsonValidationError,
  parseJsonBody,
} from "@/lib/api-utils";
import { triagePayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await parseJsonBody(request);
  } catch {
    return jsonBadRequest("Malformed JSON payload");
  }

  const parsed = triagePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const rooms = parsed.data.rooms ?? CAMPUS_ROOMS;
  const bookings = parsed.data.bookings ?? INITIAL_BOOKINGS;

  const roomExists = rooms.some((r) => r.id === parsed.data.ticket.roomId);
  if (!roomExists) {
    return jsonBadRequest(`Unknown roomId: ${parsed.data.ticket.roomId}`);
  }

  const triaged = triageMaintenanceTicket(parsed.data.ticket, rooms, bookings);
  return jsonOk({ ticket: triaged }, 201);
}
