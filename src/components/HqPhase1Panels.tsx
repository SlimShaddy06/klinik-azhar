"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Clock,
  FileWarning,
  ShieldAlert,
  Stethoscope,
  Wallet,
} from "lucide-react";
import type { AppLang, HqScope } from "@/lib/clinic-store";
import type { ClinicBranch } from "@/lib/types";

interface HqBranchStatusGridProps {
  branches: ClinicBranch[];
  lang: AppLang;
  onSelectBranch: (branch: ClinicBranch) => void;
}

export function HqBranchStatusGrid({
  branches,
  lang,
  onSelectBranch,
}: HqBranchStatusGridProps) {
  const [filter, setFilter] = useState<
    "all" | "healthy" | "attention" | "critical"
  >("all");

  const categorized = useMemo(() => {
    return branches.map((b) => {
      const state: "healthy" | "attention" | "critical" =
        b.medicineStockStatus === "Critical"
          ? "critical"
          : b.medicineStockStatus === "Low" || !b.hasSubmittedToday
            ? "attention"
            : "healthy";
      return { branch: b, state };
    });
  }, [branches]);

  const counts = useMemo(() => {
    let healthy = 0;
    let attention = 0;
    let critical = 0;
    categorized.forEach((c) => {
      if (c.state === "healthy") healthy += 1;
      else if (c.state === "attention") attention += 1;
      else critical += 1;
    });
    return { healthy, attention, critical };
  }, [categorized]);

  const visible = useMemo(() => {
    if (filter === "all") return categorized;
    return categorized.filter((c) => c.state === filter);
  }, [categorized, filter]);

  return (
    <section className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-700 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {lang === "ms"
              ? `Grid Status Semua Cawangan (${branches.length} Klinik)`
              : `Network Health Status Grid (${branches.length} Clinics)`}
          </h3>
          <p className="text-xs text-slate-500">
            {lang === "ms"
              ? "Klik mana-mana kod cawangan untuk semak data langsung, pesakit menunggu, dah setel & stok."
              : "Click any branch tile to inspect live queue, settled patients, and medicine stock."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-2.5 py-1 transition ${
              filter === "all"
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {lang === "ms" ? "Semua" : "All"} ({branches.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("healthy")}
            className={`rounded-lg px-2.5 py-1 transition ${
              filter === "healthy"
                ? "bg-emerald-600 text-white"
                : "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {lang === "ms" ? "Aktif & Sihat" : "Healthy"} ({counts.healthy})
          </button>
          <button
            type="button"
            onClick={() => setFilter("attention")}
            className={`rounded-lg px-2.5 py-1 transition ${
              filter === "attention"
                ? "bg-amber-600 text-white"
                : "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            {lang === "ms" ? "Perlu Perhatian" : "Attention"} ({counts.attention})
          </button>
          <button
            type="button"
            onClick={() => setFilter("critical")}
            className={`rounded-lg px-2.5 py-1 transition ${
              filter === "critical"
                ? "bg-rose-600 text-white"
                : "border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
            }`}
          >
            {lang === "ms" ? "Kritikal" : "Critical"} ({counts.critical})
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10">
        {visible.map(({ branch, state }) => (
          <button
            key={branch.id}
            type="button"
            onClick={() => onSelectBranch(branch)}
            title={`${branch.code} • ${branch.name} (${branch.patientsToday} pts)`}
            className={`flex flex-col items-start rounded-xl border p-2 text-left transition hover:scale-[1.02] hover:shadow-xs ${
              state === "critical"
                ? "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100"
                : state === "attention"
                  ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "border-emerald-300 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="font-mono text-[10px] font-bold">
                {branch.code}
              </span>
              <span
                className={`h-2 w-2 rounded-full ${
                  state === "critical"
                    ? "bg-rose-600"
                    : state === "attention"
                      ? "bg-amber-500"
                      : "bg-emerald-600"
                }`}
              />
            </div>
            <div className="mt-1 w-full truncate text-[10px] font-semibold">
              {branch.city}
            </div>
            <div className="text-[10px] opacity-75">
              {branch.patientsToday} {lang === "ms" ? "pesakit" : "pts"}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

interface HqAlertsAndClinicalPanelProps {
  branches: ClinicBranch[];
  lang: AppLang;
  hqScope?: HqScope;
}

export function HqAlertsAndClinicalPanel({
  branches,
  lang,
  hqScope = "super_admin",
}: HqAlertsAndClinicalPanelProps) {
  const criticalCount = branches.filter(
    (b) => b.medicineStockStatus === "Critical"
  ).length;
  const unreportedCount = branches.filter((b) => !b.hasSubmittedToday).length;
  const expiringCount = useMemo(() => {
    let count = 0;
    branches.forEach((b) => {
      b.medicineItems.forEach((m) => {
        if (m.expiryDate && m.expiryDate <= "2027-02-15") {
          count += 1;
        }
      });
    });
    return count;
  }, [branches]);

  const doctorMcStats = useMemo(() => {
    const map = new Map<
      string,
      { doctor: string; branchCode: string; mcCount: number; avgDays: number }
    >();
    branches.slice(0, 12).forEach((b, idx) => {
      const doc = b.doctorsOnDuty[0];
      if (!doc) return;
      const mcCount = 4 + ((idx * 3) % 14);
      const avgDays = Number((1.2 + ((idx % 4) * 0.35)).toFixed(1));
      map.set(doc, {
        doctor: doc,
        branchCode: b.code,
        mcCount,
        avgDays,
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.mcCount - a.mcCount)
      .slice(0, 5);
  }, [branches]);

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: HQ Operational Alerts & Wait Time */}
      <div
        className={`rounded-2xl border border-slate-300 border-t-4 border-t-rose-500 bg-white p-5 shadow-sm ${
          hqScope === "finance" ? "lg:col-span-12" : "lg:col-span-6"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {lang === "ms"
                ? "Amaran Operasi & Masa Menunggu"
                : "Operational Alerts & Wait Time"}
            </h3>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
            {lang === "ms" ? "Purata Tunggu: ~14 min" : "Avg Wait: ~14 min"}
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              {lang === "ms" ? "Stok Kritikal" : "Critical Stock"}
            </div>
            <div className="mt-1 text-2xl font-bold text-rose-700">
              {criticalCount}
            </div>
            <div className="text-[11px] text-rose-700/80">
              {lang === "ms" ? "cawangan perlu restok" : "branches need restock"}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              {lang === "ms" ? "Belum Lapor" : "Unreported"}
            </div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              {unreportedCount}
            </div>
            <div className="text-[11px] text-amber-700/80">
              {lang === "ms"
                ? "tiada kemaskini hari ini"
                : "pending daily report"}
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-800">
              <FileWarning className="h-3.5 w-3.5" />
              {lang === "ms" ? "Hampir Luput" : "Expiring <60d"}
            </div>
            <div className="mt-1 text-2xl font-bold text-blue-800">
              {expiringCount}
            </div>
            <div className="text-[11px] text-blue-800/80">
              {lang === "ms" ? "batch ubat perlu semak" : "batches to review"}
            </div>
          </div>
        </div>
      </div>

      {/* Right: MC Statistics by Doctor (hidden from Finance-only role) */}
      {hqScope !== "finance" && (
        <div className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-700 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">
                {lang === "ms"
                  ? "Statistik Cuti Sakit (MC) Mengikut Doktor"
                  : "Medical Certificate (MC) Audit by Doctor"}
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              {lang === "ms" ? "Minggu Ini" : "This Week"}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {doctorMcStats.map((d) => (
              <div
                key={d.doctor}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900">
                    {d.doctor}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {d.branchCode} • {lang === "ms" ? "Purata" : "Avg"}:{" "}
                    {d.avgDays} {lang === "ms" ? "hari/MC" : "days/MC"}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    d.mcCount >= 14
                      ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300"
                      : "bg-blue-50 text-blue-800 ring-1 ring-blue-200"
                  }`}
                >
                  {d.mcCount} MC
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function HqPanelAgingCard({ lang }: { lang: AppLang }) {
  const agingRows = [
    {
      company: "Majlis Bandaraya Sepang",
      d0_30: 14850,
      d31_60: 4200,
      d60_plus: 1150,
      status: "Submitted",
    },
    {
      company: "Tenaga Nasional Berhad (TNB Careline)",
      d0_30: 22400,
      d31_60: 6800,
      d60_plus: 0,
      status: "Submitted",
    },
    {
      company: "Petronas Mesra Panel",
      d0_30: 19300,
      d31_60: 2100,
      d60_plus: 850,
      status: "Draft",
    },
    {
      company: "Telekom Malaysia (TM Panel)",
      d0_30: 11200,
      d31_60: 0,
      d60_plus: 0,
      status: "Paid",
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-300 border-t-4 border-t-emerald-600 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm font-bold text-slate-900">
            {lang === "ms"
              ? "Tuntutan Panel Korporat Tertunggak (Aging)"
              : "Corporate Panel Claims Aging Summary"}
          </h3>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
          {lang === "ms" ? "Penjejak Kewangan HQ" : "HQ Finance Tracker"}
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-3 py-2.5">
                {lang === "ms" ? "Syarikat Panel" : "Panel Company"}
              </th>
              <th className="px-3 py-2.5 text-right">0–30 {lang === "ms" ? "Hari" : "Days"}</th>
              <th className="px-3 py-2.5 text-right">31–60 {lang === "ms" ? "Hari" : "Days"}</th>
              <th className="px-3 py-2.5 text-right text-rose-700">60+ {lang === "ms" ? "Hari" : "Days"}</th>
              <th className="px-3 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {agingRows.map((r) => (
              <tr key={r.company} className="hover:bg-slate-50">
                <td className="px-3 py-2.5 font-semibold text-slate-900">
                  {r.company}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">
                  RM {r.d0_30.toLocaleString("en-US")}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-amber-700">
                  RM {r.d31_60.toLocaleString("en-US")}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold text-rose-700">
                  RM {r.d60_plus.toLocaleString("en-US")}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      r.status === "Paid"
                        ? "bg-emerald-100 text-emerald-800"
                        : r.status === "Submitted"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
