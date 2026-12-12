"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  History,
  LogIn,
  LogOut,
  Menu,
  Pencil,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import BranchSidebar from "@/components/BranchSidebar";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import {
  readStoredBranches,
  readStoredConsultations,
  readStoredLang,
  readStoredLogs,
  readStoredPanels,
  readStoredPanelVisits,
  readStoredPatientQueue,
  readStoredSession,
  writeStoredBranches,
  writeStoredConsultationsForBranch,
  writeStoredLang,
  writeStoredLogs,
  writeStoredPanelVisitsForBranch,
  writeStoredPatientQueueForBranch,
  writeStoredSession,
  type AppLang,
  type AuthSession,
} from "@/lib/clinic-store";
import { STOCK_STATUS_LABEL, UI_TEXT } from "@/lib/i18n";
import { generateInitialBranches } from "@/lib/mock-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import type {
  ClinicBranch,
  ConsultationRecord,
  PanelCompany,
  PanelVisitRecord,
  PatientQueueItem,
  StockStatus,
  UpdateLogEntry,
} from "@/lib/types";

const STOCK_BADGE: Record<StockStatus, string> = {
  Sufficient: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  Low: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
  Critical: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
};

export default function DoctorConsultationPage() {
  const [branches, setBranches] = useState<ClinicBranch[]>(() =>
    generateInitialBranches()
  );
  const [session, setSession] = useState<AuthSession>(null);
  const [lang, setLang] = useState<AppLang>("en");
  const [isHydrated, setIsHydrated] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const t = UI_TEXT[lang];
  const stockLabel = STOCK_STATUS_LABEL[lang];

  // Doctor Data
  const [panels, setPanels] = useState<PanelCompany[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [patientQueue, setPatientQueue] = useState<PatientQueueItem[]>([]);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Consultation Form
  const [patientName, setPatientName] = useState("");
  const [patientType, setPatientType] = useState<"walk_in" | "panel">("walk_in");
  const [selectedPanelId, setSelectedPanelId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [doctorNotes, setDoctorNotes] = useState("");
  const [mcGiven, setMcGiven] = useState(false);
  const [mcDays, setMcDays] = useState(1);
  const [otherDocument, setOtherDocument] = useState("None");
  const [feeRm, setFeeRm] = useState(65);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "online">("cash");

  // Prescribed Medicines from Branch Stock
  const [prescribedList, setPrescribedList] = useState<
    { name: string; quantity: number; unit: string }[]
  >([]);
  const [pickMedName, setPickMedName] = useState("");
  const [pickMedQty, setPickMedQty] = useState(1);
  const [successMsg, setSuccessMsg] = useState("");
  const [activeInfoModal, setActiveInfoModal] = useState<
    "history" | "stock" | "treatments" | null
  >(null);
  const [stockSearch, setStockSearch] = useState("");
  const [medPickerSearch, setMedPickerSearch] = useState("");
  const [overridePatientInfo, setOverridePatientInfo] = useState(false);
  const [editingConsultId, setEditingConsultId] = useState<string | null>(null);
  const [lastSavedConsultId, setLastSavedConsultId] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const storedSession = readStoredSession();
      const storedLang = readStoredLang();
      const storedBranches = readStoredBranches();
      setLang(storedLang);
      setSession(storedSession);
      setBranches(storedBranches);

      if (
        storedSession &&
        (storedSession.role === "doctor" || storedSession.role === "branch")
      ) {
        const bId = storedSession.branchId;
        const branchPanels = readStoredPanels(bId);
        const branchConsults = readStoredConsultations(bId);
        const branchQueue = readStoredPatientQueue(bId);
        const currentBranch = storedBranches.find((b) => b.id === bId);
        setPanels(branchPanels);
        setSelectedPanelId(branchPanels[0]?.id ?? "");
        setConsultations(branchConsults);
        setPatientQueue(branchQueue);
        setPickMedName(currentBranch?.medicineItems[0]?.name ?? "");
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

  const activeBranch = useMemo(() => {
    if (!session || session.role === "hq") return null;
    return branches.find((b) => b.id === session.branchId) ?? null;
  }, [branches, session]);

  const activeDoctorName = useMemo(() => {
    if (!session) return "Doctor";
    if (session.role === "doctor") return session.doctorName;
    if (session.role === "branch") return session.userName;
    return "Doctor";
  }, [session]);

  const selectedPatientHistory = useMemo(() => {
    const cleanName = patientName.trim().toLowerCase();
    if (!cleanName) return [];
    return consultations.filter(
      (c) => c.patientName.trim().toLowerCase() === cleanName
    );
  }, [consultations, patientName]);

  const handleAddPrescribedMed = () => {
    if (!activeBranch || !pickMedName) return;
    const stockItem = activeBranch.medicineItems.find(
      (m) => m.name === pickMedName
    );
    if (!stockItem) return;
    const qty = Math.max(1, Number(pickMedQty));

    setPrescribedList((prev) => {
      const existing = prev.find((p) => p.name === stockItem.name);
      if (existing) {
        return prev.map((p) =>
          p.name === stockItem.name ? { ...p, quantity: p.quantity + qty } : p
        );
      }
      return [
        ...prev,
        { name: stockItem.name, quantity: qty, unit: stockItem.unit },
      ];
    });
    setPickMedQty(1);
  };

  const handleRemovePrescribedMed = (medName: string) => {
    setPrescribedList((prev) => prev.filter((p) => p.name !== medName));
  };

  const handleCompleteConsultation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch || !session || session.role === "hq") return;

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
    const todayDate = now.toISOString().slice(0, 10);
    const todayDay = now.toLocaleDateString(
      lang === "ms" ? "ms-MY" : "en-US",
      { weekday: "long" }
    );
    const charge = Math.max(0, Number(feeRm));

    const existingConsult = editingConsultId
      ? consultations.find((c) => c.id === editingConsultId) ?? null
      : null;

    // 1. Update patients today, collection & doctor on duty (stock is deducted on Counter Check-out)
    const updatedBranches = branches.map((b) => {
      if (b.id !== activeBranch.id) return b;

      const doctorsUpdated = b.doctorsOnDuty.includes(activeDoctorName)
        ? b.doctorsOnDuty
        : [...b.doctorsOnDuty, activeDoctorName];

      const addCash =
        patientType === "walk_in" && paymentMethod === "cash" ? charge : 0;
      const addOnline =
        patientType === "walk_in" && paymentMethod === "online" ? charge : 0;

      const oldCash =
        existingConsult &&
        existingConsult.patientType === "walk_in" &&
        existingConsult.paymentMethod === "cash"
          ? existingConsult.feeRm
          : 0;
      const oldOnline =
        existingConsult &&
        existingConsult.patientType === "walk_in" &&
        existingConsult.paymentMethod === "online"
          ? existingConsult.feeRm
          : 0;

      const nextCash = Math.max(0, b.cashCollectionRm - oldCash + addCash);
      const nextOnline = Math.max(
        0,
        b.onlineCollectionRm - oldOnline + addOnline
      );

      return {
        ...b,
        isActive: true,
        patientsToday: existingConsult ? b.patientsToday : b.patientsToday + 1,
        cashCollectionRm: nextCash,
        onlineCollectionRm: nextOnline,
        revenueTodayRm: nextCash + nextOnline,
        doctorsOnDuty: doctorsUpdated,
        updatedBy: activeDoctorName,
        updatedByRole: "Doctor",
        lastUpdatedTime: nowTime,
        hasSubmittedToday: true,
      };
    });

    setBranches(updatedBranches);
    writeStoredBranches(updatedBranches);

    // 2. If Panel patient, automatically add to Branch Panel Claims (/panel-claim)
    const selectedPanel = panels.find((p) => p.id === selectedPanelId);
    const medSummaryText =
      prescribedList.length > 0
        ? prescribedList
            .map((m) => `${m.name} (${m.quantity} ${m.unit})`)
            .join(", ")
        : "Consultation only";

    if (!existingConsult && patientType === "panel" && selectedPanel) {
      const existingPanelVisits = readStoredPanelVisits(activeBranch.id);
      const newPanelVisit: PanelVisitRecord = {
        id: `pv-doc-${Date.now()}`,
        branchId: activeBranch.id,
        panelId: selectedPanel.id,
        patientName: patientName.trim(),
        staffId: staffId.trim() || "-",
        visitDate: todayDate,
        visitDay: todayDay,
        visitTime: nowTime,
        diagnosis: diagnosis.trim(),
        medicines: medSummaryText,
        mcGiven,
        mcDays: mcGiven ? Math.max(1, Number(mcDays)) : 0,
        amountRm: charge,
        claimMonth: todayDate.slice(0, 7),
      };
      writeStoredPanelVisitsForBranch(activeBranch.id, [
        newPanelVisit,
        ...existingPanelVisits,
      ]);
    }

    // 3. Save or Update Consultation Record
    const savedConsultId = existingConsult ? existingConsult.id : `cons-${Date.now()}`;
    const savedConsult: ConsultationRecord = {
      id: savedConsultId,
      branchId: activeBranch.id,
      branchCode: activeBranch.code,
      doctorName: activeDoctorName,
      patientName: patientName.trim(),
      patientType,
      panelName: patientType === "panel" ? selectedPanel?.companyName : undefined,
      diagnosis: diagnosis.trim(),
      doctorNotes: doctorNotes.trim() || undefined,
      prescribedMedicines: [...prescribedList],
      mcGiven,
      mcDays: mcGiven ? Math.max(1, Number(mcDays)) : 0,
      feeRm: charge,
      paymentMethod: patientType === "panel" ? "panel" : paymentMethod,
      timestamp: existingConsult ? existingConsult.timestamp : nowDateTime,
    };
    const nextConsults = existingConsult
      ? consultations.map((c) => (c.id === existingConsult.id ? savedConsult : c))
      : [savedConsult, ...consultations];
    setConsultations(nextConsults);
    writeStoredConsultationsForBranch(activeBranch.id, nextConsults);

    // 4. Write to HQ & Branch Audit Log
    const existingLogs = readStoredLogs(updatedBranches);
    const logEntry: UpdateLogEntry = {
      id: `log-doc-${Date.now()}`,
      branchId: activeBranch.id,
      branchCode: activeBranch.code,
      branchName: activeBranch.name,
      updatedBy: activeDoctorName,
      roleLabel: "Doctor",
      summary: `${existingConsult ? "Edited treatment" : "Treated"} ${patientName.trim()} (${diagnosis.trim()}) • Meds: ${medSummaryText} • RM ${charge.toFixed(2)} (${patientType === "panel" ? `Panel: ${selectedPanel?.companyName}` : paymentMethod})`,
      timestamp: nowDateTime,
    };
    writeStoredLogs([logEntry, ...existingLogs]);

    // 5. Update matching queue item or add to "ready_dispense" for Counter / Pharmacy Staff
    const updatedQueue: PatientQueueItem[] = activeQueueId
      ? patientQueue.map((q) =>
          q.id === activeQueueId
            ? {
                ...q,
                status:
                  q.status === "completed"
                    ? ("completed" as const)
                    : ("ready_dispense" as const),
                patientName: patientName.trim(),
                patientType,
                panelId: patientType === "panel" ? selectedPanel?.id : undefined,
                panelName:
                  patientType === "panel"
                    ? selectedPanel?.companyName
                    : undefined,
                staffId:
                  patientType === "panel" ? staffId.trim() || "-" : undefined,
                paymentMethod:
                  patientType === "panel" ? "panel" : paymentMethod,
                doctorName: activeDoctorName,
                diagnosis: diagnosis.trim(),
                doctorNotes: doctorNotes.trim() || "-",
                prescribedMedicines: [...prescribedList],
                mcGiven,
                mcDays: mcGiven ? Math.max(1, Number(mcDays)) : 0,
                otherDocument,
                feeRm: charge,
                treatedAt: q.treatedAt ?? nowDateTime,
              }
            : q
        )
      : existingConsult
        ? patientQueue
        : [
            ...patientQueue,
            {
              id: `pq-${Date.now()}`,
              queueNumber: `Q-${String(patientQueue.length + 1).padStart(3, "0")}`,
              branchId: activeBranch.id,
              patientName: patientName.trim(),
              patientType,
              panelId: patientType === "panel" ? selectedPanel?.id : undefined,
              panelName:
                patientType === "panel" ? selectedPanel?.companyName : undefined,
              staffId:
                patientType === "panel" ? staffId.trim() || "-" : undefined,
              paymentMethod: patientType === "panel" ? "panel" : paymentMethod,
              complaint: diagnosis.trim(),
              registeredBy: activeDoctorName,
              registeredAt: nowTime,
              status: "ready_dispense" as const,
              doctorName: activeDoctorName,
              diagnosis: diagnosis.trim(),
              doctorNotes: doctorNotes.trim() || "-",
              prescribedMedicines: [...prescribedList],
              mcGiven,
              mcDays: mcGiven ? Math.max(1, Number(mcDays)) : 0,
              otherDocument,
              feeRm: charge,
              treatedAt: nowDateTime,
            },
          ];

    setPatientQueue(updatedQueue);
    writeStoredPatientQueueForBranch(activeBranch.id, updatedQueue);
    setActiveQueueId(null);
    setEditingConsultId(null);
    setLastSavedConsultId(savedConsultId);
    setIsFormOpen(false);
    setPatientName("");
    setStaffId("");
    setDiagnosis("");
    setDoctorNotes("");
    setOtherDocument("None");
    setPrescribedList([]);
    setMcGiven(false);
    setMcDays(1);
    setFeeRm(65);
    setMedPickerSearch("");
    setOverridePatientInfo(false);
    setSuccessMsg(
      existingConsult
        ? lang === "ms"
          ? `Perubahan rawatan ${savedConsult.patientName} berjaya dikemaskini ke Cawangan & HQ!`
          : `Updated treatment for ${savedConsult.patientName} synced to Branch & HQ!`
        : lang === "ms"
          ? `Rawatan ${savedConsult.patientName} selesai! Catatan, ubat & MC telah dihantar ke Kaunter Staf untuk serahan ubat & bayaran.`
          : `Consultation for ${savedConsult.patientName} completed! Notes, medicines & MC sent to Counter Staff for dispensing & payment.`
    );
  };

  const handleEditConsultation = (c: ConsultationRecord) => {
    setSuccessMsg("");
    setEditingConsultId(c.id);

    const matchingQueue = patientQueue.find(
      (q) =>
        q.patientName.trim().toLowerCase() ===
          c.patientName.trim().toLowerCase() &&
        (q.treatedAt === c.timestamp || q.status === "ready_dispense")
    );
    setActiveQueueId(matchingQueue?.id ?? null);
    setPatientName(c.patientName);
    setPatientType(c.patientType);
    if (c.panelName) {
      const matchedPanel = panels.find((p) => p.companyName === c.panelName);
      if (matchedPanel) setSelectedPanelId(matchedPanel.id);
    }
    setStaffId(matchingQueue?.staffId ?? "");
    if (c.paymentMethod === "cash" || c.paymentMethod === "online") {
      setPaymentMethod(c.paymentMethod);
    }
    setDiagnosis(c.diagnosis);
    setDoctorNotes(c.doctorNotes ?? "");
    setOtherDocument(matchingQueue?.otherDocument ?? "None");
    setPrescribedList(c.prescribedMedicines.map((m) => ({ ...m })));
    setMcGiven(c.mcGiven);
    setMcDays(c.mcDays || 1);
    setFeeRm(c.feeRm);
    setActiveInfoModal(null);
    setMedPickerSearch("");
    setOverridePatientInfo(false);
    setIsFormOpen(true);
  };

  const handleSelectQueuePatient = (q: PatientQueueItem) => {
    setSuccessMsg("");
    setEditingConsultId(null);
    setActiveQueueId(q.id);
    setMedPickerSearch("");
    setOverridePatientInfo(false);
    setPatientName(q.patientName);
    setPatientType(q.patientType);
    if (q.panelId) setSelectedPanelId(q.panelId);
    setStaffId(q.staffId ?? "");
    if (q.paymentMethod === "cash" || q.paymentMethod === "online") {
      setPaymentMethod(q.paymentMethod);
    }
    setDiagnosis(q.complaint && q.complaint !== "-" ? q.complaint : "");
    setDoctorNotes("");
    setOtherDocument("None");
    setPrescribedList([]);
    setMcGiven(false);
    setMcDays(1);
    setFeeRm(65);
    setMedPickerSearch("");
    setOverridePatientInfo(false);
    setIsFormOpen(true);
  };

  const handleOpenManualForm = () => {
    setSuccessMsg("");
    setEditingConsultId(null);
    setActiveQueueId(null);
    setMedPickerSearch("");
    setOverridePatientInfo(true);
    setPatientName("");
    setPatientType("walk_in");
    setStaffId("");
    setPaymentMethod("cash");
    setDiagnosis("");
    setDoctorNotes("");
    setOtherDocument("None");
    setPrescribedList([]);
    setMcGiven(false);
    setMcDays(1);
    setFeeRm(65);
    setMedPickerSearch("");
    setOverridePatientInfo(false);
    setIsFormOpen(true);
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading doctor portal...
      </div>
    );
  }

  if (!session || session.role === "hq" || !activeBranch) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Stethoscope className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            {lang === "ms"
              ? "Log Masuk Doktor Diperlukan"
              : "Doctor Sign-In Required"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "ms"
              ? "Sila log masuk sebagai Doktor atau Staf Cawangan untuk merekod rawatan & preskripsi ubat."
              : "Please sign in as a Doctor or Branch Staff to record consultations & prescriptions."}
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

  const renderSidebarContent = () => {
    if (session.role === "branch") {
      return (
        <BranchSidebar
          activeRoute="doctor"
          branchCode={activeBranch.code}
          branchName={activeBranch.name}
          staffName={session.userName}
          staffRole={session.userRole}
          lang={lang}
          waitingCount={
            patientQueue.filter((q) => q.status === "waiting_doctor").length
          }
          panelCount={panels.length}
          onLogout={handleLogout}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      );
    }
    return (
      <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-slate-300 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900">
                Klinik Azhar
              </div>
              <div className="text-[11px] font-medium text-blue-700">
                {activeBranch.code} •{" "}
                {session.role === "doctor"
                  ? lang === "ms"
                    ? "Portal Doktor"
                    : "Doctor Portal"
                  : t.branchPortal}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {session.role === "doctor"
              ? lang === "ms"
                ? "Bilik Rawatan"
                : "Consultation Room"
              : t.branchPortal}
          </div>
          <Link
            href="/doktor"
            className="flex w-full items-center gap-2.5 rounded-xl bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-800 ring-1 ring-blue-600/15"
          >
            <Stethoscope className="h-4 w-4 text-blue-600" />
            {lang === "ms" ? "Rawatan & Ubat Doktor" : "Doctor Consultation"}
          </Link>
        </nav>

        <div className="mx-3 mt-4 rounded-xl border border-slate-300 bg-slate-50 p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {t.signedInAs}
          </div>
          <div className="mt-1.5 text-xs font-bold text-slate-900">
            {activeDoctorName}
          </div>
          <div className="text-[11px] text-slate-500">{activeBranch.name}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.signOut}
          </button>
        </div>
      </div>

      <div className="border-t border-slate-300 p-4">
        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
            isSupabaseConfigured
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          <Database className="h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="truncate font-semibold">
              {isSupabaseConfigured ? "Supabase Live" : "Local Demo Mode"}
            </div>
            <div className="text-[10px] opacity-80">
              {lang === "ms"
                ? "Disambung ke Cawangan & HQ"
                : "Synced to Branch & HQ"}
            </div>
          </div>
        </div>
      </div>
      </div>
    );
  };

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
                    ? `Portal Rawatan Doktor — ${activeBranch.code}`
                    : `Doctor Consultation Portal — ${activeBranch.code}`}
                </h1>
                <p className="text-xs text-slate-500">
                  {lang === "ms"
                    ? "Rekod rawatan & ubat diberi — stok cawangan, tuntutan panel, dan HQ dikemaskini automatik."
                    : "Record treatment & medicines dispensed — branch stock, panel claims, and HQ update automatically."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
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

        <main className="w-full flex-1 space-y-5 p-4 sm:p-6">
          {successMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
              {lastSavedConsultId && (() => {
                const lastConsult = consultations.find(
                  (c) => c.id === lastSavedConsultId
                );
                if (!lastConsult) return null;
                return (
                  <button
                    type="button"
                    onClick={() => handleEditConsultation(lastConsult)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Pencil className="h-3 w-3" />
                    {lang === "ms" ? "Ubah Semula" : "Edit Again"}
                  </button>
                );
              })()}
            </div>
          )}

          {!isFormOpen ? (
            <section className="w-full space-y-4 rounded-2xl border border-slate-300 bg-white p-6 shadow-sm">
              <div className="-mx-6 -mt-6 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-slate-300 bg-gradient-to-r from-blue-50/80 via-slate-50 to-white px-6 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-bold text-slate-900">
                      {lang === "ms"
                        ? "Senarai Pesakit Menunggu"
                        : "Waiting Patients Queue"}
                    </h2>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                      {
                        patientQueue.filter(
                          (q) => q.status === "waiting_doctor"
                        ).length
                      }
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lang === "ms"
                      ? `Doktor Bertugas: ${activeDoctorName} (${activeBranch.code}) • Klik nama pesakit untuk buka borang rawatan.`
                      : `Attending Doctor: ${activeDoctorName} (${activeBranch.code}) • Click a patient's name to open their treatment form.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal("stock")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-amber-50 hover:text-amber-800"
                  >
                    <Pill className="h-3.5 w-3.5 text-amber-600" />
                    {lang === "ms" ? "Semak Stok Ubat" : "Check Medicine Stock"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal("treatments")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-sky-50 hover:text-sky-800"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-sky-600" />
                    {lang === "ms"
                      ? `Rawatan Hari Ini (${consultations.length})`
                      : `Today's Treatments (${consultations.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenManualForm}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {lang === "ms" ? "Pesakit Manual" : "Manual Patient"}
                  </button>
                </div>
              </div>

              {patientQueue.filter((q) => q.status === "waiting_doctor")
                .length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
                  <Stethoscope className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    {lang === "ms"
                      ? "Tiada pesakit menunggu buat masa ini"
                      : "No patients waiting right now"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {lang === "ms"
                      ? "Staf kaunter boleh daftar pesakit baru, atau klik 'Pesakit Manual' untuk mula merawat."
                      : "Counter staff can register new patients, or click 'Manual Patient' to start a consultation."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {patientQueue
                    .filter((q) => q.status === "waiting_doctor")
                    .map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleSelectQueuePatient(q)}
                        className="group flex flex-col justify-between rounded-xl border border-slate-300 bg-slate-50/75 p-4 text-left transition hover:border-blue-500 hover:bg-blue-50/50 hover:shadow-xs"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                              {q.queueNumber}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                q.patientType === "panel"
                                  ? "bg-violet-50 text-violet-700 ring-1 ring-violet-200"
                                  : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
                              }`}
                            >
                              {q.patientType === "panel"
                                ? `Panel: ${q.panelName}`
                                : `Walk-in (${q.paymentMethod})`}
                            </span>
                          </div>
                          <h3 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-blue-800">
                            {q.patientName}
                          </h3>
                          {q.complaint && q.complaint !== "-" && (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                              {lang === "ms" ? "Aduan:" : "Complaint:"}{" "}
                              {q.complaint}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
                          <span>
                            {lang === "ms" ? "Daftar" : "Reg"}: {q.registeredAt}
                          </span>
                          <span className="font-semibold text-blue-700 group-hover:underline">
                            {lang === "ms"
                              ? "Buka Borang Rawatan →"
                              : "Open Treatment Form →"}
                          </span>
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </section>
          ) : (
            <form
              onSubmit={handleCompleteConsultation}
              className="w-full space-y-5 rounded-2xl border border-slate-300 bg-white p-6 shadow-sm"
            >
              <div className="-mx-6 -mt-6 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-slate-300 bg-gradient-to-r from-blue-50/80 via-slate-50 to-white px-6 py-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {lang === "ms" ? "Senarai Pesakit" : "Patient List"}
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        {patientName.trim()
                          ? patientName
                          : lang === "ms"
                            ? "Borang Rawatan & Preskripsi"
                            : "Treatment & Prescription Form"}
                      </h2>
                      {editingConsultId && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-300">
                          {lang === "ms" ? "Mod Kemaskini" : "Edit Mode"}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {lang === "ms"
                        ? `Doktor: ${activeDoctorName} (${activeBranch.code})`
                        : `Doctor: ${activeDoctorName} (${activeBranch.code})`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal("history")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-800"
                  >
                    <History className="h-3.5 w-3.5 text-blue-600" />
                    {lang === "ms"
                      ? `Sejarah (${selectedPatientHistory.length})`
                      : `History (${selectedPatientHistory.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal("stock")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-amber-50 hover:text-amber-800"
                  >
                    <Pill className="h-3.5 w-3.5 text-amber-600" />
                    {lang === "ms" ? "Stok Ubat" : "Medicine Stock"}
                  </button>
                </div>
              </div>

              {/* Patient Info Row (Auto-filled from Counter Staff if queued) */}
              {activeQueueId && !overridePatientInfo ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                        {lang === "ms"
                          ? "Didaftar Staf Kaunter:"
                          : "Registered by Counter Staff:"}
                      </span>{" "}
                      <strong className="text-sm text-slate-900">
                        {patientName}
                      </strong>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        patientType === "panel"
                          ? "bg-violet-100 text-violet-800 ring-1 ring-violet-300"
                          : "bg-white text-slate-700 ring-1 ring-slate-300"
                      }`}
                    >
                      {patientType === "panel"
                        ? `Panel: ${
                            panels.find((p) => p.id === selectedPanelId)
                              ?.companyName ?? "Panel"
                          }${staffId ? ` • ID: ${staffId}` : ""}`
                        : `Walk-in (${paymentMethod === "online" ? "Online / QR" : "Cash"})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOverridePatientInfo(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                  >
                    <Pencil className="h-3 w-3" />
                    {lang === "ms" ? "Tukar Info" : "Edit Info"}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Nama Pesakit" : "Patient Name"}
                    </label>
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="Ahmad Faiz bin Roslan"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Jenis Pesakit" : "Patient Type"}
                    </label>
                    <div className="mt-1 grid grid-cols-2 rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setPatientType("walk_in")}
                        className={`rounded-md py-1.5 transition ${
                          patientType === "walk_in"
                            ? "bg-white text-blue-700 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Walk-in
                      </button>
                      <button
                        type="button"
                        onClick={() => setPatientType("panel")}
                        className={`rounded-md py-1.5 transition ${
                          patientType === "panel"
                            ? "bg-white text-blue-700 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Panel
                      </button>
                    </div>
                  </div>

                  {patientType === "panel" ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          {lang === "ms" ? "Syarikat Panel" : "Panel"}
                        </label>
                        <select
                          value={selectedPanelId}
                          onChange={(e) => setSelectedPanelId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                        >
                          {panels.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.companyName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          {lang === "ms" ? "ID Staf Panel" : "Staff ID"}
                        </label>
                        <input
                          type="text"
                          required
                          value={staffId}
                          onChange={(e) => setStaffId(e.target.value)}
                          placeholder="MBS-1042"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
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
                        <option value="online">
                          {lang === "ms"
                            ? "Online / QR / Kad"
                            : "Online / QR / Card"}
                        </option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Diagnosis & Clinical Notes Side by Side */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === "ms" ? "Sakit / Diagnosis" : "Illness / Diagnosis"}
                  </label>
                  <input
                    type="text"
                    required
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="Upper Respiratory Tract Infection (URTI) / Demam"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === "ms"
                      ? "Catatan Rawatan & Arahan Doktor"
                      : "Doctor's Clinical Notes & Instructions"}
                  </label>
                  <textarea
                    rows={2}
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    placeholder={
                      lang === "ms"
                        ? "Contoh: BP 120/80, suhu 37.8°C. Makan ubat selepas makan."
                        : "Example: BP 120/80, Temp 37.8°C. Take medicine after meals."
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Medicines & Billing/Documents Side by Side */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-300 bg-slate-100/75 p-4">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    {lang === "ms"
                      ? "Ubat Diberi (Tolak Stok Automatik)"
                      : "Medicines Dispensed (Auto-Deduct Stock)"}
                  </label>

                  <div className="mt-2.5 relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={medPickerSearch}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMedPickerSearch(val);
                        const q = val.trim().toLowerCase();
                        const firstMatch = activeBranch.medicineItems.find(
                          (m) => m.name.toLowerCase().includes(q)
                        );
                        if (firstMatch) setPickMedName(firstMatch.name);
                      }}
                      placeholder={
                        lang === "ms"
                          ? "Cari ubat untuk ditambah (contoh: Paracetamol, Cough)..."
                          : "Search medicine to add (e.g. Paracetamol, Cough)..."
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-8 text-xs focus:border-blue-500 focus:outline-none"
                    />
                    {medPickerSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setMedPickerSearch("");
                          if (activeBranch.medicineItems[0]) {
                            setPickMedName(activeBranch.medicineItems[0].name);
                          }
                        }}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {(() => {
                    const q = medPickerSearch.trim().toLowerCase();
                    const filteredMeds = activeBranch.medicineItems.filter(
                      (m) => m.name.toLowerCase().includes(q)
                    );
                    return (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <select
                          value={
                            filteredMeds.some((m) => m.name === pickMedName)
                              ? pickMedName
                              : filteredMeds[0]?.name ?? ""
                          }
                          onChange={(e) => setPickMedName(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                        >
                          {filteredMeds.length === 0 ? (
                            <option value="">
                              {lang === "ms"
                                ? "Tiada ubat sepadan"
                                : "No matching medicine"}
                            </option>
                          ) : (
                            filteredMeds.map((m) => (
                              <option key={m.name} value={m.name}>
                                {m.name} ({lang === "ms" ? "Baki" : "Left"}:{" "}
                                {m.quantity} {m.unit})
                              </option>
                            ))
                          )}
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={pickMedQty}
                          onChange={(e) => setPickMedQty(Number(e.target.value))}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center text-sm font-bold focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={filteredMeds.length === 0}
                          onClick={handleAddPrescribedMed}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t.add}
                        </button>
                      </div>
                    );
                  })()}

                  {prescribedList.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {prescribedList.map((m) => (
                        <span
                          key={m.name}
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-800"
                        >
                          <Pill className="h-3.5 w-3.5 text-blue-600" />
                          {m.name}: {m.quantity} {m.unit}
                          <button
                            type="button"
                            onClick={() => handleRemovePrescribedMed(m.name)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-300 bg-slate-100/75 p-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Cuti Sakit (MC)?" : "Medical Cert (MC)"}
                    </label>
                    <div className="mt-2 flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={mcGiven}
                          onChange={(e) => setMcGiven(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        {lang === "ms" ? "Ya" : "Yes"}
                      </label>
                      {mcGiven && (
                        <input
                          type="number"
                          min={1}
                          max={14}
                          value={mcDays}
                          onChange={(e) => setMcDays(Number(e.target.value))}
                          className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Dokumen" : "Document"}
                    </label>
                    <select
                      value={otherDocument}
                      onChange={(e) => setOtherDocument(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                    >
                      <option value="None">
                        {lang === "ms" ? "Tiada" : "None"}
                      </option>
                      <option value="Referral Letter">
                        {lang === "ms" ? "Surat Rujukan" : "Referral Letter"}
                      </option>
                      <option value="Medical Report">
                        {lang === "ms" ? "Laporan Perubatan" : "Medical Report"}
                      </option>
                      <option value="Lab / Blood Test Slip">
                        {lang === "ms" ? "Slip Ujian Darah" : "Lab Test Slip"}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Jumlah Bil (RM)" : "Total Fee (RM)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={feeRm}
                      onChange={(e) => setFeeRm(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <UserCheck className="h-4 w-4" />
                {editingConsultId
                  ? lang === "ms"
                    ? "Simpan Perubahan Rawatan & Kemaskini Cawangan + HQ"
                    : "Save Treatment Changes & Sync to Branch + HQ"
                  : lang === "ms"
                    ? "Selesai Rawatan & Hantar ke Cawangan + HQ"
                    : "Complete Treatment & Sync to Branch + HQ"}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Click-to-View Modal: Patient History / Medicine Stock / Today's Treatments */}
      {activeInfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl border border-slate-300 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-300 p-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeInfoModal === "history"
                    ? lang === "ms"
                      ? "Sejarah Rekod Pesakit"
                      : "Patient Medical History"
                    : activeInfoModal === "stock"
                      ? lang === "ms"
                        ? `Semakan Stok Ubat (${activeBranch.code})`
                        : `Medicine Stock Availability (${activeBranch.code})`
                      : lang === "ms"
                        ? `Rekod Rawatan Hari Ini (${consultations.length})`
                        : `Today's Completed Treatments (${consultations.length})`}
                </h3>
                {activeInfoModal === "history" && (
                  <p className="text-xs text-slate-500">
                    {patientName.trim() ||
                      (lang === "ms"
                        ? "Tiada pesakit dipilih"
                        : "No patient selected")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveInfoModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {activeInfoModal === "history" && (
                <div className="space-y-2.5">
                  {!patientName.trim() ? (
                    <p className="text-xs text-slate-500">
                      {lang === "ms"
                        ? "Sila pilih atau masukkan nama pesakit terlebih dahulu."
                        : "Please select or enter a patient name first."}
                    </p>
                  ) : selectedPatientHistory.length === 0 ? (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                      {lang === "ms"
                        ? "Tiada rekod rawatan terdahulu untuk pesakit ini (Lawatan Pertama)."
                        : "No previous treatment records found for this patient (First Visit)."}
                    </p>
                  ) : (
                    selectedPatientHistory.map((h) => (
                      <div
                        key={h.id}
                        className="rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span>{h.diagnosis}</span>
                          <span className="font-mono text-[11px] text-blue-700">
                            {h.branchCode}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {h.doctorName} • {h.timestamp}
                        </div>
                        {h.doctorNotes && (
                          <p className="mt-1.5 rounded bg-white px-2.5 py-1.5 text-[11px] text-slate-700 ring-1 ring-slate-200">
                            {h.doctorNotes}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600">
                          <span>
                            {lang === "ms" ? "Ubat:" : "Meds:"}{" "}
                            {h.prescribedMedicines
                              .map((m) => `${m.name} (${m.quantity})`)
                              .join(", ") || "-"}
                          </span>
                          {h.mcGiven && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                              MC {h.mcDays}d
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeInfoModal === "stock" && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={stockSearch}
                      onChange={(e) => setStockSearch(e.target.value)}
                      placeholder={
                        lang === "ms"
                          ? "Cari nama ubat (contoh: Paracetamol, Amoxicillin)..."
                          : "Search medicine name (e.g. Paracetamol, Amoxicillin)..."
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-8 pl-9 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                    {stockSearch && (
                      <button
                        type="button"
                        onClick={() => setStockSearch("")}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {(() => {
                    const query = stockSearch.trim().toLowerCase();
                    const filteredMeds = activeBranch.medicineItems.filter(
                      (m) => m.name.toLowerCase().includes(query)
                    );
                    if (filteredMeds.length === 0) {
                      return (
                        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                          {lang === "ms"
                            ? `Tiada ubat sepadan dengan "${stockSearch}".`
                            : `No medicines matching "${stockSearch}".`}
                        </p>
                      );
                    }
                    return (
                      <div className="divide-y divide-slate-200 rounded-xl border border-slate-300">
                        {filteredMeds.map((m) => (
                          <div
                            key={m.name}
                            className="flex items-center justify-between gap-2 px-4 py-3 text-xs"
                          >
                            <span className="font-semibold text-slate-900">
                              {m.name}
                            </span>
                            <div className="flex items-center gap-2.5">
                              <span className="font-bold text-slate-800">
                                {m.quantity} {m.unit}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STOCK_BADGE[m.status]}`}
                              >
                                {stockLabel[m.status]}
                              </span>
                              {isFormOpen && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPickMedName(m.name);
                                    setActiveInfoModal(null);
                                  }}
                                  className="rounded-md bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                                >
                                  {lang === "ms" ? "Pilih" : "Pick"}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {activeInfoModal === "treatments" && (
                <div className="space-y-2.5">
                  {consultations.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {lang === "ms"
                        ? "Belum ada rawatan direkodkan."
                        : "No treatments recorded yet."}
                    </p>
                  ) : (
                    consultations.slice(0, 15).map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span>{c.patientName}</span>
                          <span className="font-mono text-blue-700">
                            RM {c.feeRm.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-slate-600">
                          {c.diagnosis} • {c.timestamp}
                        </div>
                        {c.doctorNotes && (
                          <div className="mt-1 text-[11px] italic text-slate-700">
                            {lang === "ms" ? "Catatan:" : "Notes:"}{" "}
                            {c.doctorNotes}
                          </div>
                        )}
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>
                            {c.prescribedMedicines
                              .map((m) => `${m.name} (${m.quantity})`)
                              .join(", ") || "Consultation only"}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleEditConsultation(c)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            <Pencil className="h-3 w-3" />
                            {lang === "ms" ? "Ubah" : "Edit"}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-300 p-4">
              <button
                type="button"
                onClick={() => setActiveInfoModal(null)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {lang === "ms" ? "Tutup" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
