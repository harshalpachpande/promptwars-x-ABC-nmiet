import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import {
  computeCampusAnalytics,
  generateConsolidationPlan,
} from "@/lib/algorithms/optimizer";
import {
  jsonBadRequest,
  jsonOk,
  jsonValidationError,
  parseJsonBody,
} from "@/lib/api-utils";
import { optimizePayloadSchema } from "@/lib/validation";

export async function GET() {
  const proposals = generateConsolidationPlan(CAMPUS_ROOMS, INITIAL_BOOKINGS);
  const analytics = computeCampusAnalytics(
    CAMPUS_ROOMS,
    INITIAL_BOOKINGS,
    0.14,
    proposals
  );
  return jsonOk({ analytics, proposals });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await parseJsonBody(request);
  } catch {
    return jsonBadRequest("Malformed JSON payload");
  }

  const parsed = optimizePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const rooms = parsed.data.rooms ?? CAMPUS_ROOMS;
  const rate = parsed.data.electricityRatePerKwh ?? 0.14;
  const proposals = generateConsolidationPlan(rooms, parsed.data.bookings, rate);
  const analytics = computeCampusAnalytics(
    rooms,
    parsed.data.bookings,
    rate,
    proposals
  );

  return jsonOk({ analytics, proposals });
}
