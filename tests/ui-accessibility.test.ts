import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CampusGridApp } from "@/components/CampusGridApp";
import { OverviewPanel } from "@/components/OverviewPanel";
import { ScheduleGridPanel } from "@/components/ScheduleGridPanel";
import { SimulatorPanel } from "@/components/SimulatorPanel";
import { SmartAllocatorPanel } from "@/components/SmartAllocatorPanel";
import { TriagePanel } from "@/components/TriagePanel";
import {
  computeCampusAnalytics,
  generateConsolidationPlan,
} from "@/lib/algorithms/optimizer";
import {
  CAMPUS_ROOMS,
  INITIAL_BOOKINGS,
  INITIAL_TICKETS,
} from "@/lib/campus-data";

function assertAllControlsLabeled(html: string) {
  const labelForMatches = new Set(
    Array.from(html.matchAll(/<label[^>]+for="([^"]+)"/g)).map((m) => m[1])
  );

  // Match inputs, selects, and textareas outside nested <label> elements
  const controlRegex = /<(input|select|textarea)\b([^>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = controlRegex.exec(html)) !== null) {
    const attrs = match[2];
    const idMatch = /\bid="([^"]+)"/.exec(attrs);
    const hasAriaLabel = /\baria-label="[^"]+"/.test(attrs);
    const isCheckbox = /\btype="checkbox"/.test(attrs);
    const hasMatchingLabel = idMatch ? labelForMatches.has(idMatch[1]) : false;

    expect(
      hasMatchingLabel || hasAriaLabel || isCheckbox,
      `Control <${match[1]} ${attrs}> lacks explicit label or aria-label`
    ).toBe(true);
  }
}

function assertNoDuplicateIds(html: string) {
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]);
  const uniqueIds = new Set(ids);
  expect(ids.length).toBe(uniqueIds.size);
}

describe("CampusGrid UI Accessibility & WCAG Structural Audit", () => {
  it("renders root app with skip link, landmarks, WAI-ARIA tablist, and unique IDs", () => {
    const html = renderToStaticMarkup(React.createElement(CampusGridApp));

    expect(html).toContain('href="#main-content"');
    expect(html).toContain("<header");
    expect(html).toContain('<main id="main-content"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('role="progressbar"');
    assertNoDuplicateIds(html);
    assertAllControlsLabeled(html);
  });

  it("passes control labeling, ARIA valuetext, and semantic markup across every panel", () => {
    const proposals = generateConsolidationPlan(CAMPUS_ROOMS, INITIAL_BOOKINGS);
    const analytics = computeCampusAnalytics(
      CAMPUS_ROOMS,
      INITIAL_BOOKINGS,
      0.14,
      proposals
    );

    const overviewHtml = renderToStaticMarkup(
      React.createElement(OverviewPanel, {
        analytics,
        proposals,
        isOptimizing: false,
        onApplyProposals: () => {},
        onAutoResolveConflict: () => {},
      })
    );
    expect(overviewHtml).toContain('role="progressbar"');
    expect(overviewHtml).toContain('role="listitem"');
    assertNoDuplicateIds(overviewHtml);

    const allocHtml = renderToStaticMarkup(
      React.createElement(SmartAllocatorPanel, {
        rooms: CAMPUS_ROOMS,
        bookings: INITIAL_BOOKINGS,
        onAddBooking: () => {},
      })
    );
    assertNoDuplicateIds(allocHtml);
    assertAllControlsLabeled(allocHtml);

    const scheduleHtml = renderToStaticMarkup(
      React.createElement(ScheduleGridPanel, {
        rooms: CAMPUS_ROOMS,
        bookings: INITIAL_BOOKINGS,
        onDeleteBooking: () => {},
        onQuickCreateAtSlot: () => {},
      })
    );
    assertNoDuplicateIds(scheduleHtml);
    assertAllControlsLabeled(scheduleHtml);

    const simHtml = renderToStaticMarkup(
      React.createElement(SimulatorPanel, {
        rooms: CAMPUS_ROOMS,
        bookings: INITIAL_BOOKINGS,
      })
    );
    expect(simHtml).toContain("aria-valuetext=");
    assertNoDuplicateIds(simHtml);
    assertAllControlsLabeled(simHtml);

    const triageHtml = renderToStaticMarkup(
      React.createElement(TriagePanel, {
        rooms: CAMPUS_ROOMS,
        bookings: INITIAL_BOOKINGS,
        tickets: INITIAL_TICKETS,
        onAddTicket: () => {},
        onUpdateStatus: () => {},
      })
    );
    assertNoDuplicateIds(triageHtml);
    assertAllControlsLabeled(triageHtml);
  });
});
