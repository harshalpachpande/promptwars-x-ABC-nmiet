"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Leaf,
  Sliders,
  TrendingDown,
} from "lucide-react";
import type {
  Booking,
  Room,
  SimulationParams,
  SimulationResult,
} from "@/lib/types";

interface SimulatorPanelProps {
  rooms: Room[];
  bookings: Booking[];
}

const DEFAULT_PARAMS: SimulationParams = {
  demandSurgePct: 15,
  energyTariffPerKwh: 0.16,
  consolidationEnabled: true,
  maxTargetUtilizationPct: 92,
  hvacEcoModePct: 18,
};

export function SimulatorPanel({ rooms, bookings }: SimulatorPanelProps) {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ params, bookings, rooms }),
        });
        if (res.ok && active) {
          const data = (await res.json()) as SimulationResult;
          setResult(data);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = setTimeout(run, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [params, bookings, rooms]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Controls */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Sliders className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            &ldquo;What-If&rdquo; Campus Load &amp; Tariff Simulator
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Stress-test campus room capacity, energy cost, and CO₂ impact under surge scenarios.
          </p>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              setParams({
                demandSurgePct: 35,
                energyTariffPerKwh: 0.16,
                consolidationEnabled: true,
                maxTargetUtilizationPct: 90,
                hvacEcoModePct: 12,
              })
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Midterm Surge (+35%)
          </button>
          <button
            type="button"
            onClick={() =>
              setParams({
                demandSurgePct: 0,
                energyTariffPerKwh: 0.18,
                consolidationEnabled: true,
                maxTargetUtilizationPct: 95,
                hvacEcoModePct: 30,
              })
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Green Campus Net-Zero
          </button>
          <button
            type="button"
            onClick={() =>
              setParams({
                demandSurgePct: 10,
                energyTariffPerKwh: 0.32,
                consolidationEnabled: true,
                maxTargetUtilizationPct: 92,
                hvacEcoModePct: 22,
              })
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Peak Tariff Spike ($0.32/kWh)
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="sim-surge">Attendance / Event Demand Shift</label>
              <span className="tabular-nums text-cyan-600 dark:text-cyan-400">
                {params.demandSurgePct > 0 ? "+" : ""}
                {params.demandSurgePct}%
              </span>
            </div>
            <input
              id="sim-surge"
              type="range"
              min={-20}
              max={60}
              step={5}
              value={params.demandSurgePct}
              aria-valuetext={`${params.demandSurgePct > 0 ? "+" : ""}${params.demandSurgePct} percent`}
              onChange={(e) =>
                setParams({ ...params, demandSurgePct: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-cyan-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="sim-tariff">Electricity Tariff ($/kWh)</label>
              <span className="tabular-nums text-cyan-600 dark:text-cyan-400">
                ${params.energyTariffPerKwh.toFixed(2)}/kWh
              </span>
            </div>
            <input
              id="sim-tariff"
              type="range"
              min={0.08}
              max={0.4}
              step={0.02}
              value={params.energyTariffPerKwh}
              aria-valuetext={`$${params.energyTariffPerKwh.toFixed(2)} per kilowatt hour`}
              onChange={(e) =>
                setParams({
                  ...params,
                  energyTariffPerKwh: Number(e.target.value),
                })
              }
              className="mt-1.5 w-full accent-cyan-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="sim-cap">Target Max Occupancy Cap</label>
              <span className="tabular-nums text-cyan-600 dark:text-cyan-400">
                {params.maxTargetUtilizationPct}%
              </span>
            </div>
            <input
              id="sim-cap"
              type="range"
              min={70}
              max={100}
              step={2}
              value={params.maxTargetUtilizationPct}
              aria-valuetext={`${params.maxTargetUtilizationPct} percent occupancy cap`}
              onChange={(e) =>
                setParams({
                  ...params,
                  maxTargetUtilizationPct: Number(e.target.value),
                })
              }
              className="mt-1.5 w-full accent-cyan-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="sim-eco">Zone HVAC Eco-Setback</label>
              <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                {params.hvacEcoModePct}%
              </span>
            </div>
            <input
              id="sim-eco"
              type="range"
              min={0}
              max={35}
              step={5}
              value={params.hvacEcoModePct}
              aria-valuetext={`${params.hvacEcoModePct} percent HVAC setback`}
              onChange={(e) =>
                setParams({ ...params, hvacEcoModePct: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-emerald-600"
            />
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800">
            <span>Enable Automated Room Consolidation</span>
            <input
              type="checkbox"
              checked={params.consolidationEnabled}
              onChange={(e) =>
                setParams({ ...params, consolidationEnabled: e.target.checked })
              }
              className="h-4 w-4 rounded accent-emerald-600"
            />
          </label>
        </div>
      </section>

      {/* Output */}
      <section className="space-y-4 lg:col-span-7">
        {result && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-[11px] font-semibold uppercase text-slate-500">
                  Projected Monthly Savings
                </span>
                <p
                  className={`mt-1.5 text-2xl font-bold tabular-nums ${
                    result.deltas.monthlyCostSavingsUsd >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {result.deltas.monthlyCostSavingsUsd >= 0 ? "+" : ""}$
                  {result.deltas.monthlyCostSavingsUsd.toFixed(2)}/mo
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  ${result.deltas.annualCostSavingsUsd.toFixed(0)}/yr annualized
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-[11px] font-semibold uppercase text-slate-500">
                  CO₂ Impact / Week
                </span>
                <p className="mt-1.5 flex items-center gap-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  <Leaf className="h-5 w-5" aria-hidden="true" />
                  {result.deltas.weeklyCo2SavedKg >= 0 ? "-" : "+"}
                  {Math.abs(result.deltas.weeklyCo2SavedKg)} kg
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {loading ? "Updating..." : "Real-time EPA 0.42 kg/kWh factor"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-[11px] font-semibold uppercase text-slate-500">
                  Simulated Utilization
                </span>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
                  {result.simulated.avgUtilizationPct}%
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {result.deltas.utilizationGainPct >= 0 ? "+" : ""}
                  {result.deltas.utilizationGainPct}% vs baseline ({result.baseline.avgUtilizationPct}%)
                </p>
              </div>
            </div>

            {/* Baseline vs Simulated Comparison */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <TrendingDown className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                Baseline vs. Simulated Scenario Comparison
              </h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 font-semibold">Metric</th>
                      <th className="py-2 font-semibold">Baseline</th>
                      <th className="py-2 font-semibold">Simulated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                    <tr>
                      <td className="py-2.5 font-medium">Weekly Energy Draw</td>
                      <td className="py-2.5">{result.baseline.weeklyKwh} kWh</td>
                      <td className="py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        {result.simulated.weeklyKwh} kWh
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Monthly Electricity Spend</td>
                      <td className="py-2.5">${result.baseline.monthlyCostUsd.toFixed(2)}</td>
                      <td className="py-2.5 font-semibold">
                        ${result.simulated.monthlyCostUsd.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Peak Grid Power Draw</td>
                      <td className="py-2.5">{result.baseline.peakPowerKw} kW</td>
                      <td className="py-2.5 font-semibold">{result.simulated.peakPowerKw} kW</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Overcapacity Threshold Alerts</td>
                      <td className="py-2.5">{result.baseline.overcapacityAlerts}</td>
                      <td
                        className={`py-2.5 font-semibold ${
                          result.simulated.overcapacityAlerts > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {result.simulated.overcapacityAlerts}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottlenecks & Insights */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  Capacity Bottlenecks ({result.bottlenecks.length})
                </h4>
                {result.bottlenecks.length === 0 ? (
                  <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                    Zero rooms exceed your {params.maxTargetUtilizationPct}% occupancy threshold.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {result.bottlenecks.map((b) => (
                      <li key={b} className="rounded-lg bg-amber-50/70 p-2 dark:bg-amber-950/30">
                        {b}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  Simulation Insights
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {result.recommendations.map((rec) => (
                    <li key={rec} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
