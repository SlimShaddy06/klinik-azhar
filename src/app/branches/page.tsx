"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Edit3,
  Eye,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import BranchLiveModal from "@/components/BranchLiveModal";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import {
  readStoredBranches,
  readStoredLang,
  readStoredLogs,
  readStoredSession,
  writeStoredBranches,
  writeStoredLang,
  writeStoredLogs,
  writeStoredSession,
  type AppLang,
  type AuthSession,
} from "@/lib/clinic-store";
import { STOCK_STATUS_LABEL, UI_TEXT } from "@/lib/i18n";
import { computeHqSummary, generateInitialBranches } from "@/lib/mock-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { ClinicBranch, StockStatus, UpdateLogEntry } from "@/lib/types";

const PAGE_SIZE = 20;

const STOCK_BADGE: Record<StockStatus, string> = {
  Sufficient: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  Low: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
  Critical: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
};

type SortOption = "highest_revenue" | "most_patients" | "most_staff" | "code";

export default function BranchesDirectoryPage() {
  const [branches, setBranches] = useState<ClinicBranch[]>(() =>
    generateInitialBranches()
  );
  const [session, setSession] = useState<AuthSession>(null);
  const [lang, setLang] = useState<AppLang>("en");
  const [isHydrated, setIsHydrated] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const t = UI_TEXT[lang];
  const stockLabel = STOCK_STATUS_LABEL[lang];

  // Filters
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | StockStatus>("all");
  const [sortBy, setSortBy] = useState<SortOption>("highest_revenue");
  const [page, setPage] = useState(1);

  // Add New Branch Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newState, setNewState] = useState("Selangor");
  const [newZone, setNewZone] = useState<ClinicBranch["zone"]>("Central");
  const [newPhone, setNewPhone] = useState("03-5510000");
  const [newDoctorsText, setNewDoctorsText] = useState(
    "Dr. Azharul Nizam, Dr. Nur Syafiqah"
  );
  const [newStaffCount, setNewStaffCount] = useState(8);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Selected Branch Detail / Edit Drawer
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [liveInspectBranch, setLiveInspectBranch] =
    useState<ClinicBranch | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStaffCount, setEditStaffCount] = useState(0);
  const [editDoctorsText, setEditDoctorsText] = useState("");
  const [editActive, setEditActive] = useState(true);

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
      setNewCode(`AZH-${String(storedBranches.length + 1).padStart(3, "0")}`);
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

  const summary = useMemo(() => computeHqSummary(branches), [branches]);
  const totalStaffNetwork = useMemo(
    () => branches.reduce((sum, b) => sum + (b.staffCount ?? 0), 0),
    [branches]
  );
  const allStates = useMemo(
    () => Array.from(new Set(branches.map((b) => b.state))).sort(),
    [branches]
  );

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? null,
    [branches, selectedBranchId]
  );

  const openBranchDrawer = (branch: ClinicBranch) => {
    setSelectedBranchId(branch.id);
    setEditName(branch.name);
    setEditPhone(branch.phone);
    setEditStaffCount(branch.staffCount ?? 6);
    setEditDoctorsText(branch.doctorsOnDuty.join(", "));
    setEditActive(branch.isActive);
  };

  const handleAddNewBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || session.role !== "hq") return;

    const cleanCode = newCode.trim().toUpperCase();
    if (!cleanCode) return;
    if (branches.some((b) => b.code.toUpperCase() === cleanCode)) {
      setFeedbackMsg(
        lang === "ms"
          ? `Kod cawangan ${cleanCode} sudah wujud.`
          : `Branch code ${cleanCode} already exists.`
      );
      return;
    }

    const doctorsList = newDoctorsText
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);

    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const created: ClinicBranch = {
      id: `branch-${Date.now()}`,
      code: cleanCode,
      name: newName.trim() || `Klinik Azhar ${newCity.trim()}`,
      state: newState,
      zone: newZone,
      city: newCity.trim() || newState,
      phone: newPhone.trim() || "03-5510000",
      isActive: true,
      patientsToday: 0,
      cashCollectionRm: 0,
      onlineCollectionRm: 0,
      revenueTodayRm: 0,
      doctorsOnDuty: doctorsList,
      staffCount: Math.max(0, Number(newStaffCount)),
      medicineStockStatus: "Sufficient",
      medicineItems: [
        { name: "Paracetamol 500mg", quantity: 100, unit: "boxes", status: "Sufficient" },
        { name: "Amoxicillin 500mg", quantity: 80, unit: "boxes", status: "Sufficient" },
        { name: "Cough Syrup", quantity: 60, unit: "bottles", status: "Sufficient" },
        { name: "Chronic / Insulin Pack", quantity: 40, unit: "packs", status: "Sufficient" },
      ],
      notes: "New branch registered by HQ Admin.",
      updatedBy: session.userName,
      updatedByRole: "HQ Admin",
      lastUpdatedTime: nowTime,
      hasSubmittedToday: true,
    };

    const nextBranches = [created, ...branches];
    setBranches(nextBranches);
    writeStoredBranches(nextBranches);

    const existingLogs = readStoredLogs(nextBranches);
    const logEntry: UpdateLogEntry = {
      id: `log-add-${Date.now()}`,
      branchId: created.id,
      branchCode: created.code,
      branchName: created.name,
      updatedBy: session.userName,
      roleLabel: "HQ Admin",
      summary: `Registered new branch (${doctorsList.length} doctors, ${created.staffCount} staff)`,
      timestamp: nowTime,
    };
    writeStoredLogs([logEntry, ...existingLogs]);

    setAddModalOpen(false);
    setNewCode(`AZH-${String(nextBranches.length + 1).padStart(3, "0")}`);
    setNewName("");
    setNewCity("");
    setFeedbackMsg(
      lang === "ms"
        ? `Cawangan baharu ${created.code} berjaya didaftarkan!`
        : `New branch ${created.code} registered successfully!`
    );
  };

  const handleSaveBranchEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch || !session || session.role !== "hq") return;

    const doctorsList = editDoctorsText
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const nextBranches = branches.map((b) => {
      if (b.id !== selectedBranch.id) return b;
      return {
        ...b,
        name: editName.trim() || b.name,
        phone: editPhone.trim() || b.phone,
        staffCount: Math.max(0, Number(editStaffCount)),
        doctorsOnDuty: doctorsList,
        isActive: editActive,
        updatedBy: session.userName,
        updatedByRole: "HQ Admin",
        lastUpdatedTime: nowTime,
      };
    });

    setBranches(nextBranches);
    writeStoredBranches(nextBranches);

    const existingLogs = readStoredLogs(nextBranches);
    const logEntry: UpdateLogEntry = {
      id: `log-edit-${Date.now()}`,
      branchId: selectedBranch.id,
      branchCode: selectedBranch.code,
      branchName: editName.trim() || selectedBranch.name,
      updatedBy: session.userName,
      roleLabel: "HQ Admin",
      summary: `Updated branch profile (${doctorsList.length} doctors, ${editStaffCount} staff, ${editActive ? "Active" : "Inactive"})`,
      timestamp: nowTime,
    };
    writeStoredLogs([logEntry, ...existingLogs]);

    setSelectedBranchId(null);
    setFeedbackMsg(
      lang === "ms"
        ? `Maklumat ${selectedBranch.code} berjaya dikemaskini.`
        : `Branch ${selectedBranch.code} updated successfully.`
    );
  };

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = branches.filter((b) => {
      if (stockFilter !== "all" && b.medicineStockStatus !== stockFilter) {
        return false;
      }
      if (stateFilter !== "all" && b.state !== stateFilter) {
        return false;
      }
      if (q) {
        return (
          b.code.toLowerCase().includes(q) ||
          b.name.toLowerCase().includes(q) ||
          b.city.toLowerCase().includes(q) ||
          b.state.toLowerCase().includes(q) ||
          b.doctorsOnDuty.some((d) => d.toLowerCase().includes(q))
        );
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "highest_revenue") return b.revenueTodayRm - a.revenueTodayRm;
      if (sortBy === "most_patients") return b.patientsToday - a.patientsToday;
      if (sortBy === "most_staff") return (b.staffCount ?? 0) - (a.staffCount ?? 0);
      return a.code.localeCompare(b.code);
    });

    return list;
  }, [branches, search, stockFilter, stateFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedBranches = filteredBranches.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleExportCsv = () => {
    const headers = [
      "Code",
      "Branch Name",
      "State",
      "Zone",
      "Status",
      "Patients Today",
      "Collection (RM)",
      "Doctors Count",
      "Total Staff",
      "Medicine Stock",
    ];
    const rows = filteredBranches.map((b) => [
      b.code,
      `"${b.name}"`,
      `"${b.state}"`,
      b.zone,
      b.isActive ? "Active" : "Inactive",
      b.patientsToday,
      b.revenueTodayRm,
      b.doctorsOnDuty.length,
      b.staffCount ?? 0,
      b.medicineStockStatus,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `klinik-azhar-branches-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading branch directory...
      </div>
    );
  }

  if (!session || session.role !== "hq") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            {lang === "ms" ? "Akses HQ Admin Sahaja" : "HQ Admin Access Only"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "ms"
              ? "Direktori 500 cawangan hanya boleh diakses oleh Admin HQ."
              : "The 500-Branch Directory is restricted to HQ Admin."}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <LogIn className="h-4 w-4" />
            {lang === "ms" ? "Ke Halaman Utama" : "Go to Home / Sign In"}
          </Link>
        </div>
      </div>
    );
  }

  const renderSidebarContent = () => (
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
                {t.hqAdminPortal}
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
            {t.groupCommand}
          </div>
          <Link
            href="/"
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <LayoutDashboard className="h-4 w-4 text-slate-400" />
            {t.navOverview}
          </Link>
          <Link
            href="/branches"
            className="flex w-full items-center justify-between rounded-xl bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-800 ring-1 ring-blue-600/15"
          >
            <span className="flex items-center gap-2.5">
              <Building2 className="h-4 w-4 text-blue-600" />
              {t.navDirectory}
            </span>
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
              {branches.length}
            </span>
          </Link>
          <Link
            href="/stok-ubat"
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <span className="flex items-center gap-2.5">
              <Pill className="h-4 w-4 text-slate-400" />
              {t.medicineStock}
            </span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              {summary.lowStockBranches + summary.criticalStockBranches}
            </span>
          </Link>
        </nav>

        <div className="mx-3 mt-4 rounded-xl border border-slate-300 bg-slate-50 p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {t.signedInAs}
          </div>
          <div className="mt-1.5 text-xs font-bold text-slate-900">
            {session.userName}
          </div>
          <div className="text-[11px] text-slate-500">{t.fullAccess500}</div>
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
              {branches.length} {lang === "ms" ? "cawangan" : "branches"}
            </div>
          </div>
        </div>
      </div>
    </div>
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
                  {t.directoryTitle}
                </h1>
                <p className="text-xs text-slate-500">
                  {lang === "ms"
                    ? "Daftar cawangan baru, pantau prestasi, jumlah doktor & jumlah staf."
                    : "Register new branches, monitor performance, doctor count & total staff."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                {lang === "ms" ? "Tambah Cawangan Baru" : "Add New Branch"}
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
                className="text-emerald-700 hover:underline"
              >
                ×
              </button>
            </div>
          )}

          {/* 4 Branch Network KPIs */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms" ? "Jumlah Cawangan" : "Total Branches"}
                </span>
                <Building2 className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {branches.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {summary.activeBranches}{" "}
                {lang === "ms" ? "aktif beroperasi" : "active branches"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-sky-600 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms" ? "Jumlah Doktor" : "Total Doctors"}
                </span>
                <Stethoscope className="h-4 w-4 text-sky-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {summary.totalDoctorsOnDuty.toLocaleString("en-US")}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {lang === "ms" ? "Bertugas hari ini" : "On duty today"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-indigo-600 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms" ? "Jumlah Staf Klinik" : "Total Clinic Staff"}
                </span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {totalStaffNetwork.toLocaleString("en-US")}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {lang === "ms"
                  ? "Jururawat, kaunter & farmasi"
                  : "Nurses, front desk & pharmacy"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 border-t-4 border-t-emerald-600 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {lang === "ms" ? "Status Operasi" : "Network Health"}
                </span>
                <Activity className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-emerald-700">
                {Math.round(
                  (summary.activeBranches / Math.max(1, branches.length)) * 100
                )}
                %
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {branches.length - summary.activeBranches}{" "}
                {lang === "ms" ? "cawangan tidak aktif" : "inactive branches"}
              </p>
            </div>
          </section>

          {/* Directory Table */}
          <section className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white shadow-sm">
            <div className="rounded-t-xl border-b border-slate-300 bg-gradient-to-r from-blue-50/75 via-slate-50 to-white p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {t.directoryTitle} ({filteredBranches.length})
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder={t.searchPlaceholder}
                      className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <select
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="all">{t.allStates}</option>
                    {allStates.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="highest_revenue">Highest Collection</option>
                    <option value="most_patients">Most Patients</option>
                    <option value="most_staff">Most Staff</option>
                    <option value="code">Branch Code (AZH-001)</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-blue-600" />
                    {t.exportCsv}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {(["all", "Sufficient", "Low", "Critical"] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStockFilter(st);
                        setPage(1);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        stockFilter === st
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st === "all"
                        ? lang === "ms"
                          ? "Semua"
                          : "All"
                        : stockLabel[st]}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">{t.colBranch}</th>
                    <th className="px-4 py-3 text-right">{t.colPatients}</th>
                    <th className="px-4 py-3 text-right">{t.colCollection}</th>
                    <th className="px-4 py-3">{t.colDoctors}</th>
                    <th className="px-4 py-3 text-right">
                      {lang === "ms" ? "Staf" : "Staff"}
                    </th>
                    <th className="px-4 py-3">{t.colStock}</th>
                    <th className="px-4 py-3 text-right">{t.colAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedBranches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-700">
                            {b.code}
                          </span>
                          {!b.isActive && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Inactive
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-slate-900">
                          {b.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {b.state} • {b.zone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {b.patientsToday}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {b.revenueTodayRm.toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-bold text-slate-800">
                          {b.doctorsOnDuty.length}{" "}
                          {lang === "ms" ? "doktor" : "doctors"}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {b.doctorsOnDuty.join(", ") || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-800">
                        {b.staffCount ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STOCK_BADGE[b.medicineStockStatus]}`}
                        >
                          {stockLabel[b.medicineStockStatus]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLiveInspectBranch(b)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            <Eye className="h-3 w-3" />
                            {lang === "ms" ? "Live Data" : "Live Data"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openBranchDrawer(b)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3 w-3" />
                            {lang === "ms" ? "Urus / Edit" : "Manage / Edit"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 px-5 py-3.5">
              <p className="text-xs text-slate-500">
                Page <span className="font-semibold">{safePage}</span> /{" "}
                <span className="font-semibold">{totalPages}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  {t.previous}
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  {t.next}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* Add New Branch Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleAddNewBranch}
            className="w-full max-w-lg rounded-2xl border border-slate-300 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-300 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {lang === "ms"
                  ? "Daftar Cawangan Klinik Azhar Baru"
                  : "Register New Klinik Azhar Branch"}
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Branch Code
                </label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Phone
                </label>
                <input
                  type="text"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Branch Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Example: Klinik Azhar Cyberjaya #501"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Cyberjaya"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  State
                </label>
                <input
                  type="text"
                  required
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Zone
                </label>
                <select
                  value={newZone}
                  onChange={(e) =>
                    setNewZone(e.target.value as ClinicBranch["zone"])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="Central">Central</option>
                  <option value="Northern">Northern</option>
                  <option value="Southern">Southern</option>
                  <option value="East Coast">East Coast</option>
                  <option value="Borneo">Borneo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Total Staff Count
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newStaffCount}
                  onChange={(e) => setNewStaffCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Doctors Assigned (comma-separated)
                </label>
                <input
                  type="text"
                  value={newDoctorsText}
                  onChange={(e) => setNewDoctorsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Save New Branch
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Slide-over Branch Performance & Edit Drawer */}
      {selectedBranch && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveBranchEdit}
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-300 p-5">
              <div>
                <span className="font-mono text-xs font-bold text-blue-700">
                  {selectedBranch.code}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedBranch.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedBranch.city}, {selectedBranch.state}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBranchId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Performance Snapshot */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-300 p-3">
                  <div className="text-[11px] text-slate-500">Patients</div>
                  <div className="mt-1 text-lg font-bold text-slate-900">
                    {selectedBranch.patientsToday}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-300 p-3">
                  <div className="text-[11px] text-slate-500">Collection</div>
                  <div className="mt-1 text-lg font-bold text-blue-700">
                    RM {selectedBranch.revenueTodayRm.toLocaleString("en-US")}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-300 p-3">
                  <div className="text-[11px] text-slate-500">Stock</div>
                  <div className="mt-1 text-sm font-bold text-slate-900">
                    {stockLabel[selectedBranch.medicineStockStatus]}
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-300 bg-slate-50 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Edit Branch Profile &amp; Staffing
                </h4>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Branch Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Total Staff Count
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editStaffCount}
                      onChange={(e) =>
                        setEditStaffCount(Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Doctors On Duty (comma-separated)
                  </label>
                  <textarea
                    rows={2}
                    value={editDoctorsText}
                    onChange={(e) => setEditDoctorsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Branch Active &amp; Operating
                </label>
              </div>
            </div>

            <div className="flex gap-2 border-t border-slate-300 p-4">
              <button
                type="button"
                onClick={() => setSelectedBranchId(null)}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Save Branch Changes
              </button>
            </div>
          </form>
        </div>
      )}
      <BranchLiveModal
        branch={liveInspectBranch}
        lang={lang}
        onClose={() => setLiveInspectBranch(null)}
      />
    </div>
  );
}
