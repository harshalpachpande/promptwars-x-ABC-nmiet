"use client";

import React from "react";
import {
  Activity,
  AlertTriangle,
  Download,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
} from "lucide-react";
import type { UserRole } from "@/lib/types";

interface NavbarProps {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  conflictCount: number;
  criticalTicketsCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onResetData: () => void;
}

const ROLES: UserRole[] = [
  "Operations Director",
  "Academic Scheduler",
  "Student / Club Lead",
];

export function Navbar({
  role,
  onRoleChange,
  conflictCount,
  criticalTicketsCount,
  darkMode,
  onToggleDarkMode,
  onExportJson,
  onExportCsv,
  onResetData,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-600 text-white shadow-sm">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                CampusGrid
              </h1>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Smart Ecosystem
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Space Allocation, Energy Consolidation &amp; Triage Intelligence
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {conflictCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {conflictCount} Conflict{conflictCount > 1 ? "s" : ""}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Conflict-Free
            </span>
          )}

          {criticalTicketsCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              {criticalTicketsCount} Critical SLA
            </span>
          )}

          <label className="sr-only" htmlFor="role-select">
            Active Campus Role
          </label>
          <select
            id="role-select"
            value={role}
            onChange={(e) => onRoleChange(e.target.value as UserRole)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                View: {r}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Export schedule as CSV"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Export full state as JSON"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>

          <button
            type="button"
            onClick={onResetData}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Reset to default campus dataset"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
