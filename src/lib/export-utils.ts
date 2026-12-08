import type { Booking } from "./types";

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Neutralizes CSV/Excel formula injection (DDE/CWE-1236) by prefixing an apostrophe
 * when a cell begins with an active formula character, and RFC-4180 quotes values.
 */
export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = FORMULA_PREFIX_REGEX.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe) || safe !== raw) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Serializes campus bookings into a formula-safe CSV document.
 */
export function buildBookingsCsv(bookings: Booking[]): string {
  const headers = [
    "ID",
    "Title",
    "Organizer",
    "Department",
    "Category",
    "RoomID",
    "Day",
    "StartHour",
    "DurationHours",
    "Attendees",
    "Priority",
    "Status",
  ];

  const rows = bookings.map((b) =>
    [
      sanitizeCsvCell(b.id),
      sanitizeCsvCell(b.title),
      sanitizeCsvCell(b.organizer),
      sanitizeCsvCell(b.department),
      sanitizeCsvCell(b.category),
      sanitizeCsvCell(b.roomId),
      sanitizeCsvCell(b.day),
      sanitizeCsvCell(b.startHour),
      sanitizeCsvCell(b.durationHours),
      sanitizeCsvCell(b.expectedAttendees),
      sanitizeCsvCell(b.priority),
      sanitizeCsvCell(b.status),
    ].join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}
