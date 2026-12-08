import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { POST as sessionPost } from "@/app/api/session/route";
import { GET as analyticsGet, POST as analyticsPost } from "@/app/api/analytics/route";
import { POST as allocatePost } from "@/app/api/allocate/route";
import { POST as optimizePost } from "@/app/api/optimize/route";
import { POST as simulatePost } from "@/app/api/simulate/route";
import { POST as triagePost } from "@/app/api/triage/route";
import { signRoleToken, verifyRoleToken } from "@/lib/auth-token";
import { INITIAL_BOOKINGS } from "@/lib/campus-data";
import type { Booking } from "@/lib/types";

describe("CampusGrid End-to-End Workflows & Cryptographic Security", () => {
  it("issues and verifies signed HMAC role tokens and rejects tampered tokens", async () => {
    const token = signRoleToken("Academic Scheduler");
    expect(verifyRoleToken(token)).toBe("Academic Scheduler");
    expect(verifyRoleToken(`${token}tampered`)).toBeNull();
    expect(verifyRoleToken("invalid.token.parts")).toBeNull();

    const sessionReq = new Request("http://localhost/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "Student / Club Lead" }),
    });
    const sessionRes = await sessionPost(sessionReq);
    expect(sessionRes.status).toBe(200);
    const sessionBody = await sessionRes.json();
    expect(verifyRoleToken(sessionBody.token)).toBe("Student / Club Lead");

    // Tampered token rejected with 401 Unauthorized
    const tamperedReq = new Request("http://localhost/api/optimize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-campusgrid-token": `${sessionBody.token}x`,
      },
      body: JSON.stringify({ bookings: INITIAL_BOOKINGS }),
    });
    const tamperedRes = await optimizePost(tamperedReq);
    expect(tamperedRes.status).toBe(401);

    // Valid Student token rejected with 403 Forbidden on /api/optimize
    const studentReq = new Request("http://localhost/api/optimize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-campusgrid-token": sessionBody.token,
      },
      body: JSON.stringify({ bookings: INITIAL_BOOKINGS }),
    });
    const studentRes = await optimizePost(studentReq);
    expect(studentRes.status).toBe(403);
  });

  it("executes full multi-step conflict resolution, consolidation, simulation, and triage flow", async () => {
    // 1. Issue Director session token
    const dirSessionRes = await sessionPost(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "Operations Director" }),
      })
    );
    const { token } = await dirSessionRes.json();

    // 2. Inspect baseline analytics (contains 1 conflict and >0 consolidation proposals)
    const baseRes = await analyticsGet();
    const baseData = await baseRes.json();
    expect(baseData.analytics.conflictCount).toBe(1);
    expect(baseData.proposals.length).toBeGreaterThan(0);

    // 3. Resolve conflict via /api/allocate for BK-1010 (lower priority club booking)
    const targetBooking = INITIAL_BOOKINGS.find((b) => b.id === "BK-1010")!;
    const withoutTarget = INITIAL_BOOKINGS.filter((b) => b.id !== "BK-1010");
    const allocRes = await allocatePost(
      new Request("http://localhost/api/allocate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-campusgrid-token": token,
        },
        body: JSON.stringify({
          request: {
            title: targetBooking.title,
            organizer: targetBooking.organizer,
            department: targetBooking.department,
            category: targetBooking.category,
            day: targetBooking.day,
            startHour: targetBooking.startHour,
            durationHours: targetBooking.durationHours,
            expectedAttendees: targetBooking.expectedAttendees,
            requiredEquipment: targetBooking.requiredEquipment,
            requiresAccessibility: targetBooking.requiresAccessibility,
            preferredBuilding: "Any",
            priority: targetBooking.priority,
          },
          bookings: withoutTarget,
        }),
      })
    );
    const allocData = await allocRes.json();
    expect(allocData.bestMatch).not.toBeNull();

    const conflictResolvedBookings: Booking[] = INITIAL_BOOKINGS.map((b) =>
      b.id === "BK-1010"
        ? { ...b, roomId: allocData.bestMatch.room.id, status: "optimized" }
        : b.id === "BK-1009"
        ? { ...b, status: "confirmed" }
        : b
    );

    // 4. Apply consolidation via /api/optimize
    const optRes = await optimizePost(
      new Request("http://localhost/api/optimize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-campusgrid-token": token,
        },
        body: JSON.stringify({ bookings: conflictResolvedBookings }),
      })
    );
    expect(optRes.status).toBe(200);
    const optData = await optRes.json();
    expect(optData.analytics.conflictCount).toBe(0);
    expect(optData.remainingProposals.length).toBe(0);
    expect(optData.analytics.weeklyEnergyKwh).toBeLessThan(
      baseData.analytics.weeklyEnergyKwh
    );

    // 5. Verify analytics POST consistency
    const finalAnalyticsRes = await analyticsPost(
      new Request("http://localhost/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookings: optData.updatedBookings }),
      })
    );
    const finalAnalytics = await finalAnalyticsRes.json();
    expect(finalAnalytics.analytics.conflictCount).toBe(0);

    // 6. Run surge simulation on optimized schedule
    const simRes = await simulatePost(
      new Request("http://localhost/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          params: {
            demandSurgePct: 25,
            energyTariffPerKwh: 0.2,
            consolidationEnabled: true,
            maxTargetUtilizationPct: 95,
            hvacEcoModePct: 20,
          },
          bookings: optData.updatedBookings,
        }),
      })
    );
    expect(simRes.status).toBe(200);
    const simData = await simRes.json();
    expect(simData.deltas.monthlyCostSavingsUsd).toBeGreaterThan(0);

    // 7. Submit emergency triage ticket
    const triageRes = await triagePost(
      new Request("http://localhost/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket: {
            title: "Smoke alarm in server closet",
            description: "Smoke and power breaker trip in AI Lab",
            roomId: "TB-201",
            reporterName: "Lab Admin",
            reporterRole: "Staff",
            affectedStudents: 48,
          },
          bookings: optData.updatedBookings,
        }),
      })
    );
    expect(triageRes.status).toBe(201);
    const triageData = await triageRes.json();
    expect(triageData.ticket.urgencyLevel).toBe("Critical");
  });

  it("attaches per-request cryptographic nonce CSP on page requests", () => {
    const req1 = new NextRequest("http://localhost/");
    const res1 = middleware(req1);
    const csp1 = res1.headers.get("Content-Security-Policy") ?? "";

    const req2 = new NextRequest("http://localhost/");
    const res2 = middleware(req2);
    const csp2 = res2.headers.get("Content-Security-Policy") ?? "";

    expect(csp1).toContain("'nonce-");
    expect(csp1).toContain("object-src 'none'");
    expect(csp1).toContain("frame-ancestors 'none'");
    expect(csp1).not.toEqual(csp2);
  });
});
