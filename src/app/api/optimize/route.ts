import { CAMPUS_ROOMS } from "@/lib/campus-data";
import {
  applyConsolidationProposals,
  computeCampusAnalytics,
  generateConsolidationPlan,
} from "@/lib/algorithms/optimizer";
import {
  jsonBadRequest,
  jsonForbidden,
  jsonOk,
  jsonUnauthorized,
  jsonValidationError,
  parseJsonBody,
  resolveRequestRole,
} from "@/lib/api-utils";
import { optimizePayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const roleRes = resolveRequestRole(request);
  if (!roleRes.ok) {
    return roleRes.status === 401
      ? jsonUnauthorized(roleRes.error)
      : jsonBadRequest(roleRes.error);
  }
  if (roleRes.role === "Student / Club Lead") {
    return jsonForbidden(
      "Campus-wide room consolidation requires Operations Director or Academic Scheduler role."
    );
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

  const remainingProposals = generateConsolidationPlan(
    rooms,
    updatedBookings,
    rate
  );
  const analytics = computeCampusAnalytics(
    rooms,
    updatedBookings,
    rate,
    remainingProposals
  );

  return jsonOk({
    updatedBookings,
    appliedCount,
    appliedProposals,
    analytics,
    remainingProposals,
  });
}
