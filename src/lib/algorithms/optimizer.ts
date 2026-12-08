import type {
  Booking,
  BuildingId,
  BuildingMetric,
  CampusAnalytics,
  ConsolidationProposal,
  HourlyLoadPoint,
  Room,
  SimulationParams,
  SimulationResult,
} from "../types";
import { findConflicts, scoreRoomForRequest } from "./allocator";

const CO2_KG_PER_KWH = 0.42;
const WEEKS_PER_MONTH = 4.33;
const BUILDINGS: BuildingId[] = [
  "Turing Block",
  "Newton Science Wing",
  "Main Academic Complex",
  "Student Innovation Hub",
];

/**
 * Computes campus-wide space utilization, energy waste, carbon footprint,
 * building breakdown, and hourly load profiles.
 */
export function computeCampusAnalytics(
  rooms: Room[],
  bookings: Booking[],
  electricityRatePerKwh = 0.14,
  precomputedProposals?: ConsolidationProposal[]
): CampusAnalytics {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const conflicts = findConflicts(bookings, rooms);

  let totalUtilizationSum = 0;
  let validBookingsCount = 0;
  let weeklyEnergyKwh = 0;
  let weeklyWastedKwh = 0;
  let underutilizedBookingCount = 0;

  const buildingAgg = new Map<
    BuildingId,
    { roomCount: number; bookedHours: number; utilSum: number; count: number; kwh: number; wasted: number }
  >();
  for (const b of BUILDINGS) {
    buildingAgg.set(b, {
      roomCount: rooms.filter((r) => r.building === b).length,
      bookedHours: 0,
      utilSum: 0,
      count: 0,
      kwh: 0,
      wasted: 0,
    });
  }

  for (const booking of bookings) {
    const room = roomMap.get(booking.roomId);
    if (!room) continue;
    const utilPct = Math.min(
      100,
      Math.round((booking.expectedAttendees / room.capacity) * 100)
    );
    const kwh = room.basePowerKw * booking.durationHours;

    // Energy waste occurs when oversized rooms (<40% occupancy) consume excess HVAC/power
    const isUnderutilized = utilPct < 40;
    const wastedKwh = isUnderutilized
      ? kwh * Math.max(0.2, 1 - booking.expectedAttendees / (room.capacity * 0.65))
      : 0;

    if (isUnderutilized) underutilizedBookingCount++;

    totalUtilizationSum += utilPct;
    validBookingsCount++;
    weeklyEnergyKwh += kwh;
    weeklyWastedKwh += wastedKwh;

    const bStats = buildingAgg.get(room.building);
    if (bStats) {
      bStats.bookedHours += booking.durationHours;
      bStats.utilSum += utilPct;
      bStats.count++;
      bStats.kwh += kwh;
      bStats.wasted += wastedKwh;
    }
  }

  const buildingMetrics: BuildingMetric[] = BUILDINGS.map((b) => {
    const s = buildingAgg.get(b)!;
    return {
      building: b,
      roomCount: s.roomCount,
      bookedHours: s.bookedHours,
      utilizationPct: s.count > 0 ? Math.round(s.utilSum / s.count) : 0,
      weeklyKwh: Number(s.kwh.toFixed(1)),
      wastedKwh: Number(s.wasted.toFixed(1)),
    };
  });

  const hourlyLoad: HourlyLoadPoint[] = [];
  for (let hour = 8; hour <= 19; hour++) {
    const active = bookings.filter(
      (b) => hour >= b.startHour && hour < b.startHour + b.durationHours
    );
    let attendees = 0;
    let seats = 0;
    let power = 0;
    for (const b of active) {
      const r = roomMap.get(b.roomId);
      if (r) {
        attendees += b.expectedAttendees;
        seats += r.capacity;
        power += r.basePowerKw;
      }
    }
    hourlyLoad.push({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      activeBookings: active.length,
      totalAttendees: attendees,
      totalSeatsAllocated: seats,
      powerDrawKw: Number(power.toFixed(1)),
    });
  }

  const proposals =
    precomputedProposals ??
    generateConsolidationPlan(rooms, bookings, electricityRatePerKwh);
  const monthlySavingsPotentialUsd = Number(
    proposals.reduce((acc, p) => acc + p.costSavedPerMonthUsd, 0).toFixed(2)
  );

  return {
    totalRooms: rooms.length,
    totalBookings: bookings.length,
    conflictCount: conflicts.length,
    conflicts,
    averageUtilizationPct:
      validBookingsCount > 0
        ? Math.round(totalUtilizationSum / validBookingsCount)
        : 0,
    weeklyEnergyKwh: Number(weeklyEnergyKwh.toFixed(1)),
    weeklyWastedKwh: Number(weeklyWastedKwh.toFixed(1)),
    weeklyCostUsd: Number((weeklyEnergyKwh * electricityRatePerKwh).toFixed(2)),
    monthlySavingsPotentialUsd,
    weeklyCo2Kg: Number((weeklyEnergyKwh * CO2_KG_PER_KWH).toFixed(1)),
    underutilizedBookingCount,
    buildingMetrics,
    hourlyLoad,
  };
}

/**
 * Identifies underutilized or power-inefficient sessions and proposes conflict-free
 * room consolidations that preserve equipment and accessibility constraints.
 */
export function generateConsolidationPlan(
  rooms: Room[],
  bookings: Booking[],
  electricityRatePerKwh = 0.14
): ConsolidationProposal[] {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const proposals: ConsolidationProposal[] = [];

  // Track simulated bookings iteratively so two proposals do not double-book the same target slot
  const workingBookings = bookings.map((b) => ({ ...b }));

  for (const booking of workingBookings) {
    const currentRoom = roomMap.get(booking.roomId);
    if (!currentRoom) continue;

    const currentUtil = Math.round(
      (booking.expectedAttendees / currentRoom.capacity) * 100
    );

    // Candidate for consolidation if utilization < 45% or large hall wasting power
    if (currentUtil >= 45 && currentRoom.basePowerKw < 8) continue;

    const candidates = rooms
      .filter((r) => r.id !== currentRoom.id)
      .map((room) =>
        scoreRoomForRequest(
          room,
          {
            title: booking.title,
            organizer: booking.organizer,
            department: booking.department,
            category: booking.category,
            day: booking.day,
            startHour: booking.startHour,
            durationHours: booking.durationHours,
            expectedAttendees: booking.expectedAttendees,
            requiredEquipment: booking.requiredEquipment,
            requiresAccessibility: booking.requiresAccessibility,
            preferredBuilding: currentRoom.building,
            priority: booking.priority,
          },
          workingBookings,
          rooms,
          booking.id
        )
      )
      .filter(
        (rec) =>
          rec.eligible &&
          rec.room.basePowerKw < currentRoom.basePowerKw - 0.5 &&
          rec.utilizationPct > currentUtil + 10
      )
      .sort((a, b) => {
        const powerDeltaA = currentRoom.basePowerKw - a.room.basePowerKw;
        const powerDeltaB = currentRoom.basePowerKw - b.room.basePowerKw;
        return b.totalScore + powerDeltaB * 3 - (a.totalScore + powerDeltaA * 3);
      });

    if (candidates.length === 0) continue;

    const best = candidates[0];
    const kwhSaved = Number(
      ((currentRoom.basePowerKw - best.room.basePowerKw) * booking.durationHours).toFixed(2)
    );
    if (kwhSaved <= 0) continue;

    const costSavedMonth = Number(
      (kwhSaved * electricityRatePerKwh * WEEKS_PER_MONTH).toFixed(2)
    );
    const co2Saved = Number((kwhSaved * CO2_KG_PER_KWH).toFixed(2));

    proposals.push({
      id: `OPT-${booking.id}`,
      bookingId: booking.id,
      bookingTitle: booking.title,
      day: booking.day,
      startHour: booking.startHour,
      durationHours: booking.durationHours,
      expectedAttendees: booking.expectedAttendees,
      fromRoom: currentRoom,
      toRoom: best.room,
      currentUtilizationPct: currentUtil,
      targetUtilizationPct: best.utilizationPct,
      kwhSavedPerWeek: kwhSaved,
      costSavedPerMonthUsd: costSavedMonth,
      co2SavedKgPerWeek: co2Saved,
      rationale: `Consolidate ${booking.expectedAttendees} attendees from ${currentRoom.name} (${currentRoom.capacity} seats, ${currentRoom.basePowerKw} kW) into ${best.room.name} (${best.room.capacity} seats, ${best.room.basePowerKw} kW), boosting seat efficiency from ${currentUtil}% to ${best.utilizationPct}%.`,
    });

    // Reserve target room in working copy to avoid colliding proposals
    booking.roomId = best.room.id;
  }

  return proposals.sort((a, b) => b.kwhSavedPerWeek - a.kwhSavedPerWeek);
}

/**
 * Applies selected consolidation proposals to a schedule cleanly and updates status.
 */
export function applyConsolidationProposals(
  rooms: Room[],
  bookings: Booking[],
  proposalIds?: string[],
  electricityRatePerKwh = 0.14
): {
  updatedBookings: Booking[];
  appliedCount: number;
  appliedProposals: ConsolidationProposal[];
} {
  const proposals = generateConsolidationPlan(rooms, bookings, electricityRatePerKwh);
  const selectedIds = proposalIds ? new Set(proposalIds) : null;
  const toApply = selectedIds
    ? proposals.filter((p) => selectedIds.has(p.id))
    : proposals;

  const proposalByBooking = new Map(toApply.map((p) => [p.bookingId, p]));

  const updatedBookings = bookings.map((b) => {
    const match = proposalByBooking.get(b.id);
    if (!match) return b;
    return {
      ...b,
      roomId: match.toRoom.id,
      status: "optimized" as const,
    };
  });

  return {
    updatedBookings,
    appliedCount: toApply.length,
    appliedProposals: toApply,
  };
}

/**
 * Runs a "What-If" Campus Load & Sustainability Simulation across demand surges,
 * electricity tariffs, consolidation policies, and HVAC eco-setbacks.
 */
export function runCampusSimulation(
  rooms: Room[],
  bookings: Booking[],
  params: SimulationParams
): SimulationResult {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const baseAnalytics = computeCampusAnalytics(rooms, bookings, params.energyTariffPerKwh);
  const basePeakKw = Math.max(
    0,
    ...baseAnalytics.hourlyLoad.map((h) => h.powerDrawKw)
  );

  let baseOvercap = 0;
  for (const b of bookings) {
    const r = roomMap.get(b.roomId);
    if (r && b.expectedAttendees > r.capacity) baseOvercap++;
  }

  // Apply consolidation if enabled in scenario
  const effectiveBookings = params.consolidationEnabled
    ? applyConsolidationProposals(rooms, bookings, undefined, params.energyTariffPerKwh)
        .updatedBookings
    : bookings;

  const surgeFactor = 1 + params.demandSurgePct / 100;
  const hvacReductionFactor = 1 - params.hvacEcoModePct / 100;

  let simKwh = 0;
  let simUtilSum = 0;
  let simCount = 0;
  let simOvercap = 0;
  const bottlenecks: string[] = [];

  for (const b of effectiveBookings) {
    const r = roomMap.get(b.roomId);
    if (!r) continue;
    const projectedAttendees = Math.max(1, Math.round(b.expectedAttendees * surgeFactor));
    const maxAllowedSeats = Math.floor((r.capacity * params.maxTargetUtilizationPct) / 100);

    if (projectedAttendees > maxAllowedSeats) {
      simOvercap++;
      if (bottlenecks.length < 4) {
        bottlenecks.push(
          `${b.title} (${b.day} ${b.startHour}:00) projects ${projectedAttendees} attendees exceeding ${params.maxTargetUtilizationPct}% cap (${maxAllowedSeats} seats) in ${r.name}.`
        );
      }
    }

    const util = Math.min(100, Math.round((projectedAttendees / r.capacity) * 100));
    simUtilSum += util;
    simCount++;

    // Surge slightly increases plug/lighting load (+15% weight), while HVAC eco-mode reduces total kW
    const dynamicLoadFactor = 1 + Math.max(0, params.demandSurgePct / 100) * 0.12;
    simKwh += r.basePowerKw * b.durationHours * hvacReductionFactor * dynamicLoadFactor;
  }

  const simAnalytics = computeCampusAnalytics(
    rooms,
    effectiveBookings,
    params.energyTariffPerKwh
  );
  const simPeakKw = Number(
    (
      Math.max(0, ...simAnalytics.hourlyLoad.map((h) => h.powerDrawKw)) *
      hvacReductionFactor
    ).toFixed(1)
  );

  const baseMonthlyCost = Number(
    (baseAnalytics.weeklyEnergyKwh * params.energyTariffPerKwh * WEEKS_PER_MONTH).toFixed(2)
  );
  const simMonthlyCost = Number(
    (simKwh * params.energyTariffPerKwh * WEEKS_PER_MONTH).toFixed(2)
  );
  const monthlySavings = Number((baseMonthlyCost - simMonthlyCost).toFixed(2));
  const simAvgUtil = simCount > 0 ? Math.round(simUtilSum / simCount) : 0;

  const recommendations: string[] = [];
  if (params.consolidationEnabled) {
    recommendations.push(
      "Smart room consolidation shifts small cohorts out of high-wattage auditoriums, cutting baseline HVAC waste."
    );
  } else {
    recommendations.push(
      "Enable Room Consolidation to unlock immediate HVAC and space-efficiency gains."
    );
  }
  if (simOvercap > 0) {
    recommendations.push(
      `${simOvercap} session(s) exceed your ${params.maxTargetUtilizationPct}% target occupancy threshold under a ${params.demandSurgePct > 0 ? "+" : ""}${params.demandSurgePct}% demand shift—consider splitting into dual sections or upgrading rooms.`
    );
  } else {
    recommendations.push(
      "All scheduled sessions remain comfortably within your target occupancy safety threshold."
    );
  }
  if (params.hvacEcoModePct >= 15) {
    recommendations.push(
      `Zone-based HVAC eco-setback (${params.hvacEcoModePct}%) trims peak grid draw to ${simPeakKw} kW.`
    );
  }

  return {
    baseline: {
      weeklyKwh: baseAnalytics.weeklyEnergyKwh,
      monthlyCostUsd: baseMonthlyCost,
      avgUtilizationPct: baseAnalytics.averageUtilizationPct,
      peakPowerKw: basePeakKw,
      overcapacityAlerts: baseOvercap,
    },
    simulated: {
      weeklyKwh: Number(simKwh.toFixed(1)),
      monthlyCostUsd: simMonthlyCost,
      avgUtilizationPct: simAvgUtil,
      peakPowerKw: simPeakKw,
      overcapacityAlerts: simOvercap,
    },
    deltas: {
      monthlyCostSavingsUsd: monthlySavings,
      annualCostSavingsUsd: Number((monthlySavings * 12).toFixed(2)),
      weeklyCo2SavedKg: Number(
        ((baseAnalytics.weeklyEnergyKwh - simKwh) * CO2_KG_PER_KWH).toFixed(1)
      ),
      utilizationGainPct: simAvgUtil - baseAnalytics.averageUtilizationPct,
    },
    bottlenecks,
    recommendations,
  };
}
