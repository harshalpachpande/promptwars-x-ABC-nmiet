import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import { recommendRooms } from "@/lib/algorithms/allocator";
import {
  jsonBadRequest,
  jsonOk,
  jsonValidationError,
  parseJsonBody,
} from "@/lib/api-utils";
import { allocatePayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await parseJsonBody(request);
  } catch {
    return jsonBadRequest("Malformed JSON payload");
  }

  const parsed = allocatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const rooms = parsed.data.rooms ?? CAMPUS_ROOMS;
  const bookings = parsed.data.bookings ?? INITIAL_BOOKINGS;
  const result = recommendRooms(parsed.data.request, rooms, bookings);

  return jsonOk(result);
}
