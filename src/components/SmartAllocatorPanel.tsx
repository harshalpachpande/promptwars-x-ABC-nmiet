"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Cpu,
  PlusCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  AllocationRequest,
  AllocationResult,
  Booking,
  BookingCategory,
  BuildingId,
  DayOfWeek,
  EquipmentTag,
  Room,
  UserRole,
} from "@/lib/types";

interface SmartAllocatorPanelProps {
  rooms: Room[];
  bookings: Booking[];
  role?: UserRole;
  prefillSlot?: { day: DayOfWeek; startHour: number } | null;
  onAddBooking: (booking: Booking) => void;
}

const DAYS: DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const CATEGORIES: BookingCategory[] = [
  "Academic Class",
  "Lab Session",
  "Exam",
  "Student Club",
  "Placement Drive",
];
const BUILDINGS: (BuildingId | "Any")[] = [
  "Any",
  "Turing Block",
  "Newton Science Wing",
  "Main Academic Complex",
  "Student Innovation Hub",
];
const EQUIPMENT_OPTIONS: EquipmentTag[] = [
  "4K Projector",
  "GPU Workstations",
  "Audio PA System",
  "Oscilloscopes",
  "Smart Whiteboard",
  "Video Conferencing",
  "High-Speed Fiber",
];

export function SmartAllocatorPanel({
  rooms,
  bookings,
  role = "Operations Director",
  prefillSlot,
  onAddBooking,
}: SmartAllocatorPanelProps) {
  const [request, setRequest] = useState<AllocationRequest>({
    title: "Generative AI Workshop",
    organizer: "Prof. N. Rao",
    department: "Computer Science",
    category: "Lab Session",
    day: "Wed",
    startHour: 14,
    durationHours: 2,
    expectedAttendees: 34,
    requiredEquipment: ["GPU Workstations", "4K Projector"],
    requiresAccessibility: true,
    preferredBuilding: "Any",
    priority: "high",
  });

  const [result, setResult] = useState<AllocationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookedRoomMsg, setBookedRoomMsg] = useState<string | null>(null);

  useEffect(() => {
    if (prefillSlot) {
      setRequest((prev) => ({
        ...prev,
        day: prefillSlot.day,
        startHour: prefillSlot.startHour,
      }));
    }
  }, [prefillSlot]);

  const toggleEquipment = (tag: EquipmentTag) => {
    setRequest((prev) => ({
      ...prev,
      requiredEquipment: prev.requiredEquipment.includes(tag)
        ? prev.requiredEquipment.filter((t) => t !== tag)
        : [...prev.requiredEquipment, tag],
    }));
  };

  const runAllocator = async (e?: React.FormEvent, overrideReq?: AllocationRequest) => {
    if (e) e.preventDefault();
    const targetReq = overrideReq ?? request;
    setLoading(true);
    setError(null);
    setBookedRoomMsg(null);
    try {
      const res = await fetch("/api/allocate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-campusgrid-role": role,
        },
        body: JSON.stringify({
          request: targetReq,
          bookings,
          rooms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Allocation request failed");
      } else {
        setResult(data as AllocationResult);
      }
    } catch {
      setError("Network error communicating with allocation solver");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmBooking = (roomId: string, roomName: string) => {
    const newBooking: Booking = {
      id: `BK-${Math.floor(1100 + Math.random() * 8900)}`,
      title: request.title,
      organizer: request.organizer,
      department: request.department,
      category: request.category,
      roomId,
      day: request.day,
      startHour: request.startHour,
      durationHours: request.durationHours,
      expectedAttendees: request.expectedAttendees,
      requiredEquipment: request.requiredEquipment,
      requiresAccessibility: request.requiresAccessibility,
      priority: request.priority,
      status: "confirmed",
    };
    onAddBooking(newBooking);
    setBookedRoomMsg(
      `Booked "${request.title}" in ${roomName} (${request.day} ${request.startHour}:00–${request.startHour + request.durationHours}:00).`
    );
    setResult(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Form */}
      <form
        onSubmit={(e) => runAllocator(e)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
      >
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Cpu className="h-4 w-4 text-cyan-500" aria-hidden="true" />
            Smart Constraint-Satisfaction Allocator
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Scores every campus room on capacity fit, kWh/seat efficiency, equipment match, and wing consolidation.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-title">
              Session / Event Title
            </label>
            <input
              id="alloc-title"
              type="text"
              required
              minLength={2}
              value={request.title}
              onChange={(e) => setRequest({ ...request, title: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-org">
              Organizer
            </label>
            <input
              id="alloc-org"
              type="text"
              required
              value={request.organizer}
              onChange={(e) => setRequest({ ...request, organizer: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-dept">
              Department
            </label>
            <input
              id="alloc-dept"
              type="text"
              required
              value={request.department}
              onChange={(e) => setRequest({ ...request, department: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-cat">
              Session Type
            </label>
            <select
              id="alloc-cat"
              value={request.category}
              onChange={(e) =>
                setRequest({ ...request, category: e.target.value as BookingCategory })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-att">
              Expected Attendees
            </label>
            <input
              id="alloc-att"
              type="number"
              min={1}
              max={240}
              required
              value={request.expectedAttendees}
              onChange={(e) =>
                setRequest({
                  ...request,
                  expectedAttendees: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-day">
              Day
            </label>
            <select
              id="alloc-day"
              value={request.day}
              onChange={(e) =>
                setRequest({ ...request, day: e.target.value as DayOfWeek })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-hour">
                Start
              </label>
              <select
                id="alloc-hour"
                value={request.startHour}
                onChange={(e) =>
                  setRequest({ ...request, startHour: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {Array.from({ length: 12 }, (_, i) => i + 8).map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-dur">
                Hours
              </label>
              <select
                id="alloc-dur"
                value={request.durationHours}
                onChange={(e) =>
                  setRequest({ ...request, durationHours: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {[1, 2, 3, 4].map((d) => (
                  <option key={d} value={d}>
                    {d}h
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-bldg">
              Preferred Building
            </label>
            <select
              id="alloc-bldg"
              value={request.preferredBuilding ?? "Any"}
              onChange={(e) =>
                setRequest({
                  ...request,
                  preferredBuilding: e.target.value as BuildingId | "Any",
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {BUILDINGS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="alloc-prio">
              Priority Level
            </label>
            <select
              id="alloc-prio"
              value={request.priority}
              onChange={(e) =>
                setRequest({
                  ...request,
                  priority: e.target.value as "critical" | "high" | "normal",
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="critical">Critical (Exam / Placement)</option>
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Required Equipment
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {EQUIPMENT_OPTIONS.map((tag) => {
              const active = request.requiredEquipment.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleEquipment(tag)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "bg-cyan-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={request.requiresAccessibility}
            onChange={(e) =>
              setRequest({ ...request, requiresAccessibility: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
          />
          Require wheelchair-accessible room
        </label>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-cyan-600 dark:hover:bg-cyan-500"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {loading ? "Running Solver..." : "Find Optimal Room"}
        </button>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {bookedRoomMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {bookedRoomMsg}
          </div>
        )}
      </form>

      {/* Right Results */}
      <div className="space-y-4 lg:col-span-7">
        {!result ? (
          <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <Sparkles className="h-8 w-8 text-cyan-500" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
              Ready to Evaluate 13 Campus Spaces
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Configure your session requirements on the left and run the solver to view ranked recommendations, energy impact, and constraint explanations.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {result.alternativeSlots.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                <h3 className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  No free room at {request.day} {request.startHour}:00 — Conflict-Free Alternatives Found:
                </h3>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {result.alternativeSlots.map((alt) => (
                    <button
                      key={`${alt.room.id}-${alt.day}-${alt.startHour}`}
                      type="button"
                      onClick={() => {
                        const updated = {
                          ...request,
                          day: alt.day,
                          startHour: alt.startHour,
                        };
                        setRequest(updated);
                        runAllocator(undefined, updated);
                      }}
                      className="flex items-center justify-between rounded-xl border border-amber-200 bg-white px-3 py-2 text-left text-xs transition hover:border-cyan-500 dark:border-amber-900/50 dark:bg-slate-900"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {alt.day} {String(alt.startHour).padStart(2, "0")}:00 · {alt.room.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {alt.utilizationPct}% fit · Score {alt.totalScore}/100
                        </div>
                      </div>
                      <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                        Try →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Ranked Room Candidates ({result.recommendations.filter((r) => r.eligible).length} Eligible)
              </h3>
              {result.recommendations.map((rec, idx) => (
                <div
                  key={rec.room.id}
                  className={`rounded-2xl border p-4 transition ${
                    rec.eligible
                      ? idx === 0
                        ? "border-emerald-300 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20"
                        : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                      : "border-slate-200/70 bg-slate-50/60 opacity-75 dark:border-slate-800/60 dark:bg-slate-900/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {rec.room.name}
                        </span>
                        {idx === 0 && rec.eligible && (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            Optimal Pick
                          </span>
                        )}
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {rec.room.building}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {rec.room.capacity} seats · {rec.room.basePowerKw} kW ({rec.estimatedKwh} kWh est.) ·{" "}
                        {rec.room.equipment.join(", ")}
                      </p>
                    </div>

                    {rec.eligible ? (
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                            {rec.totalScore}/100
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {rec.utilizationPct}% seat fill
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleConfirmBooking(rec.room.id, rec.room.name)
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 dark:bg-cyan-600 dark:hover:bg-cyan-500"
                        >
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Book
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Ineligible
                      </span>
                    )}
                  </div>

                  {rec.eligible ? (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:grid-cols-4">
                      <div>Capacity Fit: {rec.breakdown.capacityFitScore}/45</div>
                      <div>Energy Score: {rec.breakdown.energyEfficiencyScore}/30</div>
                      <div>Wing Sync: {rec.breakdown.wingConsolidationScore}/15</div>
                      <div>Bldg Bonus: {rec.breakdown.buildingPreferenceBonus}/10</div>
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rec.disqualifiers.map((d) => (
                        <span
                          key={d}
                          className="rounded-md bg-rose-100/70 px-2 py-0.5 text-[11px] text-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
