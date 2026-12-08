import type {
  AllocationRequest,
  AllocationResult,
  AlternativeSlot,
  Booking,
  ConflictPair,
  DayOfWeek,
  Room,
  RoomRecommendation,
} from "../types";

const DAYS: DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];

/**
 * Checks whether two time intervals [startA, startA + durA) and [startB, startB + durB) overlap.
 */
export function intervalsOverlap(
  startA: number,
  durA: number,
  startB: number,
  durB: number
): boolean {
  const endA = startA + durA;
  const endB = startB + durB;
  return startA < endB && startB < endA;
}

/**
 * Checks if a room already has a booking overlapping the requested window.
 */
export function hasTimeConflict(
  bookings: Booking[],
  roomId: string,
  day: DayOfWeek,
  startHour: number,
  durationHours: number,
  excludeBookingId?: string
): boolean {
  return bookings.some(
    (b) =>
      b.id !== excludeBookingId &&
      b.roomId === roomId &&
      b.day === day &&
      intervalsOverlap(b.startHour, b.durationHours, startHour, durationHours)
  );
}

/**
 * Detects all overlapping booking pairs in the same room and day by bucketing
 * sessions per (roomId, day) and scanning sorted start intervals.
 */
export function findConflicts(bookings: Booking[], rooms: Room[]): ConflictPair[] {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buckets = new Map<string, Booking[]>();

  for (const booking of bookings) {
    const key = `${booking.roomId}::${booking.day}`;
    const list = buckets.get(key);
    if (list) {
      list.push(booking);
    } else {
      buckets.set(key, [booking]);
    }
  }

  const conflicts: ConflictPair[] = [];
  for (const bucket of buckets.values()) {
    if (bucket.length < 2) continue;
    bucket.sort((a, b) => a.startHour - b.startHour);

    for (let i = 0; i < bucket.length; i++) {
      const a = bucket[i];
      const endA = a.startHour + a.durationHours;
      for (let j = i + 1; j < bucket.length; j++) {
        const b = bucket[j];
        if (b.startHour >= endA) break;
        const overlapEnd = Math.min(endA, b.startHour + b.durationHours);
        conflicts.push({
          bookingA: a,
          bookingB: b,
          roomName: roomMap.get(a.roomId)?.name ?? a.roomId,
          overlapHours: Math.max(1, overlapEnd - b.startHour),
        });
      }
    }
  }

  return conflicts;
}

/**
 * Evaluates and scores a candidate room against an allocation request.
 * Combines hard feasibility checks with weighted soft optimization objectives:
 * - Capacity Fit (45 pts): rewards tight utilization near 75-95% while penalizing oversized halls.
 * - Energy Efficiency (30 pts): rewards lower kWh per attendee for the requested duration.
 * - Wing Consolidation (15 pts): rewards placing sessions in buildings/zones already active in that window.
 * - Building Preference (10 pts): optional soft preference bonus.
 */
export function scoreRoomForRequest(
  room: Room,
  request: AllocationRequest,
  bookings: Booking[],
  allRooms: Room[],
  excludeBookingId?: string
): RoomRecommendation {
  const disqualifiers: string[] = [];

  if (request.startHour + request.durationHours > 20) {
    disqualifiers.push("Exceeds campus operating hours (20:00)");
  }
  if (room.capacity < request.expectedAttendees) {
    disqualifiers.push(
      `Capacity ${room.capacity} < ${request.expectedAttendees} attendees`
    );
  }
  if (request.requiresAccessibility && !room.wheelchairAccessible) {
    disqualifiers.push("Not wheelchair accessible");
  }
  const missingEquipment = request.requiredEquipment.filter(
    (eq) => !room.equipment.includes(eq)
  );
  if (missingEquipment.length > 0) {
    disqualifiers.push(`Missing equipment: ${missingEquipment.join(", ")}`);
  }
  if (
    hasTimeConflict(
      bookings,
      room.id,
      request.day,
      request.startHour,
      request.durationHours,
      excludeBookingId
    )
  ) {
    disqualifiers.push(`Schedule conflict on ${request.day} at ${request.startHour}:00`);
  }

  const utilizationPct = Math.min(
    100,
    Math.round((request.expectedAttendees / room.capacity) * 100)
  );
  const estimatedKwh = Number(
    (room.basePowerKw * request.durationHours).toFixed(2)
  );

  if (disqualifiers.length > 0) {
    return {
      room,
      eligible: false,
      disqualifiers,
      totalScore: 0,
      utilizationPct,
      estimatedKwh,
      breakdown: {
        capacityFitScore: 0,
        energyEfficiencyScore: 0,
        wingConsolidationScore: 0,
        buildingPreferenceBonus: 0,
      },
    };
  }

  // 1. Capacity fit: ideal utilization is 75-95% (sweet spot for comfort + efficiency)
  const ratio = request.expectedAttendees / room.capacity;
  const capacityFitScore =
    ratio >= 0.7 && ratio <= 0.96
      ? 45
      : ratio > 0.96
      ? 40
      : Math.max(5, Math.round(ratio * 58));

  // 2. Energy efficiency: lower kW per attendee yields higher score (max 30)
  const kwPerAttendee = room.basePowerKw / Math.max(1, request.expectedAttendees);
  const energyEfficiencyScore = Math.max(
    4,
    Math.min(30, Math.round(32 - kwPerAttendee * 45))
  );

  // 3. Wing consolidation: prefer buildings already active at the same day/time
  const buildingRoomIds = new Set(
    allRooms.filter((r) => r.building === room.building).map((r) => r.id)
  );
  const wingAlreadyActive = bookings.some(
    (b) =>
      b.id !== excludeBookingId &&
      b.day === request.day &&
      buildingRoomIds.has(b.roomId) &&
      intervalsOverlap(
        b.startHour,
        b.durationHours,
        request.startHour,
        request.durationHours
      )
  );
  const wingConsolidationScore = wingAlreadyActive ? 15 : 6;

  // 4. Preferred building soft bonus (max 10)
  const buildingPreferenceBonus =
    !request.preferredBuilding || request.preferredBuilding === "Any"
      ? 8
      : request.preferredBuilding === room.building
      ? 10
      : 0;

  const totalScore = Math.min(
    100,
    capacityFitScore +
      energyEfficiencyScore +
      wingConsolidationScore +
      buildingPreferenceBonus
  );

  return {
    room,
    eligible: true,
    disqualifiers: [],
    totalScore,
    utilizationPct,
    estimatedKwh,
    breakdown: {
      capacityFitScore,
      energyEfficiencyScore,
      wingConsolidationScore,
      buildingPreferenceBonus,
    },
  };
}

/**
 * Ranks all campus rooms for a request and suggests conflict-free alternative slots
 * if no eligible room exists at the requested day/hour.
 */
export function recommendRooms(
  request: AllocationRequest,
  rooms: Room[],
  bookings: Booking[],
  excludeBookingId?: string
): AllocationResult {
  const recommendations = rooms
    .map((room) =>
      scoreRoomForRequest(room, request, bookings, rooms, excludeBookingId)
    )
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.totalScore - a.totalScore;
    });

  const bestMatch = recommendations.find((r) => r.eligible) ?? null;
  const alternativeSlots: AlternativeSlot[] = [];

  if (!bestMatch) {
    // Search nearby hours and days for conflict-free compatible slots
    for (const day of DAYS) {
      for (let hour = 8; hour <= 20 - request.durationHours; hour++) {
        if (day === request.day && hour === request.startHour) continue;
        const altReq: AllocationRequest = { ...request, day, startHour: hour };
        const altScored = rooms
          .map((room) =>
            scoreRoomForRequest(room, altReq, bookings, rooms, excludeBookingId)
          )
          .filter((r) => r.eligible)
          .sort((a, b) => b.totalScore - a.totalScore);

        if (altScored.length > 0) {
          const top = altScored[0];
          alternativeSlots.push({
            room: top.room,
            day,
            startHour: hour,
            totalScore: top.totalScore,
            utilizationPct: top.utilizationPct,
          });
        }
        if (alternativeSlots.length >= 6) break;
      }
      if (alternativeSlots.length >= 6) break;
    }
    alternativeSlots.sort((a, b) => b.totalScore - a.totalScore);
  }

  return {
    recommendations,
    bestMatch,
    alternativeSlots: alternativeSlots.slice(0, 4),
  };
}
