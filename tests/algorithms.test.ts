import { describe, expect, it } from "vitest";
import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import {
  findConflicts,
  hasTimeConflict,
  recommendRooms,
} from "@/lib/algorithms/allocator";
import {
  applyConsolidationProposals,
  computeCampusAnalytics,
  generateConsolidationPlan,
  runCampusSimulation,
} from "@/lib/algorithms/optimizer";
import { triageMaintenanceTicket } from "@/lib/algorithms/triage";
import { buildBookingsCsv, sanitizeCsvCell } from "@/lib/export-utils";

describe("CampusGrid Allocation Solver", () => {
  it("detects overlapping time intervals in the seeded conflict", () => {
    const conflicts = findConflicts(INITIAL_BOOKINGS, CAMPUS_ROOMS);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].bookingA.roomId).toBe("TB-201");
    expect(conflicts[0].overlapHours).toBe(1);
  });

  it("prevents double-booking in an occupied slot", () => {
    expect(hasTimeConflict(INITIAL_BOOKINGS, "TB-201", "Mon", 11, 2)).toBe(true);
    expect(hasTimeConflict(INITIAL_BOOKINGS, "TB-201", "Mon", 14, 2)).toBe(false);
  });

  it("ranks smaller, energy-efficient equipment-matched rooms above oversized auditoriums", () => {
    const result = recommendRooms(
      {
        title: "ML Reading Group",
        organizer: "Prof. Rao",
        department: "CS",
        category: "Academic Class",
        day: "Thu",
        startHour: 11,
        durationHours: 2,
        expectedAttendees: 26,
        requiredEquipment: ["4K Projector", "High-Speed Fiber"],
        requiresAccessibility: true,
        preferredBuilding: "Any",
        priority: "normal",
      },
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS
    );

    expect(result.bestMatch).not.toBeNull();
    // Should prefer Turing Seminar 101 (32 seats) or Seminar Room B-204 (40 seats) over Main Auditorium (240 seats)
    expect(result.bestMatch!.room.capacity).toBeLessThanOrEqual(45);
    expect(result.bestMatch!.utilizationPct).toBeGreaterThanOrEqual(55);
  });

  it("returns alternative conflict-free slots when all compatible rooms are busy", () => {
    // Book both GPU labs on Wed at 14:00
    const saturated = [
      ...INITIAL_BOOKINGS,
      {
        id: "BK-SAT-1",
        title: "GPU Block A",
        organizer: "Lab",
        department: "CS",
        category: "Lab Session" as const,
        roomId: "TB-201",
        day: "Wed" as const,
        startHour: 14,
        durationHours: 2,
        expectedAttendees: 30,
        requiredEquipment: ["GPU Workstations" as const],
        requiresAccessibility: true,
        priority: "high" as const,
        status: "confirmed" as const,
      },
      {
        id: "BK-SAT-2",
        title: "GPU Block B",
        organizer: "Lab",
        department: "CS",
        category: "Lab Session" as const,
        roomId: "TB-204",
        day: "Wed" as const,
        startHour: 14,
        durationHours: 2,
        expectedAttendees: 30,
        requiredEquipment: ["GPU Workstations" as const],
        requiresAccessibility: true,
        priority: "high" as const,
        status: "confirmed" as const,
      },
    ];

    const result = recommendRooms(
      {
        title: "CUDA Lab",
        organizer: "Dr. K",
        department: "CS",
        category: "Lab Session",
        day: "Wed",
        startHour: 14,
        durationHours: 2,
        expectedAttendees: 30,
        requiredEquipment: ["GPU Workstations"],
        requiresAccessibility: true,
        preferredBuilding: "Any",
        priority: "high",
      },
      CAMPUS_ROOMS,
      saturated
    );

    expect(result.bestMatch).toBeNull();
    expect(result.alternativeSlots.length).toBeGreaterThan(0);
  });
});

describe("CampusGrid Consolidation Optimizer & Simulator", () => {
  it("identifies wasteful auditorium/hall allocations and reduces weekly kWh when applied", () => {
    const before = computeCampusAnalytics(CAMPUS_ROOMS, INITIAL_BOOKINGS);
    const proposals = generateConsolidationPlan(CAMPUS_ROOMS, INITIAL_BOOKINGS);
    expect(proposals.length).toBeGreaterThan(0);

    const { updatedBookings, appliedCount } = applyConsolidationProposals(
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS
    );
    expect(appliedCount).toBe(proposals.length);

    const after = computeCampusAnalytics(CAMPUS_ROOMS, updatedBookings);
    expect(after.weeklyEnergyKwh).toBeLessThan(before.weeklyEnergyKwh);
    expect(after.averageUtilizationPct).toBeGreaterThan(
      before.averageUtilizationPct
    );
  });

  it("simulates savings and flags overcapacity alerts during a heavy demand surge", () => {
    const sim = runCampusSimulation(CAMPUS_ROOMS, INITIAL_BOOKINGS, {
      demandSurgePct: 45,
      energyTariffPerKwh: 0.2,
      consolidationEnabled: true,
      maxTargetUtilizationPct: 85,
      hvacEcoModePct: 20,
    });

    expect(sim.simulated.overcapacityAlerts).toBeGreaterThan(0);
    expect(sim.bottlenecks.length).toBeGreaterThan(0);
    expect(sim.deltas.monthlyCostSavingsUsd).toBeGreaterThan(0);
  });
});

describe("CampusGrid Maintenance Triage Engine", () => {
  it("routes electrical hazards in exam/lab rooms to Critical 2h SLA", () => {
    const ticket = triageMaintenanceTicket(
      {
        title: "Electrical spark near lab breaker",
        description: "Smoke and burning smell from main power panel",
        roomId: "MA-100",
        reporterName: "Exam Staff",
        reporterRole: "Staff",
        affectedStudents: 180,
      },
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS,
      "TK-TEST-1"
    );

    expect(ticket.category).toBe("Electrical & HVAC");
    expect(ticket.urgencyLevel).toBe("Critical");
    expect(ticket.slaHours).toBe(2);
    expect(ticket.priorityScore).toBeGreaterThanOrEqual(85);
    expect(ticket.triageReasons.length).toBeGreaterThanOrEqual(3);
  });

  it("assigns lower urgency and 72h SLA to minor non-critical fixture requests", () => {
    const ticket = triageMaintenanceTicket(
      {
        title: "Loose whiteboard tray",
        description: "Small screw loose on side tray",
        roomId: "IH-206",
        reporterName: "Student Lead",
        reporterRole: "Student",
        affectedStudents: 8,
      },
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS,
      "TK-TEST-2"
    );

    expect(ticket.category).toBe("Facilities");
    expect(ticket.urgencyLevel).toBe("Low");
    expect(ticket.slaHours).toBe(72);
  });
});

describe("CampusGrid Security & Edge-Case Guards", () => {
  it("neutralizes CSV formula injection prefixes and escapes quotes", () => {
    expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe(`"'=CMD|'/C calc'!A0"`);
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell("@IMPORTXML()")).toBe(`"'@IMPORTXML()"`);
    expect(sanitizeCsvCell(`Lab "Alpha"`)).toBe(`"Lab ""Alpha"""`);

    const csv = buildBookingsCsv([
      {
        ...INITIAL_BOOKINGS[0],
        title: "=HYPERLINK(\"http://evil.example\")",
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
  });

  it("rejects sessions extending past 20:00 operating hours", () => {
    const result = recommendRooms(
      {
        title: "Late Evening Seminar",
        organizer: "Prof. Rao",
        department: "CS",
        category: "Academic Class",
        day: "Mon",
        startHour: 18,
        durationHours: 3,
        expectedAttendees: 20,
        requiredEquipment: [],
        requiresAccessibility: false,
        preferredBuilding: "Any",
        priority: "normal",
      },
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS
    );
    expect(result.bestMatch).toBeNull();
    expect(
      result.recommendations.every((r) =>
        r.disqualifiers.some((d) => d.includes("20:00"))
      )
    ).toBe(true);
  });

  it("produces identical analytics when passing precomputed consolidation proposals", () => {
    const proposals = generateConsolidationPlan(CAMPUS_ROOMS, INITIAL_BOOKINGS);
    const direct = computeCampusAnalytics(CAMPUS_ROOMS, INITIAL_BOOKINGS);
    const reused = computeCampusAnalytics(
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS,
      0.14,
      proposals
    );
    expect(reused).toEqual(direct);
  });
});
