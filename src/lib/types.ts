export type DayOfWeek = "Mon" | "Tue" | "Wed" | "Thu" | "Fri";

export type BuildingId =
  | "Turing Block"
  | "Newton Science Wing"
  | "Main Academic Complex"
  | "Student Innovation Hub";

export type RoomCategory =
  | "Lecture Hall"
  | "Compute Lab"
  | "Research Lab"
  | "Seminar Room"
  | "Auditorium";

export type EquipmentTag =
  | "4K Projector"
  | "GPU Workstations"
  | "Audio PA System"
  | "Oscilloscopes"
  | "Smart Whiteboard"
  | "Video Conferencing"
  | "High-Speed Fiber";

export type BookingCategory =
  | "Academic Class"
  | "Lab Session"
  | "Exam"
  | "Student Club"
  | "Placement Drive";

export type UserRole =
  | "Operations Director"
  | "Academic Scheduler"
  | "Student / Club Lead";

export interface Room {
  id: string;
  name: string;
  building: BuildingId;
  floor: number;
  category: RoomCategory;
  capacity: number;
  basePowerKw: number;
  hvacZone: string;
  equipment: EquipmentTag[];
  wheelchairAccessible: boolean;
  criticalityTier: 1 | 2 | 3;
}

export interface Booking {
  id: string;
  title: string;
  organizer: string;
  department: string;
  category: BookingCategory;
  roomId: string;
  day: DayOfWeek;
  startHour: number;
  durationHours: number;
  expectedAttendees: number;
  requiredEquipment: EquipmentTag[];
  requiresAccessibility: boolean;
  priority: "critical" | "high" | "normal";
  status: "confirmed" | "conflict" | "optimized";
}

export interface AllocationRequest {
  title: string;
  organizer: string;
  department: string;
  category: BookingCategory;
  day: DayOfWeek;
  startHour: number;
  durationHours: number;
  expectedAttendees: number;
  requiredEquipment: EquipmentTag[];
  requiresAccessibility: boolean;
  preferredBuilding?: BuildingId | "Any";
  priority: "critical" | "high" | "normal";
}

export interface ScoreBreakdown {
  capacityFitScore: number;
  energyEfficiencyScore: number;
  wingConsolidationScore: number;
  buildingPreferenceBonus: number;
}

export interface RoomRecommendation {
  room: Room;
  eligible: boolean;
  disqualifiers: string[];
  totalScore: number;
  utilizationPct: number;
  estimatedKwh: number;
  breakdown: ScoreBreakdown;
}

export interface AlternativeSlot {
  room: Room;
  day: DayOfWeek;
  startHour: number;
  totalScore: number;
  utilizationPct: number;
}

export interface AllocationResult {
  recommendations: RoomRecommendation[];
  bestMatch: RoomRecommendation | null;
  alternativeSlots: AlternativeSlot[];
}

export interface ConsolidationProposal {
  id: string;
  bookingId: string;
  bookingTitle: string;
  day: DayOfWeek;
  startHour: number;
  durationHours: number;
  expectedAttendees: number;
  fromRoom: Room;
  toRoom: Room;
  currentUtilizationPct: number;
  targetUtilizationPct: number;
  kwhSavedPerWeek: number;
  costSavedPerMonthUsd: number;
  co2SavedKgPerWeek: number;
  rationale: string;
}

export interface BuildingMetric {
  building: BuildingId;
  roomCount: number;
  bookedHours: number;
  utilizationPct: number;
  weeklyKwh: number;
  wastedKwh: number;
}

export interface HourlyLoadPoint {
  hour: number;
  label: string;
  activeBookings: number;
  totalAttendees: number;
  totalSeatsAllocated: number;
  powerDrawKw: number;
}

export interface ConflictPair {
  bookingA: Booking;
  bookingB: Booking;
  roomName: string;
  overlapHours: number;
}

export interface CampusAnalytics {
  totalRooms: number;
  totalBookings: number;
  conflictCount: number;
  conflicts: ConflictPair[];
  averageUtilizationPct: number;
  weeklyEnergyKwh: number;
  weeklyWastedKwh: number;
  weeklyCostUsd: number;
  monthlySavingsPotentialUsd: number;
  weeklyCo2Kg: number;
  underutilizedBookingCount: number;
  buildingMetrics: BuildingMetric[];
  hourlyLoad: HourlyLoadPoint[];
}

export interface SimulationParams {
  demandSurgePct: number;
  energyTariffPerKwh: number;
  consolidationEnabled: boolean;
  maxTargetUtilizationPct: number;
  hvacEcoModePct: number;
}

export interface SimulationResult {
  baseline: {
    weeklyKwh: number;
    monthlyCostUsd: number;
    avgUtilizationPct: number;
    peakPowerKw: number;
    overcapacityAlerts: number;
  };
  simulated: {
    weeklyKwh: number;
    monthlyCostUsd: number;
    avgUtilizationPct: number;
    peakPowerKw: number;
    overcapacityAlerts: number;
  };
  deltas: {
    monthlyCostSavingsUsd: number;
    annualCostSavingsUsd: number;
    weeklyCo2SavedKg: number;
    utilizationGainPct: number;
  };
  bottlenecks: string[];
  recommendations: string[];
}

export type TicketCategory =
  | "Electrical & HVAC"
  | "IT & AV Systems"
  | "Lab Safety"
  | "Facilities";

export type UrgencyLevel = "Critical" | "High" | "Medium" | "Low";

export type TicketStatus = "Open" | "In Progress" | "Resolved";

export interface MaintenanceTicketInput {
  title: string;
  description: string;
  roomId: string;
  reporterName: string;
  reporterRole: string;
  affectedStudents: number;
}

export interface MaintenanceTicket extends MaintenanceTicketInput {
  id: string;
  createdAt: string;
  category: TicketCategory;
  priorityScore: number;
  urgencyLevel: UrgencyLevel;
  slaHours: number;
  assignedTeam: string;
  status: TicketStatus;
  triageReasons: string[];
}
