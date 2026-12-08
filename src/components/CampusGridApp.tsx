"use client";

import React, { useEffect, useMemo, useState } from "react";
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

type TabId = "overview" | "allocator" | "schedule" | "simulator" | "triage";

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
  const [toast, setToast] = useState<string | null>(null);
  const [prefillSlot, setPrefillSlot] = useState<{
    day: DayOfWeek;
    startHour: number;
  } | null>(null);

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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const analytics = useMemo(
    () => computeCampusAnalytics(CAMPUS_ROOMS, bookings),
    [bookings]
  );

  const proposals = useMemo(
    () => generateConsolidationPlan(CAMPUS_ROOMS, bookings),
    [bookings]
  );

  const criticalTicketsCount = useMemo(
    () =>
      tickets.filter(
        (t) => t.urgencyLevel === "Critical" && t.status !== "Resolved"
      ).length,
    [tickets]
  );

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setActiveTab(ROLE_HINTS[nextRole].defaultTab);
  };

  const handleApplyProposals = async (proposalIds?: string[]) => {
    setIsOptimizing(true);
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookings,
          rooms: CAMPUS_ROOMS,
          proposalIds,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBookings(data.updatedBookings as Booking[]);
        showToast(
          `Applied ${data.appliedCount} consolidation move${data.appliedCount === 1 ? "" : "s"} — utilization is now ${data.analytics.averageUtilizationPct}%.`
        );
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleAutoResolveConflict = async (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;

    const remainingBookings = bookings.filter((b) => b.id !== bookingId);
    const res = await fetch("/api/allocate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

    if (!res.ok) return;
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
        // Clear conflict status on peer booking if it no longer overlaps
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
    const headers = [
      "ID",
      "Title",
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
        b.id,
        `"${b.title.replace(/"/g, '""')}"`,
        b.category,
        b.roomId,
        b.day,
        b.startHour,
        b.durationHours,
        b.expectedAttendees,
        b.priority,
        b.status,
      ].join(",")
    );
    triggerDownload(
      "campusgrid-schedule.csv",
      [headers.join(","), ...rows].join("\n"),
      "text/csv"
    );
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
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

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Role Context + Navigation Tabs */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <nav
            aria-label="Primary Workspace Modules"
            className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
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
          </nav>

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

        {activeTab === "overview" && (
          <OverviewPanel
            analytics={analytics}
            proposals={proposals}
            isOptimizing={isOptimizing}
            onApplyProposals={handleApplyProposals}
            onAutoResolveConflict={handleAutoResolveConflict}
          />
        )}

        {activeTab === "allocator" && (
          <SmartAllocatorPanel
            rooms={CAMPUS_ROOMS}
            bookings={bookings}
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
      </main>
    </div>
  );
}
