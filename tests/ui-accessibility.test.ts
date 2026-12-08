import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CampusGridApp } from "@/components/CampusGridApp";
import { SmartAllocatorPanel } from "@/components/SmartAllocatorPanel";
import { TriagePanel } from "@/components/TriagePanel";
import { CAMPUS_ROOMS, INITIAL_BOOKINGS, INITIAL_TICKETS } from "@/lib/campus-data";

describe("CampusGrid UI Accessibility & Semantic Markup", () => {
  it("renders skip link, landmark regions, WAI-ARIA tablist, and accessible progressbars", () => {
    const html = renderToStaticMarkup(React.createElement(CampusGridApp));

    expect(html).toContain('href="#main-content"');
    expect(html).toContain("<header");
    expect(html).toContain('<main id="main-content"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('role="progressbar"');
  });

  it("renders explicit accessible labels on SmartAllocator and Triage forms", () => {
    const allocHtml = renderToStaticMarkup(
      React.createElement(SmartAllocatorPanel, {
        rooms: CAMPUS_ROOMS,
        bookings: INITIAL_BOOKINGS,
        onAddBooking: () => {},
      })
    );
    expect(allocHtml).toContain('for="alloc-title"');
    expect(allocHtml).toContain('for="alloc-att"');

    const triageHtml = renderToStaticMarkup(
      React.createElement(TriagePanel, {
        rooms: CAMPUS_ROOMS,
        bookings: INITIAL_BOOKINGS,
        tickets: INITIAL_TICKETS,
        onAddTicket: () => {},
        onUpdateStatus: () => {},
      })
    );
    expect(triageHtml).toContain('for="tk-room"');
    expect(triageHtml).toContain('for="tk-title"');
    expect(triageHtml).toContain('for="tk-desc"');
  });
});
