import React from "react";

interface PanelCardProps {
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

export function PanelCard({
  children,
  className = "",
  ariaLabel,
}: PanelCardProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      {children}
    </section>
  );
}

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  subtext: string;
  icon: React.ReactNode;
  valueClassName?: string;
}

export function KpiCard({
  label,
  value,
  subtext,
  icon,
  valueClassName = "text-slate-900 dark:text-white",
}: KpiCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {icon}
      </div>
      <p className={`mt-2 text-3xl font-bold tabular-nums ${valueClassName}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {subtext}
      </p>
    </div>
  );
}
