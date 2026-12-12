"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  Pill,
  Search,
  Stethoscope,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  readStoredConsultations,
  readStoredLogs,
  readStoredPanelVisits,
  readStoredPatientQueue,
  readStoredStockMovements,
  type AppLang,
  type StockMovementRecord,
} from "@/lib/clinic-store";
import { STOCK_STATUS_LABEL } from "@/lib/i18n";
import type {
  ClinicBranch,
  ConsultationRecord,
  PanelVisitRecord,
  PatientQueueItem,
  StockStatus,
  UpdateLogEntry,
} from "@/lib/types";

interface BranchLiveModalProps {
  branch: ClinicBranch | null;
  lang: AppLang;
  onClose: () => void;
}

const STOCK_BADGE: Record<StockStatus, string> = {
  Sufficient: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  Low: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
  Critical: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
};

export default function BranchLiveModal({
  branch,
  lang,
  onClose,
}: BranchLiveModalProps) {
  const [selectedDate, setSelectedDate] = useState("");
  const [todayDate, setTodayDate] = useState("");
  const [activeTab, setActiveTab] = useState<"patients" | "stock" | "logs">(
    "patients"
  );
  const [medSearch, setMedSearch] = useState("");

  const [queue, setQueue] = useState<PatientQueueItem[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [panelVisits, setPanelVisits] = useState<PanelVisitRecord[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovementRecord[]>(
    []
  );
  const [logs, setLogs] = useState<UpdateLogEntry[]>([]);

  useEffect(() => {
    if (!branch) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const today = new Date().toISOString().slice(0, 10);
      setTodayDate(today);
      setSelectedDate((prev) => prev || today);
      setActiveTab("patients");
      setMedSearch("");

      setQueue(readStoredPatientQueue(branch.id));
      setConsultations(readStoredConsultations(branch.id));
      setPanelVisits(readStoredPanelVisits(branch.id));
      setStockMovements(
        readStoredStockMovements().filter((m) => m.branchId === branch.id)
      );
      setLogs(
        readStoredLogs([branch]).filter((l) => l.branchId === branch.id)
      );
    });
    return () => {
      active = false;
    };
  }, [branch]);

  const isToday = !selectedDate || selectedDate === todayDate;

  const formattedSelectedDate = useMemo(() => {
    if (!selectedDate) return "";
    const parsed = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return selectedDate;
    return parsed.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }, [selectedDate]);

  const waitingCount = useMemo(
    () =>
      isToday ? queue.filter((q) => q.status === "waiting_doctor").length : 0,
    [isToday, queue]
  );

  const readyDispenseCount = useMemo(
    () =>
      isToday ? queue.filter((q) => q.status === "ready_dispense").length : 0,
    [isToday, queue]
  );

  const filteredPanelVisits = useMemo(
    () =>
      selectedDate
        ? panelVisits.filter((pv) => pv.visitDate === selectedDate)
        : panelVisits,
    [panelVisits, selectedDate]
  );

  const settledCount = useMemo(() => {
    if (isToday) {
      const queueCompleted = queue.filter(
        (q) => q.status === "completed"
      ).length;
      return Math.max(
        branch?.patientsToday ?? 0,
        consultations.length,
        queueCompleted
      );
    }
    return filteredPanelVisits.length;
  }, [
    branch?.patientsToday,
    consultations.length,
    filteredPanelVisits.length,
    isToday,
    queue,
  ]);

  const filteredMovements = useMemo(() => {
    if (!formattedSelectedDate || isToday) return stockMovements;
    return stockMovements.filter((m) =>
      m.dateTime.toLowerCase().includes(formattedSelectedDate.toLowerCase())
    );
  }, [formattedSelectedDate, isToday, stockMovements]);

  if (!branch) return null;

  const stockLabel = STOCK_STATUS_LABEL[lang];
  const filteredMeds = branch.medicineItems.filter((m) =>
    m.name.toLowerCase().includes(medSearch.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-300 bg-[#e9eff5] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-800/30 bg-gradient-to-r from-slate-900 via-blue-900 to-blue-800 px-5 py-4 text-white">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-white/15 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-100 ring-1 ring-white/20">
                {branch.code}
              </span>
              <h3 className="text-base font-bold text-white sm:text-lg">
                {branch.name}
              </h3>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  branch.isActive
                    ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40"
                    : "bg-slate-700 text-slate-300"
                }`}
              >
                {branch.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="mt-1 text-xs text-blue-100/85">
              {branch.state} • {branch.zone} •{" "}
              {lang === "ms" ? "Kemaskini terakhir:" : "Last updated:"}{" "}
              {branch.lastUpdatedTime} ({branch.updatedBy})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20">
              <Calendar className="h-3.5 w-3.5 text-blue-200" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none [color-scheme:dark]"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Live KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-300 border-t-4 border-t-amber-500 bg-white p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>
                  {lang === "ms" ? "Menunggu Doktor" : "Waiting Doctor"}
                </span>
                <Clock className="h-3.5 w-3.5 text-amber-600" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-amber-600">
                {waitingCount}
              </div>
              <div className="text-[11px] text-slate-500">
                {isToday
                  ? lang === "ms"
                    ? "Dalam giliran sekarang"
                    : "In queue right now"
                  : lang === "ms"
                    ? "Data tarikh lepas"
                    : "Historical date"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 border-t-4 border-t-sky-500 bg-white p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>
                  {lang === "ms" ? "Sedia Ubat/Bayar" : "Ready Dispense"}
                </span>
                <Activity className="h-3.5 w-3.5 text-sky-600" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-sky-700">
                {readyDispenseCount}
              </div>
              <div className="text-[11px] text-slate-500">
                {lang === "ms" ? "Di kaunter farmasi" : "At counter/pharmacy"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 border-t-4 border-t-emerald-500 bg-white p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>{lang === "ms" ? "Dah Setel" : "Settled / Done"}</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-emerald-700">
                {settledCount}
              </div>
              <div className="text-[11px] text-slate-500">
                {isToday
                  ? lang === "ms"
                    ? "Jumlah pesakit hari ini"
                    : "Patients settled today"
                  : `${lang === "ms" ? "Rekod" : "Records"} (${selectedDate})`}
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>{lang === "ms" ? "Kutipan (RM)" : "Revenue (RM)"}</span>
                <Wallet className="h-3.5 w-3.5 text-blue-600" />
              </div>
              <div className="mt-1.5 text-xl font-bold text-slate-900">
                RM{" "}
                {(isToday
                  ? branch.revenueTodayRm
                  : filteredPanelVisits.reduce((s, v) => s + v.amountRm, 0)
                ).toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-slate-500">
                {isToday
                  ? `Cash RM ${branch.cashCollectionRm} • Online RM ${branch.onlineCollectionRm}`
                  : lang === "ms"
                    ? "Jumlah tuntutan panel"
                    : "Panel visits total"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 border-t-4 border-t-violet-500 bg-white p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>{lang === "ms" ? "Doktor & Staf" : "Doctors & Staff"}</span>
                <Users className="h-3.5 w-3.5 text-violet-600" />
              </div>
              <div className="mt-1.5 text-xl font-bold text-slate-900">
                {branch.doctorsOnDuty.length} Dr / {branch.staffCount ?? 0}{" "}
                {lang === "ms" ? "Staf" : "Staff"}
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {branch.doctorsOnDuty.join(", ") || "-"}
              </div>
            </div>
          </div>

          {/* Modal Sub-Tabs */}
          <div className="flex flex-wrap gap-2 rounded-xl border border-slate-300 bg-white p-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("patients")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "patients"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              {lang === "ms"
                ? `Pesakit & Giliran (${isToday ? queue.length + consultations.length : filteredPanelVisits.length})`
                : `Patients & Queue (${isToday ? queue.length + consultations.length : filteredPanelVisits.length})`}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("stock")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "stock"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Pill className="h-3.5 w-3.5" />
              {lang === "ms"
                ? `Stok Ubat & Pengambilan (${branch.medicineItems.length})`
                : `Medicine Stock & Log (${branch.medicineItems.length})`}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("logs")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "logs"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {lang === "ms"
                ? `Log Aktiviti (${logs.length})`
                : `Activity Log (${logs.length})`}
            </button>
          </div>

          {/* Tab 1: Patients & Queue */}
          {activeTab === "patients" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
                <h4 className="border-b border-slate-200 pb-2.5 text-sm font-bold text-slate-900">
                  {lang === "ms"
                    ? "Status Giliran Kaunter & Doktor"
                    : "Live Counter & Doctor Queue"}
                </h4>
                {!isToday ? (
                  <p className="mt-3 text-xs text-slate-500">
                    {lang === "ms"
                      ? `Paparan giliran langsung hanya untuk hari ini (${todayDate}). Rekod lawatan panel untuk ${selectedDate} dipaparkan di sebelah.`
                      : `Live queue applies to today (${todayDate}). Panel records for ${selectedDate} are shown on the right.`}
                  </p>
                ) : queue.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    {lang === "ms"
                      ? "Tiada pesakit dalam giliran langsung buat masa ini."
                      : "No patients in the live queue right now."}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {queue.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">
                            <span className="mr-1.5 font-mono text-blue-700">
                              {q.queueNumber}
                            </span>
                            {q.patientName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {q.patientType === "panel"
                              ? `Panel: ${q.panelName}`
                              : `Walk-in (${q.paymentMethod})`}{" "}
                            • {q.diagnosis ?? q.complaint ?? "-"}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-slate-500">
                            <span>
                              {lang === "ms" ? "Daftar" : "Reg"}: {q.registeredAt} ({q.registeredBy})
                            </span>
                            {q.treatedAt && (
                              <span className="text-blue-700">
                                • {lang === "ms" ? "Rawat" : "Treated"}: {q.treatedAt} ({q.doctorName})
                              </span>
                            )}
                            {q.completedAt && (
                              <span className="text-emerald-700">
                                • {lang === "ms" ? "Tutup" : "Closed"}: {q.completedAt} ({q.dispensedBy})
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            q.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : q.status === "ready_dispense"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {q.status === "completed"
                            ? lang === "ms"
                              ? "Dah Setel"
                              : "Settled"
                            : q.status === "ready_dispense"
                              ? lang === "ms"
                                ? "Sedia Ubat"
                                : "Ready Dispense"
                              : lang === "ms"
                                ? "Menunggu Doktor"
                                : "Waiting"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
                <h4 className="border-b border-slate-200 pb-2.5 text-sm font-bold text-slate-900">
                  {isToday
                    ? lang === "ms"
                      ? `Rawatan Doktor Disiapkan (${consultations.length})`
                      : `Completed Doctor Treatments (${consultations.length})`
                    : lang === "ms"
                      ? `Rekod Lawatan Panel (${selectedDate})`
                      : `Panel Visits (${selectedDate})`}
                </h4>
                {isToday ? (
                  consultations.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      {lang === "ms"
                        ? "Belum ada rekod rawatan doktor disimpan hari ini."
                        : "No doctor consultations recorded yet today."}
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {consultations.slice(0, 10).map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>{c.patientName}</span>
                            <span className="font-mono text-blue-700">
                              RM {c.feeRm.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {c.diagnosis} • {c.doctorName} ({c.timestamp})
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            {c.prescribedMedicines
                              .map((m) => `${m.name} (${m.quantity})`)
                              .join(", ") || "Consultation only"}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : filteredPanelVisits.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    {lang === "ms"
                      ? `Tiada rekod lawatan panel ditemui pada ${selectedDate}.`
                      : `No panel visit records found on ${selectedDate}.`}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {filteredPanelVisits.map((pv) => (
                      <div
                        key={pv.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>
                            {pv.patientName} ({pv.staffId})
                          </span>
                          <span className="font-mono text-blue-700">
                            RM {pv.amountRm.toFixed(2)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {pv.diagnosis} • {pv.visitTime}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          {pv.medicines}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Medicine Stock & Movements */}
          {activeTab === "stock" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <h4 className="text-sm font-bold text-slate-900">
                    {lang === "ms"
                      ? "Baki Stok Ubat Cawangan"
                      : "Branch Medicine Stock"}
                  </h4>
                  <div className="relative w-44">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={medSearch}
                      onChange={(e) => setMedSearch(e.target.value)}
                      placeholder={lang === "ms" ? "Cari ubat..." : "Search..."}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1 pr-2 pl-8 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div className="mt-3 divide-y divide-slate-200">
                  {filteredMeds.map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <span className="font-semibold text-slate-900">
                        {m.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">
                          {m.quantity} {m.unit}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STOCK_BADGE[m.status]}`}
                        >
                          {stockLabel[m.status]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
                <h4 className="border-b border-slate-200 pb-2.5 text-sm font-bold text-slate-900">
                  {lang === "ms"
                    ? `Rekod Ubat Diambil & Kemaskini (${filteredMovements.length})`
                    : `Stock Taken & Update Log (${filteredMovements.length})`}
                </h4>
                {filteredMovements.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    {lang === "ms"
                      ? "Tiada rekod pergerakan stok untuk tarikh ini."
                      : "No stock movement records for this date."}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {filteredMovements.slice(0, 15).map((mv) => (
                      <div
                        key={mv.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>{mv.medicineName}</span>
                          <span className="font-mono text-[11px] text-slate-600">
                            {mv.dateTime}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-700">
                          {mv.actionType === "taken" ? "-" : ""}
                          {mv.quantityChanged} {mv.unit} (
                          {lang === "ms" ? "Baki" : "Left"}:{" "}
                          {mv.remainingBalance} {mv.unit}) • {mv.actorName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {mv.note}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Activity Logs */}
          {activeTab === "logs" && (
            <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
              <h4 className="border-b border-slate-200 pb-2.5 text-sm font-bold text-slate-900">
                {lang === "ms"
                  ? `Log Aktiviti Cawangan ${branch.code}`
                  : `Branch ${branch.code} Activity Log`}
              </h4>
              {logs.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  {lang === "ms"
                    ? "Tiada log aktiviti direkodkan."
                    : "No activity logs recorded."}
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {logs.slice(0, 20).map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-slate-900">
                        <span>
                          {l.updatedBy} ({l.roleLabel})
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {l.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {l.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
