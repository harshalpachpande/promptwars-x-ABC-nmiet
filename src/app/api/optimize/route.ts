import { CAMPUS_ROOMS } from "@/lib/campus-data";
import {
  applyConsolidationProposals,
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
  const { updatedBookings, appliedCount, appliedProposals } =
    applyConsolidationProposals(
      rooms,
      parsed.data.bookings,
      parsed.data.proposalIds,
      rate
    );

  const analytics = computeCampusAnalytics(rooms, updatedBookings, rate);
  const remainingProposals = generateConsolidationPlan(
    rooms,
    updatedBookings,
    rate
  );

  return jsonOk({
    updatedBookings,
    appliedCount,
    appliedProposals,
    analytics,
    remainingProposals,
  });
}
