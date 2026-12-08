"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import type {
  Booking,
  MaintenanceTicket,
  MaintenanceTicketInput,
  Room,
  TicketStatus,
  UrgencyLevel,
} from "@/lib/types";

interface TriagePanelProps {
  rooms: Room[];
  bookings: Booking[];
  tickets: MaintenanceTicket[];
  onAddTicket: (ticket: MaintenanceTicket) => void;
  onUpdateStatus: (ticketId: string, status: TicketStatus) => void;
}

const URGENCY_STYLES: Record<UrgencyLevel, string> = {
  Critical:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  High: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  Medium:
    "bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-900",
  Low: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export function TriagePanel({
  rooms,
  bookings,
  tickets,
  onAddTicket,
  onUpdateStatus,
}: TriagePanelProps) {
  const [form, setForm] = useState<MaintenanceTicketInput>({
    title: "",
    description: "",
    roomId: rooms[0]?.id ?? "TB-201",
    reporterName: "Priya Menon",
    reporterRole: "Faculty",
    affectedStudents: 45,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sortedTickets = [...tickets].sort((a, b) => {
    if (a.status === "Resolved" && b.status !== "Resolved") return 1;
    if (a.status !== "Resolved" && b.status === "Resolved") return -1;
    return b.priorityScore - a.priorityScore;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: form, bookings, rooms }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to triage ticket");
      } else {
        onAddTicket(data.ticket as MaintenanceTicket);
        setForm((prev) => ({ ...prev, title: "", description: "" }));
      }
    } catch {
      setError("Network error while submitting triage request");
    } finally {
      setSubmitting(false);
    }
  };

  const applySample = (preset: "power" | "projector" | "desk") => {
    if (preset === "power") {
      setForm({
        title: "Electrical spark near UPS panel",
        description:
          "Breaker tripped with burning smell near lab power distribution board.",
        roomId: "TB-201",
        reporterName: "Dr. R. Kulkarni",
        reporterRole: "Faculty",
        affectedStudents: 48,
      });
    } else if (preset === "projector") {
      setForm({
        title: "4K Projector lamp blown before exam",
        description:
          "Main screen projector offline and HDMI switcher unresponsive.",
        roomId: "MA-100",
        reporterName: "Exam Controller",
        reporterRole: "Staff",
        affectedStudents: 190,
      });
    } else {
      setForm({
        title: "Whiteboard marker tray loose",
        description: "Mounting bracket needs tightening on side wall.",
        roomId: "IH-206",
        reporterName: "Rohan K.",
        reporterRole: "Student",
        affectedStudents: 15,
      });
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
      >
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Wrench className="h-4 w-4 text-amber-500" aria-hidden="true" />
            Automated Maintenance &amp; SLA Triage
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            NLP keyword analysis + live exam/schedule context automatically scores urgency, assigns SLA hours, and routes to the right team.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">Quick examples:</span>
          <button
            type="button"
            onClick={() => applySample("power")}
            className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
          >
            Lab Electrical Hazard
          </button>
          <button
            type="button"
            onClick={() => applySample("projector")}
            className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
          >
            Exam Hall AV Outage
          </button>
          <button
            type="button"
            onClick={() => applySample("desk")}
            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            Minor Fixture
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="tk-room">
              Campus Room / Lab
            </label>
            <select
              id="tk-room"
              value={form.roomId}
              onChange={(e) => setForm({ ...form, roomId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.building})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="tk-title">
              Issue Summary
            </label>
            <input
              id="tk-title"
              type="text"
              required
              minLength={3}
              placeholder="e.g., HVAC cooling failure in GPU lab"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="tk-desc">
              Detailed Description
            </label>
            <textarea
              id="tk-desc"
              rows={3}
              required
              minLength={5}
              placeholder="Describe symptoms, safety risks, or equipment impacted..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="tk-rep">
                Reporter
              </label>
              <input
                id="tk-rep"
                type="text"
                required
                value={form.reporterName}
                onChange={(e) =>
                  setForm({ ...form, reporterName: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="tk-role">
                Role
              </label>
              <select
                id="tk-role"
                value={form.reporterRole}
                onChange={(e) =>
                  setForm({ ...form, reporterRole: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Faculty">Faculty</option>
                <option value="Staff">Staff</option>
                <option value="Student">Student</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="tk-aff">
                Impacted
              </label>
              <input
                id="tk-aff"
                type="number"
                min={1}
                max={1000}
                required
                value={form.affectedStudents}
                onChange={(e) =>
                  setForm({
                    ...form,
                    affectedStudents: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-cyan-600 dark:hover:bg-cyan-500"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {submitting ? "Triaging..." : "Submit & Auto-Triage"}
        </button>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
      </form>

      {/* Queue */}
      <div className="space-y-3 lg:col-span-7">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Prioritized Dispatch Queue ({tickets.filter((t) => t.status !== "Resolved").length} Active)
          </h3>
          <span className="text-xs text-slate-500">Sorted by dynamic Priority Score</span>
        </div>

        {sortedTickets.map((t) => {
          const roomName =
            rooms.find((r) => r.id === t.roomId)?.name ?? t.roomId;
          return (
            <div
              key={t.id}
              className={`rounded-2xl border p-4 transition ${
                t.status === "Resolved"
                  ? "border-slate-200 bg-slate-50/70 opacity-65 dark:border-slate-800 dark:bg-slate-900/40"
                  : "border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-400">
                      {t.id}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {t.title}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        URGENCY_STYLES[t.urgencyLevel]
                      }`}
                    >
                      {t.urgencyLevel} · {t.priorityScore}/100
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {t.description}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {(["Open", "In Progress", "Resolved"] as TicketStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateStatus(t.id, st)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          t.status === st
                            ? st === "Resolved"
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-900 text-white dark:bg-cyan-600"
                            : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                  <ShieldAlert className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  {t.category} → {t.assignedTeam}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  SLA: {t.slaHours}h
                </span>
                <span>
                  {roomName} · {t.affectedStudents} students impacted · {t.reporterName}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {t.triageReasons.map((reason) => (
                  <span
                    key={reason}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" aria-hidden="true" />
                    {reason}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
