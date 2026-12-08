import { z } from "zod";

export const dayOfWeekSchema = z.enum(["Mon", "Tue", "Wed", "Thu", "Fri"]);

export const buildingIdSchema = z.enum([
  "Turing Block",
  "Newton Science Wing",
  "Main Academic Complex",
  "Student Innovation Hub",
]);

export const equipmentTagSchema = z.enum([
  "4K Projector",
  "GPU Workstations",
  "Audio PA System",
  "Oscilloscopes",
  "Smart Whiteboard",
  "Video Conferencing",
  "High-Speed Fiber",
]);

export const bookingCategorySchema = z.enum([
  "Academic Class",
  "Lab Session",
  "Exam",
  "Student Club",
  "Placement Drive",
]);

export const roomSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(80),
  building: buildingIdSchema,
  floor: z.number().int().min(0).max(20),
  category: z.enum([
    "Lecture Hall",
    "Compute Lab",
    "Research Lab",
    "Seminar Room",
    "Auditorium",
  ]),
  capacity: z.number().int().min(1).max(2000),
  basePowerKw: z.number().min(0.1).max(100),
  hvacZone: z.string().min(1).max(40),
  equipment: z.array(equipmentTagSchema).max(10),
  wheelchairAccessible: z.boolean(),
  criticalityTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export const bookingSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().trim().min(2).max(120),
  organizer: z.string().trim().min(2).max(80),
  department: z.string().trim().min(2).max(80),
  category: bookingCategorySchema,
  roomId: z.string().min(1).max(40),
  day: dayOfWeekSchema,
  startHour: z.number().int().min(8).max(19),
  durationHours: z.number().int().min(1).max(6),
  expectedAttendees: z.number().int().min(1).max(1000),
  requiredEquipment: z.array(equipmentTagSchema).max(10),
  requiresAccessibility: z.boolean(),
  priority: z.enum(["critical", "high", "normal"]),
  status: z.enum(["confirmed", "conflict", "optimized"]),
});

export const allocationRequestSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120),
  organizer: z.string().trim().min(2, "Organizer name is required").max(80),
  department: z.string().trim().min(2, "Department is required").max(80),
  category: bookingCategorySchema,
  day: dayOfWeekSchema,
  startHour: z.number().int().min(8).max(19),
  durationHours: z.number().int().min(1).max(4),
  expectedAttendees: z.number().int().min(1).max(500),
  requiredEquipment: z.array(equipmentTagSchema).max(10),
  requiresAccessibility: z.boolean(),
  preferredBuilding: z.union([buildingIdSchema, z.literal("Any")]).optional(),
  priority: z.enum(["critical", "high", "normal"]),
});

export const allocatePayloadSchema = z.object({
  request: allocationRequestSchema,
  bookings: z.array(bookingSchema).max(300).optional(),
  rooms: z.array(roomSchema).max(100).optional(),
});

export const optimizePayloadSchema = z.object({
  bookings: z.array(bookingSchema).max(300),
  rooms: z.array(roomSchema).max(100).optional(),
  electricityRatePerKwh: z.number().min(0.02).max(2.0).optional(),
  proposalIds: z.array(z.string().max(80)).max(100).optional(),
});

export const simulationParamsSchema = z.object({
  demandSurgePct: z.number().min(-30).max(80),
  energyTariffPerKwh: z.number().min(0.05).max(1.0),
  consolidationEnabled: z.boolean(),
  maxTargetUtilizationPct: z.number().min(60).max(100),
  hvacEcoModePct: z.number().min(0).max(40),
});

export const simulatePayloadSchema = z.object({
  params: simulationParamsSchema,
  bookings: z.array(bookingSchema).max(300).optional(),
  rooms: z.array(roomSchema).max(100).optional(),
});

export const triageTicketInputSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters")
    .max(600),
  roomId: z.string().min(1).max(40),
  reporterName: z.string().trim().min(2, "Reporter name is required").max(80),
  reporterRole: z.string().trim().min(2).max(60),
  affectedStudents: z.number().int().min(1).max(1000),
});

export const triagePayloadSchema = z.object({
  ticket: triageTicketInputSchema,
  bookings: z.array(bookingSchema).max(300).optional(),
  rooms: z.array(roomSchema).max(100).optional(),
});
