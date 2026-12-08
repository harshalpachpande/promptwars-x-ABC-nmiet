import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import { runCampusSimulation } from "@/lib/algorithms/optimizer";
import {
  jsonBadRequest,
  jsonOk,
  jsonValidationError,
  parseJsonBody,
} from "@/lib/api-utils";
import { simulatePayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await parseJsonBody(request);
  } catch {
    return jsonBadRequest("Malformed JSON payload");
  }

  const parsed = simulatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const rooms = parsed.data.rooms ?? CAMPUS_ROOMS;
  const bookings = parsed.data.bookings ?? INITIAL_BOOKINGS;
  const result = runCampusSimulation(rooms, bookings, parsed.data.params);

  return jsonOk(result);
}
