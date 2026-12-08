"use client";

import React from "react";
import {
  AlertOctagon,
  ArrowRight,
  Building2,
  CheckCircle2,
  Leaf,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import type {
  CampusAnalytics,
  ConsolidationProposal,
} from "@/lib/types";

interface OverviewPanelProps {
  analytics: CampusAnalytics;
  proposals: ConsolidationProposal[];
  isOptimizing: boolean;
  onApplyProposals: (proposalIds?: string[]) => void;
  onAutoResolveConflict: (bookingId: string) => void;
}

export function OverviewPanel({
  analytics,
  proposals,
  isOptimizing,
  onApplyProposals,
  onAutoResolveConflict,
}: OverviewPanelProps) {
  const maxHourlySeats = Math.max(
    1,
    ...analytics.hourlyLoad.map((h) => h.totalSeatsAllocated)
  );
  const maxHourlyPower = Math.max(
    1,
    ...analytics.hourlyLoad.map((h) => h.powerDrawKw)
  );

  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <section aria-label="Campus Key Performance Indicators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Avg Space Utilization
            </span>
            <TrendingUp className="h-4 w-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {analytics.averageUtilizationPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.underutilizedBookingCount} underutilized (&lt;40%) sessions across {analytics.totalBookings} bookings
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Weekly Energy Draw
            </span>
            <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {analytics.weeklyEnergyKwh.toLocaleString()} <span className="text-base font-medium text-slate-500">kWh</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ${analytics.weeklyCostUsd.toFixed(2)}/wk · {analytics.weeklyWastedKwh} kWh wasted on oversized rooms
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Savings Potential
            </span>
            <Leaf className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            ${analytics.monthlySavingsPotentialUsd.toFixed(2)}
            <span className="text-base font-medium text-slate-500">/mo</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {proposals.length} consolidation moves · {analytics.weeklyCo2Kg} kg CO₂/wk footprint
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Schedule Health
            </span>
            {analytics.conflictCount > 0 ? (
              <AlertOctagon className="h-4 w-4 text-rose-500" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            )}
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {analytics.conflictCount}{" "}
            <span className="text-base font-medium text-slate-500">
              Conflict{analytics.conflictCount === 1 ? "" : "s"}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {analytics.totalRooms} monitored campus rooms &amp; labs
          </p>
        </div>
      </section>

      {/* Active Conflict Resolver Banner */}
      {analytics.conflicts.length > 0 && (
        <section
          aria-label="Schedule Conflicts Detected"
          className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 dark:border-rose-900/60 dark:bg-rose-950/30"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-rose-900 dark:text-rose-200">
                <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                Timetable Collision Detected ({analytics.conflicts.length})
              </h2>
              <p className="mt-0.5 text-xs text-rose-800/90 dark:text-rose-300/90">
                Resolve overlapping room allocations automatically using the constraint-satisfaction solver.
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {analytics.conflicts.map((c) => (
              <div
                key={`${c.bookingA.id}-${c.bookingB.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-white px-4 py-3 text-xs dark:border-rose-900/50 dark:bg-slate-900"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {c.roomName} · {c.bookingA.day} ({c.overlapHours}h overlap)
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    <span className="font-medium">{c.bookingA.title}</span> ({c.bookingA.startHour}:00–
                    {c.bookingA.startHour + c.bookingA.durationHours}:00, {c.bookingA.priority}) vs{" "}
                    <span className="font-medium">{c.bookingB.title}</span> ({c.bookingB.startHour}:00–
                    {c.bookingB.startHour + c.bookingB.durationHours}:00, {c.bookingB.priority})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAutoResolveConflict(
                      c.bookingA.priority === "critical" ||
                        (c.bookingA.priority === "high" && c.bookingB.priority === "normal")
                        ? c.bookingB.id
                        : c.bookingA.id
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Auto-Reallocate Lower Priority
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Charts Row: Hourly Profile + Building Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Hourly Campus Load &amp; Seat Efficiency
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Allocated capacity (slate) vs actual attendees (cyan) &amp; kW load across 08:00–19:00
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" />
                Allocated Seats
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" />
                Actual Attendees
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-12 items-end gap-1.5 h-52 pt-4">
            {analytics.hourlyLoad.map((point) => {
              const allocH = Math.round((point.totalSeatsAllocated / maxHourlySeats) * 100);
              const attH = Math.round((point.totalAttendees / maxHourlySeats) * 100);
              const powerPct = Math.round((point.powerDrawKw / maxHourlyPower) * 100);
              return (
                <div
                  key={point.hour}
                  className="group relative flex h-full flex-col items-center justify-end"
                  title={`${point.label}: ${point.totalAttendees}/${point.totalSeatsAllocated} seats (${point.powerDrawKw} kW)`}
                >
                  <div className="relative flex h-40 w-full items-end justify-center gap-0.5">
                    <div
                      className="w-2.5 rounded-t bg-slate-200 transition-all dark:bg-slate-700"
                      style={{ height: `${Math.max(4, allocH)}%` }}
                    />
                    <div
                      className="w-2.5 rounded-t bg-cyan-500 transition-all"
                      style={{ height: `${Math.max(4, attH)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-[10px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                    {point.hour}h
                  </div>
                  <div
                    className="mt-0.5 h-1 w-full rounded-full bg-amber-400/80"
                    style={{ opacity: Math.max(0.15, powerPct / 100) }}
                  />
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Building Utilization &amp; Waste
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time efficiency across 4 campus zones
              </p>
            </div>
            <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>

          <div className="mt-4 space-y-3.5">
            {analytics.buildingMetrics.map((b) => (
              <div key={b.building} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {b.building}
                  </span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    {b.utilizationPct}% util · {b.weeklyKwh} kWh
                    {b.wastedKwh > 0 && (
                      <span className="ml-1 text-amber-600 dark:text-amber-400">
                        ({b.wastedKwh} wasted)
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      b.utilizationPct >= 70
                        ? "bg-emerald-500"
                        : b.utilizationPct >= 45
                        ? "bg-cyan-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(6, b.utilizationPct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Intelligent Consolidation Engine Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              Intelligent Room Consolidation Proposals ({proposals.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically identifies oversized, energy-intensive allocations and proposes equipment-compatible right-sizing.
            </p>
          </div>

          {proposals.length > 0 && (
            <button
              type="button"
              disabled={isOptimizing}
              onClick={() => onApplyProposals()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isOptimizing ? "Optimizing..." : `Auto-Optimize All (${proposals.length})`}
            </button>
          )}
        </div>

        {proposals.length === 0 ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            All active bookings are right-sized for seat efficiency and energy draw. No wasteful allocations detected!
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {proposals.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {p.bookingTitle}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {p.day} {p.startHour}:00–{p.startHour + p.durationHours}:00 · {p.expectedAttendees} attendees
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      -{p.kwhSavedPerWeek} kWh/wk
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-lg bg-amber-100/80 px-2 py-1 font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                      {p.fromRoom.name} ({p.currentUtilizationPct}%)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="rounded-lg bg-emerald-100/80 px-2 py-1 font-medium text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {p.toRoom.name} ({p.targetUtilizationPct}%)
                    </span>
                  </div>

                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {p.rationale}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-700">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Saves ${p.costSavedPerMonthUsd}/mo · {p.co2SavedKgPerWeek} kg CO₂/wk
                  </span>
                  <button
                    type="button"
                    disabled={isOptimizing}
                    onClick={() => onApplyProposals([p.id])}
                    className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 dark:bg-cyan-600 dark:hover:bg-cyan-500"
                  >
                    Apply Move
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
