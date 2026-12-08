import { CAMPUS_ROOMS, INITIAL_BOOKINGS } from "@/lib/campus-data";
import { jsonOk } from "@/lib/api-utils";

export async function GET() {
  return jsonOk({
    status: "healthy",
    service: "campusgrid-api",
    version: "1.0.0",
    roomsLoaded: CAMPUS_ROOMS.length,
    seedBookingsLoaded: INITIAL_BOOKINGS.length,
    timestamp: new Date().toISOString(),
  });
}
