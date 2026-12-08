import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as analyticsGet, POST as analyticsPost } from "@/app/api/analytics/route";
import { POST as allocatePost } from "@/app/api/allocate/route";
import { POST as optimizePost } from "@/app/api/optimize/route";
import { POST as simulatePost } from "@/app/api/simulate/route";
import { POST as triagePost } from "@/app/api/triage/route";
import { INITIAL_BOOKINGS } from "@/lib/campus-data";

describe("CampusGrid REST API Route Handlers", () => {
  it("GET /api/health returns healthy status", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("healthy");
    expect(body.roomsLoaded).toBeGreaterThan(0);
  });

  it("GET /api/analytics returns analytics and consolidation proposals", async () => {
    const res = await analyticsGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.analytics.totalBookings).toBe(INITIAL_BOOKINGS.length);
    expect(Array.isArray(body.proposals)).toBe(true);
  });

  it("POST /api/analytics rejects malformed JSON with 400", async () => {
    const req = new Request("http://localhost/api/analytics", {
      method: "POST",
      body: "{bad-json",
    });
    const res = await analyticsPost(req);
    expect(res.status).toBe(400);
  });

  it("POST /api/allocate validates input and returns ranked recommendations", async () => {
    const req = new Request("http://localhost/api/allocate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        request: {
          title: "Cloud Workshop",
          organizer: "Prof. Nair",
          department: "CS",
          category: "Academic Class",
          day: "Fri",
          startHour: 15,
          durationHours: 2,
          expectedAttendees: 35,
          requiredEquipment: ["4K Projector"],
          requiresAccessibility: true,
          preferredBuilding: "Any",
          priority: "normal",
        },
        bookings: INITIAL_BOOKINGS,
      }),
    });
    const res = await allocatePost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.bestMatch).not.toBeNull();
    expect(body.bestMatch.totalScore).toBeGreaterThan(0);
  });

  it("POST /api/optimize applies consolidation proposals cleanly", async () => {
    const req = new Request("http://localhost/api/optimize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookings: INITIAL_BOOKINGS }),
    });
    const res = await optimizePost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.appliedCount).toBeGreaterThan(0);
    expect(body.remainingProposals.length).toBe(0);
  });

  it("POST /api/simulate validates params and returns simulation comparison", async () => {
    const req = new Request("http://localhost/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        params: {
          demandSurgePct: 20,
          energyTariffPerKwh: 0.18,
          consolidationEnabled: true,
          maxTargetUtilizationPct: 90,
          hvacEcoModePct: 15,
        },
        bookings: INITIAL_BOOKINGS,
      }),
    });
    const res = await simulatePost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.simulated.weeklyKwh).toBeLessThan(body.baseline.weeklyKwh);
  });

  it("POST /api/triage rejects unknown roomId with 400 and creates valid ticket with 201", async () => {
    const badReq = new Request("http://localhost/api/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ticket: {
          title: "Test issue",
          description: "Projector offline in unknown room",
          roomId: "NO-SUCH-ROOM",
          reporterName: "Admin",
          reporterRole: "Staff",
          affectedStudents: 20,
        },
      }),
    });
    const badRes = await triagePost(badReq);
    expect(badRes.status).toBe(400);

    const goodReq = new Request("http://localhost/api/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ticket: {
          title: "Projector offline before exam",
          description: "4K Projector not turning on",
          roomId: "MA-100",
          reporterName: "Admin",
          reporterRole: "Staff",
          affectedStudents: 150,
        },
      }),
    });
    const goodRes = await triagePost(goodReq);
    expect(goodRes.status).toBe(201);
    const body = await goodRes.json();
    expect(body.ticket.category).toBe("IT & AV Systems");
    expect(body.ticket.urgencyLevel).toBe("Critical");
  });

  it("enforces RBAC role guards on /api/optimize and /api/allocate", async () => {
    const optDeniedReq = new Request("http://localhost/api/optimize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-campusgrid-role": "Student / Club Lead",
      },
      body: JSON.stringify({ bookings: INITIAL_BOOKINGS }),
    });
    const optDeniedRes = await optimizePost(optDeniedReq);
    expect(optDeniedRes.status).toBe(403);

    const allocDeniedReq = new Request("http://localhost/api/allocate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-campusgrid-role": "Student / Club Lead",
      },
      body: JSON.stringify({
        request: {
          title: "Final Exam",
          organizer: "Student",
          department: "Clubs",
          category: "Exam",
          day: "Fri",
          startHour: 15,
          durationHours: 2,
          expectedAttendees: 35,
          requiredEquipment: [],
          requiresAccessibility: true,
          priority: "critical",
        },
      }),
    });
    const allocDeniedRes = await allocatePost(allocDeniedReq);
    expect(allocDeniedRes.status).toBe(403);

    const badRoleReq = new Request("http://localhost/api/optimize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-campusgrid-role": "SuperAdminHacker",
      },
      body: JSON.stringify({ bookings: INITIAL_BOOKINGS }),
    });
    const badRoleRes = await optimizePost(badRoleReq);
    expect(badRoleRes.status).toBe(400);
  });

  it("middleware enforces JSON Content-Type on POST and emits rate-limit headers", async () => {
    const badCtReq = new NextRequest("http://localhost/api/allocate", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "hello",
    });
    const badCtRes = middleware(badCtReq);
    expect(badCtRes.status).toBe(415);

    const okReq = new NextRequest("http://localhost/api/health", {
      method: "GET",
    });
    const okRes = middleware(okReq);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("X-RateLimit-Remaining")).not.toBeNull();
  });
});
