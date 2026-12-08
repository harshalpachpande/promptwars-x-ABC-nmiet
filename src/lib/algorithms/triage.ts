import type {
  Booking,
  MaintenanceTicket,
  MaintenanceTicketInput,
  Room,
  TicketCategory,
  UrgencyLevel,
} from "../types";

interface CategoryRule {
  category: TicketCategory;
  team: string;
  keywords: RegExp;
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: "Lab Safety",
    team: "Lab Instrumentation & Safety",
    keywords:
      /\b(chemical|fume|spill|oscilloscope|calibration|laser|safety|bio|eyewash|ventilation|burn)\b/i,
  },
  {
    category: "Electrical & HVAC",
    team: "HVAC & Power Rapid Response",
    keywords:
      /\b(power|outage|spark|short circuit|chiller|ac|hvac|cooling|heat|thermostat|leak|breaker|voltage|ups|smoke|fire)\b/i,
  },
  {
    category: "IT & AV Systems",
    team: "Campus AV & Network Ops",
    keywords:
      /\b(projector|mic|audio|speaker|wifi|network|fiber|ethernet|gpu|server|workstation|screen|hdmi|zoom|video)\b/i,
  },
];

const CRITICAL_HAZARD_REGEX =
  /\b(fire|smoke|spark|short circuit|gas|flood|leak|electrical shock|hazard|outage|server down)\b/i;

const DISRUPTION_REGEX =
  /\b(broken|failed|blown|down|offline|unusable|malfunction|overload|alarm|overheat|flicker)\b/i;

/**
 * Classifies an incoming campus facility/IT ticket, calculates a weighted priority score
 * (0-100) using severity signals, affected student count, room criticality, and upcoming
 * high-stakes bookings (Exams / Placement Drives), and assigns SLA + response team.
 */
export function triageMaintenanceTicket(
  input: MaintenanceTicketInput,
  rooms: Room[],
  bookings: Booking[],
  idOverride?: string
): MaintenanceTicket {
  const combinedText = `${input.title} ${input.description}`;
  const triageReasons: string[] = [];

  // 1. Category & Team routing
  let category: TicketCategory = "Facilities";
  let assignedTeam = "Campus Facilities & Maintenance";
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.test(combinedText)) {
      category = rule.category;
      assignedTeam = rule.team;
      break;
    }
  }

  let score = 14; // base operational baseline

  // 2. Hazard / severity keyword scoring
  if (CRITICAL_HAZARD_REGEX.test(combinedText)) {
    score += 36;
    triageReasons.push("Critical safety/outage signal detected (+36)");
  } else if (DISRUPTION_REGEX.test(combinedText)) {
    score += 22;
    triageReasons.push("Active equipment disruption detected (+22)");
  } else {
    score += 8;
    triageReasons.push("Standard maintenance request (+8)");
  }

  // 3. Room criticality tier
  const room = rooms.find((r) => r.id === input.roomId);
  if (room) {
    const tierBonus = room.criticalityTier === 1 ? 15 : room.criticalityTier === 2 ? 10 : 5;
    score += tierBonus;
    triageReasons.push(`Tier-${room.criticalityTier} ${room.category} (+${tierBonus})`);
  }

  // 4. Affected students impact (capped at +20)
  const studentBonus = Math.min(
    20,
    Math.max(2, Math.round(Math.log2(input.affectedStudents + 1) * 2.8))
  );
  score += studentBonus;
  triageReasons.push(`${input.affectedStudents} students impacted (+${studentBonus})`);

  // 5. Contextual schedule check: boost if room hosts critical/high-priority sessions
  const roomBookings = bookings.filter((b) => b.roomId === input.roomId);
  const hasCriticalEvent = roomBookings.some(
    (b) =>
      b.priority === "critical" ||
      b.category === "Exam" ||
      b.category === "Placement Drive"
  );
  const hasHighPriorityClass = roomBookings.some((b) => b.priority === "high");

  if (hasCriticalEvent) {
    score += 18;
    triageReasons.push("Critical Exam/Placement session scheduled in room (+18)");
  } else if (hasHighPriorityClass) {
    score += 10;
    triageReasons.push("High-priority lab/lecture scheduled in room (+10)");
  }

  const priorityScore = Math.min(100, Math.max(10, score));

  let urgencyLevel: UrgencyLevel = "Low";
  let slaHours = 72;
  if (priorityScore >= 80) {
    urgencyLevel = "Critical";
    slaHours = 2;
  } else if (priorityScore >= 60) {
    urgencyLevel = "High";
    slaHours = 6;
  } else if (priorityScore >= 40) {
    urgencyLevel = "Medium";
    slaHours = 24;
  }

  return {
    ...input,
    id: idOverride ?? `TK-${Math.floor(405 + Math.random() * 590)}`,
    createdAt: new Date().toISOString(),
    category,
    priorityScore,
    urgencyLevel,
    slaHours,
    assignedTeam,
    status: "Open",
    triageReasons,
  };
}
