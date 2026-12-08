"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Plus, Search, Trash2 } from "lucide-react";
import type {
  Booking,
  BuildingId,
  DayOfWeek,
  Room,
} from "@/lib/types";

interface ScheduleGridPanelProps {
  rooms: Room[];
  bookings: Booking[];
  onDeleteBooking: (bookingId: string) => void;
  onQuickCreateAtSlot: (day: DayOfWeek, startHour: number) => void;
}

const DAYS: DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

const CATEGORY_STYLES: Record<Booking["category"], string> = {
  "Academic Class":
    "border-cyan-200 bg-cyan-50/90 text-cyan-950 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-100",
  "Lab Session":
    "border-indigo-200 bg-indigo-50/90 text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-100",
  Exam: "border-rose-300 bg-rose-50/90 text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-100",
  "Student Club":
    "border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100",
  "Placement Drive":
    "border-emerald-200 bg-emerald-50/90 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100",
};

export function ScheduleGridPanel({
  rooms,
  bookings,
  onDeleteBooking,
  onQuickCreateAtSlot,
}: ScheduleGridPanelProps) {
  const [selectedDay, setSelectedDay] = useState<DayOfWeek | "All">("All");
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingId | "All">("All");
  const [query, setQuery] = useState("");

  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  const filteredBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (selectedDay !== "All" && b.day !== selectedDay) return false;
        const room = roomMap.get(b.roomId);
        if (selectedBuilding !== "All" && room?.building !== selectedBuilding) {
          return false;
        }
        if (
          q &&
          !b.title.toLowerCase().includes(q) &&
          !b.organizer.toLowerCase().includes(q) &&
          !(room?.name.toLowerCase().includes(q) ?? false)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
        if (dayDiff !== 0) return dayDiff;
        return a.startHour - b.startHour;
      });
  }, [bookings, selectedDay, selectedBuilding, query, roomMap]);

  const visibleDays = selectedDay === "All" ? DAYS : [selectedDay];

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <label htmlFor="schedule-search" className="sr-only">
              Search sessions, rooms, or organizers
            </label>
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <input
              id="schedule-search"
              type="text"
              placeholder="Filter course, room, organizer..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter by day"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value as DayOfWeek | "All")}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="All">All Days (Mon–Fri)</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by building"
            value={selectedBuilding}
            onChange={(e) =>
              setSelectedBuilding(e.target.value as BuildingId | "All")
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="All">All Buildings</option>
            <option value="Turing Block">Turing Block</option>
            <option value="Newton Science Wing">Newton Science Wing</option>
            <option value="Main Academic Complex">Main Academic Complex</option>
            <option value="Student Innovation Hub">Student Innovation Hub</option>
          </select>
        </div>

        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Showing {filteredBookings.length} of {bookings.length} scheduled sessions
        </div>
      </div>

      {/* Interactive Timetable Columns */}
      <div className="grid gap-4 md:grid-cols-5">
        {visibleDays.map((day) => {
          const dayBookings = filteredBookings.filter((b) => b.day === day);
          return (
            <div
              key={day}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <Calendar className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  {day}
                </h3>
                <button
                  type="button"
                  onClick={() => onQuickCreateAtSlot(day, 10)}
                  className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:bg-cyan-600 hover:text-white dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Add
                </button>
              </div>

              <div className="mt-3 space-y-2.5">
                {dayBookings.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No matching sessions
                  </p>
                ) : (
                  dayBookings.map((b) => {
                    const room = roomMap.get(b.roomId);
                    const utilPct = room
                      ? Math.round((b.expectedAttendees / room.capacity) * 100)
                      : 0;
                    return (
                      <div
                        key={b.id}
                        className={`rounded-xl border p-2.5 text-xs transition ${
                          b.status === "conflict"
                            ? "border-rose-400 bg-rose-50 text-rose-950 ring-1 ring-rose-400 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-100"
                            : CATEGORY_STYLES[b.category]
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="font-bold leading-snug">{b.title}</span>
                          <button
                            type="button"
                            onClick={() => onDeleteBooking(b.id)}
                            aria-label={`Remove ${b.title}`}
                            className="rounded p-0.5 text-slate-400 hover:bg-white/60 hover:text-rose-600 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="mt-1 text-[11px] opacity-85">
                          {String(b.startHour).padStart(2, "0")}:00–
                          {String(b.startHour + b.durationHours).padStart(2, "0")}:00 ·{" "}
                          {room?.name ?? b.roomId}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] font-semibold">
                          <span>
                            {b.expectedAttendees}/{room?.capacity ?? "?"} seats ({utilPct}%)
                          </span>
                          {b.status === "conflict" && (
                            <span className="rounded bg-rose-600 px-1.5 py-0.5 text-white">
                              CONFLICT
                            </span>
                          )}
                          {b.status === "optimized" && (
                            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-white">
                              OPTIMIZED
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Hour Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="font-semibold text-slate-700 dark:text-slate-300">
          Quick Slot Launcher (Click any hour to launch Smart Allocator):
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {HOURS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() =>
                onQuickCreateAtSlot(selectedDay === "All" ? "Wed" : selectedDay, h)
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 transition hover:border-cyan-500 hover:bg-cyan-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {String(h).padStart(2, "0")}:00
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
