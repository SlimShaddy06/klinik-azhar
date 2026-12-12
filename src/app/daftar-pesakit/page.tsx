"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Database,
  Eye,
  EyeOff,
  FileText,
  LogIn,
  LogOut,
  Menu,
  Pill,
  Search,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import BranchSidebar from "@/components/BranchSidebar";
import IdleLogoutGuard from "@/components/IdleLogoutGuard";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import {
  maskIcNumber,
  readStoredBranches,
  readStoredLang,
  readStoredLogs,
  readStoredPanels,
  readStoredPatientQueue,
  readStoredPatients,
  readStoredSession,
  readStoredStockMovements,
  writeStoredBranches,
  writeStoredLang,
  writeStoredLogs,
  writeStoredPatientQueueForBranch,
  writeStoredPatients,
  writeStoredSession,
  writeStoredStockMovements,
  type AppLang,
  type AuthSession,
  type StockMovementRecord,
} from "@/lib/clinic-store";
import { UI_TEXT } from "@/lib/i18n";
import {
  deriveOverallStockStatus,
  generateInitialBranches,
} from "@/lib/mock-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import type {
  ClinicBranch,
  PanelCompany,
  PatientQueueItem,
  RegisteredPatient,
  StockStatus,
  UpdateLogEntry,
} from "@/lib/types";

export default function PatientRegistrationPage() {
  const [branches, setBranches] = useState<ClinicBranch[]>(() =>
    generateInitialBranches()
  );
  const [session, setSession] = useState<AuthSession>(null);
  const [lang, setLang] = useState<AppLang>("en");
  const [isHydrated, setIsHydrated] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const t = UI_TEXT[lang];

  // Counter Data
  const [panels, setPanels] = useState<PanelCompany[]>([]);
  const [queue, setQueue] = useState<PatientQueueItem[]>([]);
  const [patients, setPatients] = useState<RegisteredPatient[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [icMatchStatus, setIcMatchStatus] = useState<
    "idle" | "found" | "new"
  >("idle");
  const [successMsg, setSuccessMsg] = useState("");

  // Registration Form
  const [icNumber, setIcNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [patientType, setPatientType] = useState<"walk_in" | "panel">(
    "walk_in"
  );
  const [panelId, setPanelId] = useState("");
  const [panelSearch, setPanelSearch] = useState("");
  const [staffId, setStaffId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "online">("cash");
  const [complaint, setComplaint] = useState("");
  const [showFullIc, setShowFullIc] = useState(false);
  const [pdpaConsent, setPdpaConsent] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const storedSession = readStoredSession();
      const storedLang = readStoredLang();
      const storedBranches = readStoredBranches();
      const storedPatients = readStoredPatients();

      setLang(storedLang);
      setSession(storedSession);
      setBranches(storedBranches);
      setPatients(storedPatients);

      if (storedSession?.role === "branch") {
        const bPanels = readStoredPanels(storedSession.branchId);
        const bQueue = readStoredPatientQueue(storedSession.branchId);
        setPanels(bPanels);
        setPanelId(bPanels[0]?.id ?? "");
        setQueue(bQueue);
      }
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLanguageChange = (nextLang: AppLang) => {
    setLang(nextLang);
    writeStoredLang(nextLang);
  };

  const handleLogout = () => {
    writeStoredSession(null);
    setSession(null);
  };

  const loggedInBranch = useMemo(() => {
    if (!session || session.role !== "branch") return null;
    return branches.find((b) => b.id === session.branchId) ?? null;
  }, [branches, session]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.icNumber.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }, [patients, patientSearch]);

  const handleSelectExistingPatient = (p: RegisteredPatient) => {
    setIcNumber(p.icNumber);
    setFullName(p.fullName);
    setPhone(p.phone);
    setPatientType(p.defaultType);
    if (p.panelId) setPanelId(p.panelId);
    setStaffId(p.staffId ?? "");
    setIcMatchStatus("found");
  };

  const handleIcInputChange = (val: string) => {
    setIcNumber(val);
    const clean = val.trim().toLowerCase();
    if (clean.length < 6) {
      setIcMatchStatus("idle");
      return;
    }
    const found = patients.find(
      (p) => p.icNumber.toLowerCase() === clean
    );
    if (found) {
      setFullName(found.fullName);
      setPhone(found.phone);
      setPatientType(found.defaultType);
      if (found.panelId) setPanelId(found.panelId);
      setStaffId(found.staffId ?? "");
      setIcMatchStatus("found");
    } else {
      setIcMatchStatus("new");
    }
  };

  const handleRegisterAndQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch || !session || session.role !== "branch") return;

    const now = new Date();
    const nowTime = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const todayDate = now.toISOString().slice(0, 10);
    const chosenPanel = panels.find((p) => p.id === panelId);
    const nextNum = queue.length + 1;
    const queueNumber = `Q-${String(nextNum).padStart(3, "0")}`;

    // 1. Add to Doctor Waiting Queue
    const newQueueItem: PatientQueueItem = {
      id: `pq-${Date.now()}`,
      queueNumber,
      branchId: loggedInBranch.id,
      patientName: fullName.trim(),
      icNumber: icNumber.trim() || "-",
      phone: phone.trim() || "-",
      patientType,
      panelId: patientType === "panel" ? chosenPanel?.id : undefined,
      panelName: patientType === "panel" ? chosenPanel?.companyName : undefined,
      staffId: patientType === "panel" ? staffId.trim() || "-" : undefined,
      paymentMethod: patientType === "panel" ? "panel" : paymentMethod,
      complaint: complaint.trim() || "-",
      registeredBy: session.userName,
      registeredAt: nowTime,
      status: "waiting_doctor",
    };
    const nextQueue = [...queue, newQueueItem];
    setQueue(nextQueue);
    writeStoredPatientQueueForBranch(loggedInBranch.id, nextQueue);

    // 2. Save or update patient in Registered Patients Directory
    const cleanIc = icNumber.trim();
    const existingIdx = cleanIc
      ? patients.findIndex(
          (p) => p.icNumber.toLowerCase() === cleanIc.toLowerCase()
        )
      : -1;

    let nextPatients: RegisteredPatient[];
    if (existingIdx >= 0) {
      nextPatients = patients.map((p, idx) =>
        idx === existingIdx
          ? {
              ...p,
              fullName: fullName.trim(),
              phone: phone.trim() || p.phone,
              defaultType: patientType,
              panelId: patientType === "panel" ? chosenPanel?.id : undefined,
              staffId: patientType === "panel" ? staffId.trim() : undefined,
              lastVisitDate: todayDate,
            }
          : p
      );
    } else {
      const newPat: RegisteredPatient = {
        id: `pat-${Date.now()}`,
        icNumber: cleanIc || "-",
        fullName: fullName.trim(),
        phone: phone.trim() || "-",
        defaultType: patientType,
        panelId: patientType === "panel" ? chosenPanel?.id : undefined,
        staffId: patientType === "panel" ? staffId.trim() : undefined,
        lastVisitDate: todayDate,
      };
      nextPatients = [newPat, ...patients];
    }
    setPatients(nextPatients);
    writeStoredPatients(nextPatients);

    // 3. Log registration
    const existingLogs = readStoredLogs(branches);
    const logEntry: UpdateLogEntry = {
      id: `log-reg-${Date.now()}`,
      branchId: loggedInBranch.id,
      branchCode: loggedInBranch.code,
      branchName: loggedInBranch.name,
      updatedBy: session.userName,
      roleLabel: session.userRole,
      summary: `Registered patient ${fullName.trim()} (${queueNumber}, ${patientType === "panel" ? `Panel: ${chosenPanel?.companyName}` : "Walk-in"})`,
      timestamp: nowTime,
    };
    writeStoredLogs([logEntry, ...existingLogs]);

    // Reset form
    setIcNumber("");
    setFullName("");
    setPhone("");
    setStaffId("");
    setPanelSearch("");
    setComplaint("");
    setIcMatchStatus("idle");
    setSuccessMsg(
      lang === "ms"
        ? `Pesakit ${newQueueItem.patientName} (${queueNumber}) berjaya didaftarkan dan dihantar ke Bilik Doktor!`
        : `Patient ${newQueueItem.patientName} (${queueNumber}) registered and sent to the Doctor Queue!`
    );
  };

  const handleRemoveQueueItem = (itemId: string) => {
    if (!loggedInBranch) return;
    const nextQueue = queue.filter((q) => q.id !== itemId);
    setQueue(nextQueue);
    writeStoredPatientQueueForBranch(loggedInBranch.id, nextQueue);
  };

  const handleCompleteDispenseAndPayment = (item: PatientQueueItem) => {
    if (!loggedInBranch || !session || session.role !== "branch") return;
    const now = new Date();
    const nowTime = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const nowDateTime = now.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    // Auto-deduct prescribed medicines from Branch Stock at check-out & payment
    const prescribed = item.prescribedMedicines ?? [];
    if (prescribed.length > 0) {
      const updatedBranches = branches.map((b) => {
        if (b.id !== loggedInBranch.id) return b;
        const updatedMeds = b.medicineItems.map((med) => {
          const match = prescribed.find((p) => p.name === med.name);
          if (!match) return med;
          const remaining = Math.max(0, med.quantity - match.quantity);
          const newStatus: StockStatus =
            remaining <= 10
              ? "Critical"
              : remaining <= 25
                ? "Low"
                : "Sufficient";
          return { ...med, quantity: remaining, status: newStatus };
        });
        return {
          ...b,
          medicineItems: updatedMeds,
          medicineStockStatus: deriveOverallStockStatus(updatedMeds),
          updatedBy: session.userName,
          updatedByRole: session.userRole,
          lastUpdatedTime: nowDateTime,
        };
      });
      setBranches(updatedBranches);
      writeStoredBranches(updatedBranches);

      const updatedBranchObj = updatedBranches.find(
        (b) => b.id === loggedInBranch.id
      );
      const existingMovements = readStoredStockMovements();
      const newMovements: StockMovementRecord[] = prescribed.map((m, i) => {
        const remainingItem = updatedBranchObj?.medicineItems.find(
          (med) => med.name === m.name
        );
        return {
          id: `sm-chk-${now.getTime()}-${i}`,
          branchId: loggedInBranch.id,
          branchCode: loggedInBranch.code,
          medicineName: m.name,
          actionType: "taken",
          quantityChanged: m.quantity,
          remainingBalance: remainingItem?.quantity ?? 0,
          unit: m.unit,
          actorName: session.userName,
          note: `Check-out & Payment: ${item.patientName} (${item.queueNumber})`,
          dateTime: nowDateTime,
        };
      });
      writeStoredStockMovements([...newMovements, ...existingMovements]);
    }

    const nextQueue = queue.map((q) =>
      q.id === item.id
        ? {
            ...q,
            status: "completed" as const,
            dispensedBy: session.userName,
            completedAt: nowTime,
          }
        : q
    );
    setQueue(nextQueue);
    writeStoredPatientQueueForBranch(loggedInBranch.id, nextQueue);

    const existingLogs = readStoredLogs(branches);
    const logEntry: UpdateLogEntry = {
      id: `log-disp-${now.getTime()}`,
      branchId: loggedInBranch.id,
      branchCode: loggedInBranch.code,
      branchName: loggedInBranch.name,
      updatedBy: session.userName,
      roleLabel: session.userRole,
      summary: `Check-out & dispensed medicines for ${item.patientName} (${item.queueNumber}), collected RM ${(item.feeRm ?? 0).toFixed(2)}`,
      timestamp: nowDateTime,
    };
    writeStoredLogs([logEntry, ...existingLogs]);

    setSuccessMsg(
      lang === "ms"
        ? `Check-out & bayaran RM ${(item.feeRm ?? 0).toFixed(2)} untuk ${item.patientName} (${item.queueNumber}) selesai! Stok ubat telah ditolak & direkodkan.`
        : `Check-out & payment RM ${(item.feeRm ?? 0).toFixed(2)} for ${item.patientName} (${item.queueNumber}) completed! Medicine stock auto-deducted & logged.`
    );
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading patient registration...
      </div>
    );
  }

  if (!session || session.role !== "branch" || !loggedInBranch) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            {lang === "ms"
              ? "Log Masuk Cawangan Diperlukan"
              : "Branch Sign-In Required"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "ms"
              ? "Sila log masuk sebagai Staf Cawangan untuk mendaftar pesakit."
              : "Please sign in as Branch Staff to register patients."}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <LogIn className="h-4 w-4" />
            {lang === "ms" ? "Ke Halaman Log Masuk" : "Go to Sign In Page"}
          </Link>
        </div>
      </div>
    );
  }

  const waitingCount = queue.filter((q) => q.status === "waiting_doctor").length;
  const readyDispenseList = queue.filter((q) => q.status === "ready_dispense");

  const renderSidebarContent = () => (
    <BranchSidebar
      activeRoute="register"
      branchCode={loggedInBranch.code}
      branchName={loggedInBranch.name}
      staffName={session.userName}
      staffRole={session.userRole}
      lang={lang}
      waitingCount={waitingCount}
      panelCount={panels.length}
      onLogout={handleLogout}
      onCloseMobile={() => setMobileSidebarOpen(false)}
    />
  );

  return (
    <div className="flex min-h-screen bg-[#e9eff5] text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-300 bg-white lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-300 bg-white shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-300 bg-white/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  {lang === "ms"
                    ? `Kaunter Daftar Pesakit — ${loggedInBranch.code}`
                    : `Patient Registration Counter — ${loggedInBranch.code}`}
                </h1>
                <p className="text-xs text-slate-500">
                  {lang === "ms"
                    ? "Daftar pesakit baru atau ulangan — nama pesakit terus muncul di skrin Doktor."
                    : "Register new or returning patients — names appear immediately on the Doctor's screen."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <IdleLogoutGuard
                timeoutMinutes={15}
                lang={lang}
                onIdleLogout={handleLogout}
              />
              <LanguageSwitcher lang={lang} onChange={handleLanguageChange} />
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t.signOut}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Registration Form */}
            <form
              onSubmit={handleRegisterAndQueue}
              className="space-y-4 rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-6 shadow-sm lg:col-span-7"
            >
              <div className="-mx-6 -mt-6 flex items-center justify-between rounded-t-xl border-b border-slate-300 bg-gradient-to-r from-blue-50/70 via-slate-50 to-white px-6 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {lang === "ms"
                      ? "Borang Pendaftaran Pesakit"
                      : "Patient Registration Form"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {lang === "ms"
                      ? "Klik pesakit sedia ada di sebelah kanan untuk isi automatik."
                      : "Click a returning patient on the right to auto-fill."}
                  </p>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 font-mono text-xs font-bold text-blue-700">
                  {loggedInBranch.code}
                </span>
              </div>

              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  {successMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === "ms" ? "No. Kad Pengenalan / Pasport" : "IC / Passport No."}
                  </label>
                  <input
                    type="text"
                    required
                    value={icNumber}
                    onChange={(e) => handleIcInputChange(e.target.value)}
                    placeholder="920415-10-5431"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {icMatchStatus === "found" && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                      {lang === "ms"
                        ? "✓ Data pesakit sedia ada dijumpai & diisi automatik."
                        : "✓ Existing patient found & auto-filled."}
                    </p>
                  )}
                  {icMatchStatus === "new" && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-700">
                      {lang === "ms"
                        ? "Pesakit baru — sila lengkapkan nama & telefon."
                        : "New patient — please fill in name & phone."}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === "ms" ? "No. Telefon" : "Phone Number"}
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="012-3456789"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Nama Penuh Pesakit" : "Patient Full Name"}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ahmad Faiz bin Roslan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === "ms" ? "Jenis Pesakit" : "Patient Type"}
                  </label>
                  <select
                    value={patientType}
                    onChange={(e) =>
                      setPatientType(e.target.value as "walk_in" | "panel")
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                  >
                    <option value="walk_in">Walk-in</option>
                    <option value="panel">Corporate Panel</option>
                  </select>
                </div>

                {patientType === "walk_in" ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Kaedah Bayaran" : "Payment Method"}
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as "cash" | "online")
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                    >
                      <option value="cash">
                        {lang === "ms" ? "Tunai (Cash)" : "Cash"}
                      </option>
                      <option value="online">Online / QR / Card</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "No. Staf / ID Panel" : "Staff / Panel ID"}
                    </label>
                    <input
                      type="text"
                      required
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                      placeholder="MBS-1042"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {patientType === "panel" && (
                <div className="space-y-2 rounded-xl border border-slate-300 bg-slate-50/75 p-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === "ms" ? "Syarikat Panel" : "Panel Company"}
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={panelSearch}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPanelSearch(val);
                        const q = val.trim().toLowerCase();
                        const firstMatch = panels.find((p) =>
                          p.companyName.toLowerCase().includes(q)
                        );
                        if (firstMatch) setPanelId(firstMatch.id);
                      }}
                      placeholder={
                        lang === "ms"
                          ? "Cari syarikat panel (contoh: Majlis Bandaraya, TNB, Petronas)..."
                          : "Search panel company (e.g. Majlis Bandaraya, TNB, Petronas)..."
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-8 text-xs focus:border-blue-500 focus:outline-none"
                    />
                    {panelSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setPanelSearch("");
                          if (panels[0]) setPanelId(panels[0].id);
                        }}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {(() => {
                    const q = panelSearch.trim().toLowerCase();
                    const filteredPanels = panels.filter((p) =>
                      p.companyName.toLowerCase().includes(q)
                    );
                    return (
                      <select
                        value={
                          filteredPanels.some((p) => p.id === panelId)
                            ? panelId
                            : filteredPanels[0]?.id ?? ""
                        }
                        onChange={(e) => setPanelId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        {filteredPanels.length === 0 ? (
                          <option value="">
                            {lang === "ms"
                              ? "Tiada syarikat panel sepadan"
                              : "No matching panel company"}
                          </option>
                        ) : (
                          filteredPanels.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.companyName}
                            </option>
                          ))
                        )}
                      </select>
                    );
                  })()}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms"
                    ? "Aduan Awal / Nota Kaunter"
                    : "Initial Complaint / Triage Notes"}
                </label>
                <input
                  type="text"
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder={
                    lang === "ms"
                      ? "Demam 2 hari, batuk & selsema"
                      : "Fever for 2 days, cough & flu"
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={pdpaConsent}
                  onChange={(e) => setPdpaConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>
                  {lang === "ms"
                    ? "Pesakit bersetuju maklumat peribadi & kesihatan direkodkan untuk tujuan rawatan klinik selaras dengan Akta Perlindungan Data Peribadi (PDPA 2010)."
                    : "Patient consents to personal & health data processing for clinical care under the Personal Data Protection Act (PDPA 2010)."}
                </span>
              </label>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <UserPlus className="h-4 w-4" />
                {lang === "ms"
                  ? "Daftar & Hantar ke Bilik Doktor"
                  : "Register & Send to Doctor Queue"}
              </button>
            </form>

            {/* Returning Patients Quick-Fill Directory */}
            <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-300 pb-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Users className="h-4 w-4 text-blue-600" />
                  {lang === "ms"
                    ? "Pesakit Sedia Ada (Isi Pantas)"
                    : "Returning Patients (Quick-Fill)"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowFullIc((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {showFullIc ? (
                    <>
                      <EyeOff className="h-3 w-3" />
                      {lang === "ms" ? "Tutup IC" : "Mask IC"}
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" />
                      {lang === "ms" ? "Papar IC" : "Show IC"}
                    </>
                  )}
                </button>
              </div>

              <div className="relative mt-3">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder={
                    lang === "ms"
                      ? "Cari nama atau No. KP..."
                      : "Search name or IC number..."
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
                {filteredPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectExistingPatient(p)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-300 bg-slate-50 p-3 text-left text-xs transition hover:border-blue-500 hover:bg-blue-50/50"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {p.fullName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {showFullIc
                          ? p.icNumber
                          : maskIcNumber(p.icNumber)}{" "}
                        • {p.phone}
                      </div>
                    </div>
                    <span className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700">
                      {lang === "ms" ? "Pilih" : "Select"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Ready for Medicine Dispense, MC & Payment (After Doctor) */}
          {readyDispenseList.length > 0 && (
            <section className="rounded-2xl border border-slate-300 border-t-4 border-t-amber-500 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {lang === "ms"
                      ? `Sedia Beri Ubat, MC/Dokumen & Terima Bayaran (${readyDispenseList.length})`
                      : `Ready for Medicine, MC/Documents & Payment (${readyDispenseList.length})`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {lang === "ms"
                      ? "Pesakit telah selesai dirawat oleh doktor. Sahkan serahan ubat, dokumen & bayaran di bawah."
                      : "Patients treated by the doctor. Hand over medicines, documents & collect payment below."}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {readyDispenseList.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 rounded-xl border border-slate-300 bg-slate-50 p-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700">
                          {item.queueNumber}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {item.patientName}
                        </span>
                        <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                          {showFullIc
                            ? item.icNumber ?? "-"
                            : maskIcNumber(item.icNumber ?? "-")}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          {item.doctorName ?? "Doctor"}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700">
                        <strong>
                          {lang === "ms" ? "Diagnosis & Catatan:" : "Diagnosis & Notes:"}
                        </strong>{" "}
                        {item.diagnosis} {item.doctorNotes && item.doctorNotes !== "-" ? `• ${item.doctorNotes}` : ""}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span className="font-semibold text-slate-700">
                          {lang === "ms" ? "Ubat Perlu Diberi:" : "Medicines:"}
                        </span>
                        {(item.prescribedMedicines ?? []).length === 0 ? (
                          <span className="text-slate-500">
                            {lang === "ms" ? "Tiada ubat" : "None"}
                          </span>
                        ) : (
                          item.prescribedMedicines?.map((m) => (
                            <span
                              key={m.name}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-800"
                            >
                              {m.name} ({m.quantity} {m.unit})
                            </span>
                          ))
                        )}
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                        <span>
                          <strong>MC:</strong>{" "}
                          {item.mcGiven
                            ? lang === "ms"
                              ? `Ya (${item.mcDays} hari)`
                              : `Yes (${item.mcDays} day(s))`
                            : lang === "ms"
                              ? "Tiada"
                              : "No"}
                        </span>
                        {item.otherDocument && item.otherDocument !== "None" && (
                          <span>
                            <strong>
                              {lang === "ms" ? "Dokumen:" : "Document:"}
                            </strong>{" "}
                            {item.otherDocument}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-3">
                      <div className="text-right">
                        <div className="text-lg font-bold text-slate-900">
                          RM {(item.feeRm ?? 0).toFixed(2)}
                        </div>
                        <div className="text-[11px] font-semibold uppercase text-blue-700">
                          {item.patientType === "panel"
                            ? `Panel: ${item.panelName}`
                            : item.paymentMethod}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCompleteDispenseAndPayment(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {lang === "ms"
                          ? "Beri Ubat, Terima Bayaran & Selesai"
                          : "Dispense, Collect Payment & Complete"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Today's Queue Table */}
          <section className="rounded-2xl border border-slate-300 bg-white shadow-xs">
            <div className="border-b border-slate-300 p-5">
              <h2 className="text-base font-bold text-slate-900">
                {lang === "ms"
                  ? `Senarai Giliran Pesakit Hari Ini (${waitingCount} Menunggu)`
                  : `Today's Patient Queue (${waitingCount} Waiting)`}
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Giliran" : "Queue"}
                    </th>
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Pesakit" : "Patient"}
                    </th>
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Jenis / Panel" : "Type / Panel"}
                    </th>
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Aduan Awal" : "Complaint"}
                    </th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">
                      {t.colAction}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {queue.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-blue-700">
                        {q.queueNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {q.patientName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {q.registeredAt} • {q.registeredBy}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {q.patientType === "panel" ? (
                          <span className="font-semibold text-slate-800">
                            Panel: {q.panelName} ({q.staffId})
                          </span>
                        ) : (
                          <span>Walk-in ({q.paymentMethod})</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {q.complaint}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            q.status === "waiting_doctor"
                              ? "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20"
                              : q.status === "ready_dispense"
                                ? "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20"
                                : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                          }`}
                        >
                          {q.status === "waiting_doctor"
                            ? lang === "ms"
                              ? "Menunggu Doktor"
                              : "Waiting Doctor"
                            : q.status === "ready_dispense"
                              ? lang === "ms"
                                ? "Beri Ubat & Bayaran"
                                : "Ready Dispense"
                              : lang === "ms"
                                ? "Selesai"
                                : "Completed"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {q.status === "waiting_doctor" && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQueueItem(q.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            {lang === "ms" ? "Batal" : "Cancel"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
