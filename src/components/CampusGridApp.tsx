"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Cpu,
  Sliders,
  Wrench,
} from "lucide-react";
import {
  CAMPUS_ROOMS,
  INITIAL_BOOKINGS,
  INITIAL_TICKETS,
} from "@/lib/campus-data";
import {
  computeCampusAnalytics,
  generateConsolidationPlan,
} from "@/lib/algorithms/optimizer";
import { buildBookingsCsv } from "@/lib/export-utils";
import type {
  AllocationResult,
  Booking,
  DayOfWeek,
  MaintenanceTicket,
  TicketStatus,
  UserRole,
} from "@/lib/types";
import { Navbar } from "./Navbar";
import { OverviewPanel } from "./OverviewPanel";
import { SmartAllocatorPanel } from "./SmartAllocatorPanel";
import { ScheduleGridPanel } from "./ScheduleGridPanel";
import { SimulatorPanel } from "./SimulatorPanel";
import { TriagePanel } from "./TriagePanel";

export type TabId = "overview" | "allocator" | "schedule" | "simulator" | "triage";

const STORAGE_KEY_BOOKINGS = "campusgrid_bookings_v1";
const STORAGE_KEY_TICKETS = "campusgrid_tickets_v1";
const STORAGE_KEY_THEME = "campusgrid_theme_v1";

const ROLE_HINTS: Record<UserRole, { defaultTab: TabId; summary: string }> = {
  "Operations Director": {
    defaultTab: "overview",
    summary:
      "Focusing on campus-wide energy waste, room consolidation savings, and critical facility SLA alerts.",
  },
  "Academic Scheduler": {
    defaultTab: "schedule",
    summary:
      "Focusing on weekly timetable collisions, exam hall capacity, and equipment-matched room allocation.",
  },
  "Student / Club Lead": {
    defaultTab: "allocator",
    summary:
      "Focusing on finding available, accessible club/event rooms and reporting campus facility issues.",
  },
};

export function CampusGridApp() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [role, setRole] = useState<UserRole>("Operations Director");
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>(INITIAL_TICKETS);
  const [darkMode, setDarkMode] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [roleToken, setRoleToken] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [prefillSlot, setPrefillSlot] = useState<{
    day: DayOfWeek;
    startHour: number;
  } | null>(null);

  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    overview: null,
    allocator: null,
    schedule: null,
    simulator: null,
    triage: null,
  });

  useEffect(() => {
    try {
      const savedBookings = localStorage.getItem(STORAGE_KEY_BOOKINGS);
      if (savedBookings) {
        const parsed = JSON.parse(savedBookings);
        if (Array.isArray(parsed) && parsed.length > 0) setBookings(parsed);
      }
      const savedTickets = localStorage.getItem(STORAGE_KEY_TICKETS);
      if (savedTickets) {
        const parsed = JSON.parse(savedTickets);
        if (Array.isArray(parsed) && parsed.length > 0) setTickets(parsed);
      }
      const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
      if (savedTheme === "dark") setDarkMode(true);
    } catch {
      // Fall back to seeded campus dataset
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(bookings));
      localStorage.setItem(STORAGE_KEY_TICKETS, JSON.stringify(tickets));
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? "dark" : "light");
    } catch {
      // Ignore quota errors
    }
    document.documentElement.classList.toggle("dark", darkMode);
  }, [bookings, tickets, darkMode, hydrated]);

  useEffect(() => {
    let active = true;
    fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.token) {
          setRoleToken(data.token as string);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [role]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const proposals = useMemo(
    () => generateConsolidationPlan(CAMPUS_ROOMS, bookings),
    [bookings]
  );

  const analytics = useMemo(
    () => computeCampusAnalytics(CAMPUS_ROOMS, bookings, 0.14, proposals),
    [bookings, proposals]
  );

  const criticalTicketsCount = useMemo(
    () =>
      tickets.filter(
        (t) => t.urgencyLevel === "Critical" && t.status !== "Resolved"
      ).length,
    [tickets]
  );

  const canOptimize = role !== "Student / Club Lead";

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setActiveTab(ROLE_HINTS[nextRole].defaultTab);
  };

  const handleApplyProposals = async (proposalIds?: string[]) => {
    setIsOptimizing(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-campusgrid-role": role,
      };
      if (roleToken) headers["x-campusgrid-token"] = roleToken;

      const res = await fetch("/api/optimize", {
        method: "POST",
        headers,
        body: JSON.stringify({
          bookings,
          rooms: CAMPUS_ROOMS,
          proposalIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Optimization request denied.");
        return;
      }
      setBookings(data.updatedBookings as Booking[]);
      showToast(
        `Applied ${data.appliedCount} consolidation move${data.appliedCount === 1 ? "" : "s"} — utilization is now ${data.analytics.averageUtilizationPct}%.`
      );
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleAutoResolveConflict = async (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;

    const remainingBookings = bookings.filter((b) => b.id !== bookingId);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-campusgrid-role": role,
    };
    if (roleToken) headers["x-campusgrid-token"] = roleToken;

    const res = await fetch("/api/allocate", {
      method: "POST",
      headers,
      body: JSON.stringify({
        request: {
          title: target.title,
          organizer: target.organizer,
          department: target.department,
          category: target.category,
          day: target.day,
          startHour: target.startHour,
          durationHours: target.durationHours,
          expectedAttendees: target.expectedAttendees,
          requiredEquipment: target.requiredEquipment,
          requiresAccessibility: target.requiresAccessibility,
          preferredBuilding: "Any",
          priority: target.priority,
        },
        bookings: remainingBookings,
        rooms: CAMPUS_ROOMS,
      }),
    });

    if (!res.ok) {
      const errData = await res.json();
      showToast(errData.error ?? "Unable to auto-resolve conflict under current role.");
      return;
    }
    const data = (await res.json()) as AllocationResult;

    if (data.bestMatch) {
      const updated = bookings.map((b) => {
        if (b.id === bookingId) {
          return {
            ...b,
            roomId: data.bestMatch!.room.id,
            status: "optimized" as const,
          };
        }
        if (b.roomId === target.roomId && b.day === target.day && b.status === "conflict") {
          return { ...b, status: "confirmed" as const };
        }
        return b;
      });
      setBookings(updated);
      showToast(
        `Resolved conflict: moved "${target.title}" to ${data.bestMatch.room.name}.`
      );
    } else if (data.alternativeSlots.length > 0) {
      const alt = data.alternativeSlots[0];
      const updated = bookings.map((b) => {
        if (b.id === bookingId) {
          return {
            ...b,
            roomId: alt.room.id,
            day: alt.day,
            startHour: alt.startHour,
            status: "optimized" as const,
          };
        }
        if (b.roomId === target.roomId && b.day === target.day && b.status === "conflict") {
          return { ...b, status: "confirmed" as const };
        }
        return b;
      });
      setBookings(updated);
      showToast(
        `Resolved conflict: shifted "${target.title}" to ${alt.day} ${alt.startHour}:00 in ${alt.room.name}.`
      );
    }
  };

  const handleAddBooking = (booking: Booking) => {
    setBookings((prev) => [...prev, booking]);
    showToast(`Added "${booking.title}" to schedule.`);
  };

  const handleDeleteBooking = (bookingId: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    showToast("Removed session from campus schedule.");
  };

  const handleQuickCreateAtSlot = (day: DayOfWeek, startHour: number) => {
    setPrefillSlot({ day, startHour });
    setActiveTab("allocator");
  };

  const handleAddTicket = (ticket: MaintenanceTicket) => {
    setTickets((prev) => [ticket, ...prev]);
    showToast(
      `Triaged ${ticket.id} as ${ticket.urgencyLevel} (${ticket.priorityScore}/100) → ${ticket.assignedTeam}.`
    );
  };

  const handleUpdateTicketStatus = (ticketId: string, status: TicketStatus) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status } : t))
    );
  };

  const handleResetData = () => {
    setBookings(INITIAL_BOOKINGS);
    setTickets(INITIAL_TICKETS);
    showToast("Reset campus schedule and ticket queue to baseline dataset.");
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    triggerDownload(
      "campusgrid-export.json",
      JSON.stringify({ analytics, bookings, tickets }, null, 2),
      "application/json"
    );
  };

  const handleExportCsv = () => {
    triggerDownload("campusgrid-schedule.csv", buildBookingsCsv(bookings), "text/csv");
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: "overview",
      label: "Command Overview",
      icon: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
      badge: proposals.length > 0 ? proposals.length : undefined,
    },
    {
      id: "allocator",
      label: "Smart Allocator",
      icon: <Cpu className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "schedule",
      label: "Weekly Grid",
      icon: <CalendarDays className="h-4 w-4" aria-hidden="true" />,
      badge: analytics.conflictCount > 0 ? analytics.conflictCount : undefined,
    },
    {
      id: "simulator",
      label: "What-If Simulator",
      icon: <Sliders className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "triage",
      label: "Maintenance Triage",
      icon: <Wrench className="h-4 w-4" aria-hidden="true" />,
      badge: criticalTicketsCount > 0 ? criticalTicketsCount : undefined,
    },
  ];

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIdx].id;
      setActiveTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar
        role={role}
        onRoleChange={handleRoleChange}
        conflictCount={analytics.conflictCount}
        criticalTicketsCount={criticalTicketsCount}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onExportJson={handleExportJson}
        onExportCsv={handleExportCsv}
        onResetData={handleResetData}
      />

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="CampusGrid Workspace Modules"
            className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            {tabs.map((tab, idx) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600 ${
                    active
                      ? "bg-slate-900 text-white shadow-xs dark:bg-cyan-600"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 sm:max-w-xs sm:text-right">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {role}:
            </span>{" "}
            {ROLE_HINTS[role].summary}
          </p>
        </div>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 shadow-xs dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            {toast}
          </div>
        )}

        <div
          role="tabpanel"
          id={`panel-${activeTab}`}
          aria-labelledby={`tab-${activeTab}`}
        >
          {activeTab === "overview" && (
            <OverviewPanel
              analytics={analytics}
              proposals={proposals}
              isOptimizing={isOptimizing}
              canOptimize={canOptimize}
              onApplyProposals={handleApplyProposals}
              onAutoResolveConflict={handleAutoResolveConflict}
            />
          )}

          {activeTab === "allocator" && (
            <SmartAllocatorPanel
              rooms={CAMPUS_ROOMS}
              bookings={bookings}
              role={role}
              prefillSlot={prefillSlot}
              onAddBooking={handleAddBooking}
            />
          )}

          {activeTab === "schedule" && (
            <ScheduleGridPanel
              rooms={CAMPUS_ROOMS}
              bookings={bookings}
              onDeleteBooking={handleDeleteBooking}
              onQuickCreateAtSlot={handleQuickCreateAtSlot}
            />
          )}

          {activeTab === "simulator" && (
            <SimulatorPanel rooms={CAMPUS_ROOMS} bookings={bookings} />
          )}

          {activeTab === "triage" && (
            <TriagePanel
              rooms={CAMPUS_ROOMS}
              bookings={bookings}
              tickets={tickets}
              onAddTicket={handleAddTicket}
              onUpdateStatus={handleUpdateTicketStatus}
            />
          )}
        </div>
      </main>
    </div>
  );
}
