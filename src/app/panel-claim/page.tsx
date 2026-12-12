"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Copy,
  Database,
  FileText,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Pill,
  Plus,
  Send,
  Stethoscope,
  Users,
  Wallet,
  X,
} from "lucide-react";
import BranchSidebar from "@/components/BranchSidebar";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import {
  readStoredBranches,
  readStoredLang,
  readStoredLogs,
  readStoredPanels,
  readStoredPanelVisits,
  readStoredSession,
  writeStoredLang,
  writeStoredLogs,
  writeStoredPanelsForBranch,
  writeStoredPanelVisitsForBranch,
  writeStoredSession,
  type AppLang,
  type AuthSession,
} from "@/lib/clinic-store";
import { UI_TEXT } from "@/lib/i18n";
import { generateInitialBranches } from "@/lib/mock-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import type {
  ClinicBranch,
  PanelCompany,
  PanelVisitRecord,
  UpdateLogEntry,
} from "@/lib/types";

function getDayNameFromDate(dateStr: string, lang: AppLang): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString(lang === "ms" ? "ms-MY" : "en-US", {
    weekday: "long",
  });
}

export default function PanelClaimPage() {
  const [branches, setBranches] = useState<ClinicBranch[]>(() =>
    generateInitialBranches()
  );
  const [session, setSession] = useState<AuthSession>(null);
  const [lang, setLang] = useState<AppLang>("en");
  const [isHydrated, setIsHydrated] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const t = UI_TEXT[lang];

  // Panel State
  const [panels, setPanels] = useState<PanelCompany[]>([]);
  const [visits, setVisits] = useState<PanelVisitRecord[]>([]);
  const [selectedPanelId, setSelectedPanelId] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Register New Panel Modal
  const [panelModalOpen, setPanelModalOpen] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newContactPerson, setNewContactPerson] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");

  // Record Panel Visit Modal
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [vPatientName, setVPatientName] = useState("");
  const [vStaffId, setVStaffId] = useState("");
  const [vDate, setVDate] = useState("");
  const [vTime, setVTime] = useState("10:30 AM");
  const [vDiagnosis, setVDiagnosis] = useState("");
  const [vMedicines, setVMedicines] = useState("");
  const [vMcGiven, setVMcGiven] = useState(false);
  const [vMcDays, setVMcDays] = useState(1);
  const [vAmountRm, setVAmountRm] = useState(75);

  // Email Preview Modal
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const storedSession = readStoredSession();
      const storedLang = readStoredLang();
      const storedBranches = readStoredBranches();
      const todayIso = new Date().toISOString();
      setSelectedMonth(todayIso.slice(0, 7));
      setVDate(todayIso.slice(0, 10));
      setLang(storedLang);
      setSession(storedSession);
      setBranches(storedBranches);

      if (storedSession?.role === "branch") {
        const branchPanels = readStoredPanels(storedSession.branchId);
        const branchVisits = readStoredPanelVisits(storedSession.branchId);
        setPanels(branchPanels);
        setVisits(branchVisits);
        setSelectedPanelId(branchPanels[0]?.id ?? "");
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

  const selectedPanel = useMemo(
    () => panels.find((p) => p.id === selectedPanelId) ?? panels[0] ?? null,
    [panels, selectedPanelId]
  );

  const filteredVisits = useMemo(() => {
    if (!selectedPanel) return [];
    return visits
      .filter(
        (v) =>
          v.panelId === selectedPanel.id &&
          (!selectedMonth || v.claimMonth === selectedMonth)
      )
      .sort((a, b) => a.visitDate.localeCompare(b.visitDate));
  }, [visits, selectedPanel, selectedMonth]);

  const totalClaimRm = useMemo(
    () => filteredVisits.reduce((sum, v) => sum + v.amountRm, 0),
    [filteredVisits]
  );

  const totalMcCount = useMemo(
    () => filteredVisits.filter((v) => v.mcGiven).length,
    [filteredVisits]
  );

  const handleRegisterPanel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch) return;
    const created: PanelCompany = {
      id: `panel-${Date.now()}`,
      branchId: loggedInBranch.id,
      companyName: newCompanyName.trim(),
      contactPerson: newContactPerson.trim() || "HR / Accounts Department",
      email: newEmail.trim(),
      phone: newPhone.trim() || "-",
    };
    const nextPanels = [...panels, created];
    setPanels(nextPanels);
    writeStoredPanelsForBranch(loggedInBranch.id, nextPanels);
    setSelectedPanelId(created.id);
    setPanelModalOpen(false);
    setNewCompanyName("");
    setNewContactPerson("");
    setNewEmail("");
    setNewPhone("");
    setFeedbackMsg(
      lang === "ms"
        ? `Panel "${created.companyName}" berjaya didaftarkan!`
        : `Panel "${created.companyName}" registered successfully!`
    );
  };

  const handleAddPanelVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch || !selectedPanel) return;

    const record: PanelVisitRecord = {
      id: `pv-${Date.now()}`,
      branchId: loggedInBranch.id,
      panelId: selectedPanel.id,
      patientName: vPatientName.trim(),
      staffId: vStaffId.trim() || "-",
      visitDate: vDate,
      visitDay: getDayNameFromDate(vDate, lang),
      visitTime: vTime.trim() || "09:00 AM",
      diagnosis: vDiagnosis.trim(),
      medicines: vMedicines.trim(),
      mcGiven: vMcGiven,
      mcDays: vMcGiven ? Math.max(1, Number(vMcDays)) : 0,
      amountRm: Math.max(0, Number(vAmountRm)),
      claimMonth: vDate.slice(0, 7),
    };

    const nextVisits = [record, ...visits];
    setVisits(nextVisits);
    writeStoredPanelVisitsForBranch(loggedInBranch.id, nextVisits);
    setVisitModalOpen(false);
    setVPatientName("");
    setVStaffId("");
    setVDiagnosis("");
    setVMedicines("");
    setVMcGiven(false);
    setVMcDays(1);
    setVAmountRm(75);
    setFeedbackMsg(
      lang === "ms"
        ? `Rekod lawatan panel untuk ${record.patientName} ditambah.`
        : `Panel visit record for ${record.patientName} added.`
    );
  };

  const generatedEmailSubject = useMemo(() => {
    if (!loggedInBranch || !selectedPanel) return "";
    return lang === "ms"
      ? `Tuntutan Bil Panel Bulanan (${selectedMonth}) — ${selectedPanel.companyName} | ${loggedInBranch.code}`
      : `Monthly Panel Medical Claim (${selectedMonth}) — ${selectedPanel.companyName} | ${loggedInBranch.code}`;
  }, [loggedInBranch, selectedPanel, selectedMonth, lang]);

  const generatedEmailBody = useMemo(() => {
    if (!loggedInBranch || !selectedPanel) return "";
    const lines = filteredVisits.map((v, idx) => {
      const mcText = v.mcGiven
        ? lang === "ms"
          ? `Ya (${v.mcDays} hari)`
          : `Yes (${v.mcDays} day(s))`
        : lang === "ms"
          ? "Tiada MC"
          : "No MC";
      return `${idx + 1}. ${v.patientName} (ID: ${v.staffId})
   - ${lang === "ms" ? "Hari & Tarikh" : "Day & Date"}: ${v.visitDay}, ${v.visitDate} | ${lang === "ms" ? "Masa" : "Time"}: ${v.visitTime}
   - ${lang === "ms" ? "Sakit / Diagnosis" : "Illness / Diagnosis"}: ${v.diagnosis}
   - ${lang === "ms" ? "Ubat Diberi" : "Medicines"}: ${v.medicines}
   - MC: ${mcText}
   - ${lang === "ms" ? "Jumlah" : "Amount"}: RM ${v.amountRm.toFixed(2)}`;
    });

    if (lang === "ms") {
      return `Kepada: ${selectedPanel.contactPerson}
${selectedPanel.companyName}

Tuan/Puan,

Berikut adalah penyata tuntutan rawatan perubatan panel bagi bulan ${selectedMonth} daripada ${loggedInBranch.name} (${loggedInBranch.code}):

JUMLAH KESELURUHAN PERLU DIBAYAR: RM ${totalClaimRm.toFixed(2)}
Jumlah Lawatan: ${filteredVisits.length} pesakit
Jumlah MC Dikeluarkan: ${totalMcCount}

SENARAI TERPERINCI PESAKIT:
${lines.length > 0 ? lines.join("\n\n") : "- Tiada rekod lawatan bagi bulan ini."}

Sila buat pembayaran ke akaun rasmi Klinik Azhar dan maklumkan kepada pihak kami setelah pembayaran selesai.

Terima kasih,
${loggedInBranch.name} (${loggedInBranch.phone})`;
    }

    return `To: ${selectedPanel.contactPerson}
${selectedPanel.companyName}

Dear Sir/Madam,

Please find below the monthly corporate panel medical claim statement for ${selectedMonth} from ${loggedInBranch.name} (${loggedInBranch.code}):

TOTAL AMOUNT PAYABLE: RM ${totalClaimRm.toFixed(2)}
Total Patient Visits: ${filteredVisits.length}
Total MC Issued: ${totalMcCount}

ITEMIZED PATIENT VISIT DETAILS:
${lines.length > 0 ? lines.join("\n\n") : "- No patient visits recorded for this month."}

Kindly arrange payment to Klinik Azhar's official account and notify us upon remittance.

Thank you,
${loggedInBranch.name} (${loggedInBranch.phone})`;
  }, [
    loggedInBranch,
    selectedPanel,
    selectedMonth,
    filteredVisits,
    totalClaimRm,
    totalMcCount,
    lang,
  ]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(
        `To: ${selectedPanel?.email ?? ""}\nSubject: ${generatedEmailSubject}\n\n${generatedEmailBody}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleMarkClaimSent = () => {
    if (!loggedInBranch || !selectedPanel || !session || session.role !== "branch") {
      return;
    }
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const existingLogs = readStoredLogs(branches);
    const logEntry: UpdateLogEntry = {
      id: `log-claim-${Date.now()}`,
      branchId: loggedInBranch.id,
      branchCode: loggedInBranch.code,
      branchName: loggedInBranch.name,
      updatedBy: session.userName,
      roleLabel: session.userRole,
      summary: `Sent monthly panel claim to ${selectedPanel.companyName} (${selectedPanel.email}) — RM ${totalClaimRm.toFixed(2)} (${filteredVisits.length} visits)`,
      timestamp: nowTime,
    };
    writeStoredLogs([logEntry, ...existingLogs]);
    setEmailModalOpen(false);
    setFeedbackMsg(
      lang === "ms"
        ? `E-mel tuntutan RM ${totalClaimRm.toFixed(2)} telah dihantar kepada ${selectedPanel.companyName} (${selectedPanel.email})!`
        : `Claim email for RM ${totalClaimRm.toFixed(2)} sent to ${selectedPanel.companyName} (${selectedPanel.email})!`
    );
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading panel claims...
      </div>
    );
  }

  if (!session || session.role !== "branch" || !loggedInBranch) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            {lang === "ms"
              ? "Log Masuk Cawangan Diperlukan"
              : "Branch Sign-In Required"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "ms"
              ? "Sila log masuk sebagai Staf Cawangan untuk menguruskan tuntutan panel."
              : "Please sign in as Branch Staff to manage corporate panel claims."}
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

  const renderSidebarContent = () => (
    <BranchSidebar
      activeRoute="panel"
      branchCode={loggedInBranch.code}
      branchName={loggedInBranch.name}
      staffName={session.userName}
      staffRole={session.userRole}
      lang={lang}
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
                    ? `Tuntutan Panel Korporat — ${loggedInBranch.code}`
                    : `Corporate Panel Claims — ${loggedInBranch.code}`}
                </h1>
                <p className="text-xs text-slate-500">
                  {lang === "ms"
                    ? "Daftar panel, rekod lawatan pesakit panel, dan jana e-mel bil bulanan."
                    : "Register panels, record patient visits, and generate monthly claim emails."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPanelModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5 text-blue-600" />
                {lang === "ms" ? "Daftar Panel Baru" : "Register New Panel"}
              </button>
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
          {feedbackMsg && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {feedbackMsg}
              </span>
              <button
                type="button"
                onClick={() => setFeedbackMsg("")}
                className="font-bold hover:underline"
              >
                ×
              </button>
            </div>
          )}

          {/* Panel Selector & Month Filter */}
          <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Pilih Syarikat Panel" : "Select Panel Company"}
                </label>
                <select
                  value={selectedPanel?.id ?? ""}
                  onChange={(e) => setSelectedPanelId(e.target.value)}
                  className="mt-1 w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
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
                  {lang === "ms" ? "Bulan Tuntutan" : "Claim Month"}
                </label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setVisitModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                {lang === "ms"
                  ? "Rekod Pesakit Panel"
                  : "Record Panel Visit"}
              </button>
              <button
                type="button"
                onClick={() => setEmailModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Mail className="h-4 w-4" />
                {lang === "ms"
                  ? "Jana E-mel & Hantar Tuntutan"
                  : "Generate Email & Send Claim"}
              </button>
            </div>
          </section>

          {/* 3 Panel Claim KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms"
                    ? "Jumlah Perlu Dibayar"
                    : "Total Amount Payable"}
                </span>
                <Wallet className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                RM {totalClaimRm.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {selectedPanel?.email}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-sky-600 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms" ? "Lawatan Pesakit Panel" : "Panel Visits"}
                </span>
                <Users className="h-4 w-4 text-sky-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {filteredVisits.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {selectedPanel?.companyName}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-amber-500 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms" ? "MC Dikeluarkan" : "MC Issued"}
                </span>
                <Building2 className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {totalMcCount}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {selectedPanel?.contactPerson}
              </p>
            </div>
          </section>

          {/* Itemized Panel Visit Table */}
          <section className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white shadow-sm">
            <div className="rounded-t-xl border-b border-slate-300 bg-gradient-to-r from-blue-50/75 via-slate-50 to-white p-5">
              <h2 className="text-base font-bold text-slate-900">
                {lang === "ms"
                  ? `Senarai Pesakit Panel — ${selectedPanel?.companyName ?? ""}`
                  : `Panel Patient Visits — ${selectedPanel?.companyName ?? ""}`}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === "ms"
                  ? "Maklumat penuh pesakit, hari & masa, diagnosis, ubat, status MC, dan caj rawatan."
                  : "Complete record of patient, day & time, illness, medicines, MC status, and amount."}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Pesakit & ID" : "Patient & Staff ID"}
                    </th>
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Hari, Tarikh & Masa" : "Day, Date & Time"}
                    </th>
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Sakit / Diagnosis" : "Illness / Diagnosis"}
                    </th>
                    <th className="px-4 py-3">
                      {lang === "ms" ? "Ubat Diberi" : "Medicines"}
                    </th>
                    <th className="px-4 py-3">MC</th>
                    <th className="px-4 py-3 text-right">
                      {lang === "ms" ? "Bayaran (RM)" : "Amount (RM)"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredVisits.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        {lang === "ms"
                          ? "Tiada rekod lawatan panel bagi bulan ini."
                          : "No panel visits recorded for this month."}
                      </td>
                    </tr>
                  ) : (
                    filteredVisits.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {v.patientName}
                          </div>
                          <div className="font-mono text-xs text-blue-700">
                            ID: {v.staffId}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-semibold text-slate-900">
                            {v.visitDay}, {v.visitDate}
                          </div>
                          <div className="text-slate-500">{v.visitTime}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-800">
                          {v.diagnosis}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {v.medicines}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              v.mcGiven
                                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {v.mcGiven
                              ? lang === "ms"
                                ? `Ya (${v.mcDays} hari)`
                                : `Yes (${v.mcDays}d)`
                              : lang === "ms"
                                ? "Tiada MC"
                                : "No MC"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {v.amountRm.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>

      {/* Register New Panel Modal */}
      {panelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleRegisterPanel}
            className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-300 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {lang === "ms"
                  ? "Daftar Syarikat Panel Baru"
                  : "Register New Panel Company"}
              </h3>
              <button
                type="button"
                onClick={() => setPanelModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Nama Syarikat / Agensi" : "Company / Agency Name"}
                </label>
                <input
                  type="text"
                  required
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="Example: Majlis Bandaraya Sepang"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Pegawai Dihubungi (HR / Akaun)" : "Contact Person (HR / Accounts)"}
                </label>
                <input
                  type="text"
                  required
                  value={newContactPerson}
                  onChange={(e) => setNewContactPerson(e.target.value)}
                  placeholder="Pn. Nurul Huda"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "E-mel Tuntutan Bil" : "Billing / Claim Email"}
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="claim.hr@mbsepang.gov.my"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "No. Telefon" : "Phone Number"}
                </label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="03-83190200"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPanelModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {lang === "ms" ? "Batal" : "Cancel"}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {lang === "ms" ? "Simpan Panel" : "Save Panel"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Panel Patient Visit Modal */}
      {visitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleAddPanelVisit}
            className="w-full max-w-lg rounded-2xl border border-slate-300 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-300 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {lang === "ms"
                  ? `Rekod Lawatan — ${selectedPanel?.companyName ?? ""}`
                  : `Record Visit — ${selectedPanel?.companyName ?? ""}`}
              </h3>
              <button
                type="button"
                onClick={() => setVisitModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Nama Pesakit" : "Patient Name"}
                </label>
                <input
                  type="text"
                  required
                  value={vPatientName}
                  onChange={(e) => setVPatientName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "No. Staf / ID Panel" : "Staff / Panel ID"}
                </label>
                <input
                  type="text"
                  required
                  value={vStaffId}
                  onChange={(e) => setVStaffId(e.target.value)}
                  placeholder="MBS-1045"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Tarikh (Hari Automatik)" : "Date (Auto Day)"}
                </label>
                <input
                  type="date"
                  required
                  value={vDate}
                  onChange={(e) => setVDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Masa Datang (Pukul Berapa)" : "Visit Time"}
                </label>
                <input
                  type="text"
                  required
                  value={vTime}
                  onChange={(e) => setVTime(e.target.value)}
                  placeholder="10:30 AM"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Sakit Apa / Diagnosis" : "Illness / Diagnosis"}
                </label>
                <input
                  type="text"
                  required
                  value={vDiagnosis}
                  onChange={(e) => setVDiagnosis(e.target.value)}
                  placeholder="Demam & Selesema / URTI"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Ubat Apa Diberi" : "Medicines Dispensed"}
                </label>
                <input
                  type="text"
                  required
                  value={vMedicines}
                  onChange={(e) => setVMedicines(e.target.value)}
                  placeholder="Paracetamol 500mg, Cough Syrup"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Diberi MC?" : "MC Issued?"}
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={vMcGiven}
                      onChange={(e) => setVMcGiven(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    {lang === "ms" ? "Ya, beri MC" : "Yes, MC given"}
                  </label>
                  {vMcGiven && (
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={vMcDays}
                      onChange={(e) => setVMcDays(Number(e.target.value))}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold"
                    />
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Jumlah Caj (RM)" : "Claim Amount (RM)"}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={vAmountRm}
                  onChange={(e) => setVAmountRm(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVisitModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {lang === "ms" ? "Batal" : "Cancel"}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {lang === "ms" ? "Simpan Lawatan" : "Save Visit"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Generate Email & Send Claim Modal */}
      {emailModalOpen && selectedPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-300 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-300 p-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {lang === "ms"
                    ? "Jana E-mel Tuntutan Bulanan"
                    : "Generated Monthly Claim Email"}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === "ms" ? "Kepada:" : "To:"}{" "}
                  <strong>{selectedPanel.email}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs">
                <span className="font-semibold text-slate-500">Subject: </span>
                <span className="font-bold text-slate-900">
                  {generatedEmailSubject}
                </span>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-300 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-800">
                {generatedEmailBody}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 p-4">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied
                  ? lang === "ms"
                    ? "Disalin!"
                    : "Copied!"
                  : lang === "ms"
                    ? "Salin Teks E-mel"
                    : "Copy Email Text"}
              </button>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`mailto:${encodeURIComponent(selectedPanel.email)}?subject=${encodeURIComponent(generatedEmailSubject)}&body=${encodeURIComponent(generatedEmailBody)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                  {lang === "ms" ? "Buka Aplikasi E-mel" : "Open Email App"}
                </a>
                <button
                  type="button"
                  onClick={handleMarkClaimSent}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  {lang === "ms" ? "Hantar Tuntutan Sekarang" : "Send Claim Now"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
