"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Database,
  Download,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Package,
  Pill,
  Plus,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import {
  readStoredBranches,
  readStoredLang,
  readStoredLogs,
  readStoredSession,
  readStoredStockMovements,
  writeStoredBranches,
  writeStoredLang,
  writeStoredLogs,
  writeStoredSession,
  writeStoredStockMovements,
  type AppLang,
  type AuthSession,
  type StockMovementRecord,
} from "@/lib/clinic-store";
import BranchSidebar from "@/components/BranchSidebar";
import IdleLogoutGuard from "@/components/IdleLogoutGuard";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { STOCK_STATUS_LABEL, UI_TEXT } from "@/lib/i18n";
import {
  computeHqSummary,
  deriveOverallStockStatus,
  generateInitialBranches,
} from "@/lib/mock-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import type {
  ClinicBranch,
  MedicineStockItem,
  StockStatus,
  UpdateLogEntry,
} from "@/lib/types";

const PAGE_SIZE = 20;

const STOCK_BADGE: Record<StockStatus, string> = {
  Sufficient: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  Low: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
  Critical: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
};

export default function MedicineStockPage() {
  const [branches, setBranches] = useState<ClinicBranch[]>(() =>
    generateInitialBranches()
  );
  const [session, setSession] = useState<AuthSession>(null);
  const [lang, setLang] = useState<AppLang>("en");
  const t = UI_TEXT[lang];
  const stockLabel = STOCK_STATUS_LABEL[lang];
  const [isHydrated, setIsHydrated] = useState(false);

  const handleLanguageChange = (nextLang: AppLang) => {
    setLang(nextLang);
    writeStoredLang(nextLang);
  };
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // HQ Medicine Stock Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StockStatus>("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [medicineFilter, setMedicineFilter] = useState("all");
  const [page, setPage] = useState(1);

  // Branch Stock Form
  const [branchMedicines, setBranchMedicines] = useState<MedicineStockItem[]>(
    []
  );
  const [newMedName, setNewMedName] = useState("");
  const [newMedQty, setNewMedQty] = useState(50);
  const [newMedUnit, setNewMedUnit] = useState("boxes");
  const [saveMsg, setSaveMsg] = useState("");
  const [stockMovements, setStockMovements] = useState<StockMovementRecord[]>(
    []
  );
  const [takeMedName, setTakeMedName] = useState("");
  const [takeQty, setTakeQty] = useState(1);
  const [takeBy, setTakeBy] = useState("");
  const [takeNote, setTakeNote] = useState("");

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const storedSession = readStoredSession();
      const storedLang = readStoredLang();
      const storedBranches = readStoredBranches();
      const storedMovements = readStoredStockMovements();
      setLang(storedLang);
      setSession(storedSession);
      setBranches(storedBranches);
      setStockMovements(storedMovements);

      if (storedSession?.role === "branch") {
        const found = storedBranches.find(
          (b) => b.id === storedSession.branchId
        );
        if (found) {
          setBranchMedicines(found.medicineItems.map((m) => ({ ...m })));
          setTakeMedName(found.medicineItems[0]?.name ?? "");
        }
        setTakeBy(storedSession.userName);
      }
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(() => computeHqSummary(branches), [branches]);
  const allStates = useMemo(
    () => Array.from(new Set(branches.map((b) => b.state))).sort(),
    [branches]
  );

  const allMedicineNames = useMemo(() => {
    const names = new Set<string>();
    for (const b of branches) {
      for (const m of b.medicineItems) {
        names.add(m.name);
      }
    }
    return Array.from(names).sort();
  }, [branches]);

  const loggedInBranch = useMemo(() => {
    if (!session || session.role !== "branch") return null;
    return branches.find((b) => b.id === session.branchId) ?? null;
  }, [branches, session]);

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches
      .filter((b) => {
        if (statusFilter !== "all" && b.medicineStockStatus !== statusFilter) {
          return false;
        }
        if (stateFilter !== "all" && b.state !== stateFilter) {
          return false;
        }
        if (
          medicineFilter !== "all" &&
          !b.medicineItems.some(
            (m) => m.name === medicineFilter && m.status !== "Sufficient"
          )
        ) {
          return false;
        }
        if (q) {
          return (
            b.code.toLowerCase().includes(q) ||
            b.name.toLowerCase().includes(q) ||
            b.city.toLowerCase().includes(q) ||
            b.state.toLowerCase().includes(q) ||
            b.medicineItems.some((m) => m.name.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => {
        const rank: Record<StockStatus, number> = {
          Critical: 0,
          Low: 1,
          Sufficient: 2,
        };
        return rank[a.medicineStockStatus] - rank[b.medicineStockStatus];
      });
  }, [branches, search, statusFilter, stateFilter, medicineFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedBranches = filteredBranches.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleLogout = () => {
    writeStoredSession(null);
    setSession(null);
  };

  const handleMedicineChange = (
    idx: number,
    field: "quantity" | "status",
    value: number | StockStatus
  ) => {
    setBranchMedicines((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === "quantity") {
          const qty = Math.max(0, Number(value));
          const autoStatus: StockStatus =
            qty <= 10 ? "Critical" : qty <= 25 ? "Low" : "Sufficient";
          return { ...item, quantity: qty, status: autoStatus };
        }
        return { ...item, status: value as StockStatus };
      })
    );
  };

  const handleAddMedicineItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newMedName.trim();
    if (!name) return;
    const qty = Math.max(0, Number(newMedQty));
    const status: StockStatus =
      qty <= 10 ? "Critical" : qty <= 25 ? "Low" : "Sufficient";

    setBranchMedicines((prev) => [
      ...prev,
      {
        name,
        quantity: qty,
        unit: newMedUnit.trim() || "boxes",
        status,
      },
    ]);
    setNewMedName("");
    setNewMedQty(50);
  };

  const handleSaveBranchStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch || !session || session.role !== "branch") return;

    const overallStatus = deriveOverallStockStatus(branchMedicines);
    const now = new Date();
    const nowDateTime = now.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const updatedBranches = branches.map((b) => {
      if (b.id !== loggedInBranch.id) return b;
      return {
        ...b,
        medicineItems: branchMedicines.map((m) => ({ ...m })),
        medicineStockStatus: overallStatus,
        updatedBy: session.userName,
        updatedByRole: session.userRole,
        lastUpdatedTime: nowDateTime,
        hasSubmittedToday: true,
      };
    });

    setBranches(updatedBranches);
    writeStoredBranches(updatedBranches);

    // Record stock movement entries for any changed or newly added items
    const changedMovements: StockMovementRecord[] = [];
    branchMedicines.forEach((med, idx) => {
      const prevMed = loggedInBranch.medicineItems.find(
        (m) => m.name === med.name
      );
      if (!prevMed) {
        changedMovements.push({
          id: `sm-add-${now.getTime()}-${idx}`,
          branchId: loggedInBranch.id,
          branchCode: loggedInBranch.code,
          medicineName: med.name,
          actionType: "added",
          quantityChanged: med.quantity,
          remainingBalance: med.quantity,
          unit: med.unit,
          actorName: session.userName,
          note: "New medicine added",
          dateTime: nowDateTime,
        });
      } else if (prevMed.quantity !== med.quantity) {
        const diff = med.quantity - prevMed.quantity;
        changedMovements.push({
          id: `sm-upd-${now.getTime()}-${idx}`,
          branchId: loggedInBranch.id,
          branchCode: loggedInBranch.code,
          medicineName: med.name,
          actionType: diff < 0 ? "taken" : "updated",
          quantityChanged: Math.abs(diff),
          remainingBalance: med.quantity,
          unit: med.unit,
          actorName: session.userName,
          note:
            diff < 0
              ? `Balance reduced (${prevMed.quantity} → ${med.quantity})`
              : `Stock updated (${prevMed.quantity} → ${med.quantity})`,
          dateTime: nowDateTime,
        });
      }
    });

    if (changedMovements.length === 0) {
      changedMovements.push({
        id: `sm-chk-${now.getTime()}`,
        branchId: loggedInBranch.id,
        branchCode: loggedInBranch.code,
        medicineName:
          lang === "ms" ? "Semua Item Stok" : "All Stock Items",
        actionType: "updated",
        quantityChanged: 0,
        remainingBalance: branchMedicines.reduce((a, b) => a + b.quantity, 0),
        unit: "total",
        actorName: session.userName,
        note: `Stock verified (${overallStatus})`,
        dateTime: nowDateTime,
      });
    }

    const nextMovements = [...changedMovements, ...stockMovements];
    setStockMovements(nextMovements);
    writeStoredStockMovements(nextMovements);

    const stockSummaryText = branchMedicines
      .map((m) => `${m.name}: ${m.quantity} ${m.unit} left`)
      .join(", ");

    const existingLogs = readStoredLogs(updatedBranches);
    const newLog: UpdateLogEntry = {
      id: `log-stock-${now.getTime()}`,
      branchId: loggedInBranch.id,
      branchCode: loggedInBranch.code,
      branchName: loggedInBranch.name,
      updatedBy: session.userName,
      roleLabel: session.userRole,
      summary: `Updated remaining stock (${overallStatus}): ${stockSummaryText}`,
      timestamp: nowDateTime,
    };
    writeStoredLogs([newLog, ...existingLogs]);

    setSaveMsg(
      lang === "ms"
        ? `Stok ubat ${loggedInBranch.code} dikemaskini oleh ${session.userName} pada ${nowDateTime}.`
        : `Medicine stock for ${loggedInBranch.code} updated by ${session.userName} on ${nowDateTime}.`
    );
  };

  const handleRecordStockTaken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch || !session || session.role !== "branch" || !takeMedName)
      return;

    const qtyTaken = Math.max(1, Number(takeQty));
    const now = new Date();
    const nowDateTime = now.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const nextMeds = branchMedicines.map((m) => {
      if (m.name !== takeMedName) return m;
      const remaining = Math.max(0, m.quantity - qtyTaken);
      const status: StockStatus =
        remaining <= 10 ? "Critical" : remaining <= 25 ? "Low" : "Sufficient";
      return { ...m, quantity: remaining, status };
    });

    const targetMed = nextMeds.find((m) => m.name === takeMedName);
    if (!targetMed) return;

    setBranchMedicines(nextMeds);
    const overallStatus = deriveOverallStockStatus(nextMeds);
    const actor = takeBy.trim() || session.userName;

    const updatedBranches = branches.map((b) => {
      if (b.id !== loggedInBranch.id) return b;
      return {
        ...b,
        medicineItems: nextMeds.map((m) => ({ ...m })),
        medicineStockStatus: overallStatus,
        updatedBy: actor,
        updatedByRole: session.userRole,
        lastUpdatedTime: nowDateTime,
        hasSubmittedToday: true,
      };
    });
    setBranches(updatedBranches);
    writeStoredBranches(updatedBranches);

    const newMovement: StockMovementRecord = {
      id: `sm-take-${now.getTime()}`,
      branchId: loggedInBranch.id,
      branchCode: loggedInBranch.code,
      medicineName: targetMed.name,
      actionType: "taken",
      quantityChanged: qtyTaken,
      remainingBalance: targetMed.quantity,
      unit: targetMed.unit,
      actorName: actor,
      note: takeNote.trim() || "Dispensed / Taken at counter",
      dateTime: nowDateTime,
    };
    const nextMovements = [newMovement, ...stockMovements];
    setStockMovements(nextMovements);
    writeStoredStockMovements(nextMovements);

    const existingLogs = readStoredLogs(updatedBranches);
    writeStoredLogs([
      {
        id: `log-take-${now.getTime()}`,
        branchId: loggedInBranch.id,
        branchCode: loggedInBranch.code,
        branchName: loggedInBranch.name,
        updatedBy: actor,
        roleLabel: session.userRole,
        summary: `Taken ${qtyTaken} ${targetMed.unit} of ${targetMed.name} (Left: ${targetMed.quantity} ${targetMed.unit}) • ${takeNote.trim() || "Counter"}`,
        timestamp: nowDateTime,
      },
      ...existingLogs,
    ]);

    setTakeQty(1);
    setTakeNote("");
    setSaveMsg(
      lang === "ms"
        ? `Rekod diambil disimpan: ${qtyTaken} ${targetMed.unit} ${targetMed.name} oleh ${actor} (${nowDateTime}). Baki: ${targetMed.quantity} ${targetMed.unit}.`
        : `Stock taken recorded: ${qtyTaken} ${targetMed.unit} of ${targetMed.name} by ${actor} (${nowDateTime}). Left: ${targetMed.quantity} ${targetMed.unit}.`
    );
  };

  const handleExportStockCsv = () => {
    const headers = [
      "Code",
      "Branch Name",
      "State",
      "Overall Status",
      "Medicine Stock Details",
      "Updated By",
      "Updated At",
    ];
    const rows = filteredBranches.map((b) => [
      b.code,
      `"${b.name}"`,
      `"${b.state}"`,
      b.medicineStockStatus,
      `"${b.medicineItems.map((m) => `${m.name}: ${m.quantity} ${m.unit} (${m.status})`).join("; ")}"`,
      `"${b.updatedBy}"`,
      b.lastUpdatedTime,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `klinik-azhar-medicine-stock-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading medicine stock page...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Pill className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            Sign In Required
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Please sign in as HQ Admin or Branch Staff to access the Medicine
            Stock page.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <LogIn className="h-4 w-4" />
            Go to Sign In Page
          </Link>
        </div>
      </div>
    );
  }

  const renderSidebarContent = () => {
    if (session.role === "branch" && loggedInBranch) {
      return (
        <BranchSidebar
          activeRoute="stock"
          branchCode={loggedInBranch.code}
          branchName={loggedInBranch.name}
          staffName={session.userName}
          staffRole={session.userRole}
          lang={lang}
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
                {session.role === "hq"
                  ? "HQ Admin Portal"
                  : `Branch ${loggedInBranch?.code ?? ""}`}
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
            {session.role === "hq" ? t.hqAdminPortal : t.branchPortal}
          </div>
          <Link
            href="/"
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            {session.role === "hq" ? (
              <>
                <LayoutDashboard className="h-4 w-4 text-slate-400" />
                {t.navOverview}
              </>
            ) : (
              <>
                <ClipboardList className="h-4 w-4 text-slate-400" />
                {t.dailyUpdate}
              </>
            )}
          </Link>
          <Link
            href="/stok-ubat"
            className="flex w-full items-center justify-between rounded-xl bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-800 ring-1 ring-blue-600/15"
          >
            <span className="flex items-center gap-2.5">
              <Pill className="h-4 w-4 text-blue-600" />
              {t.medicineStock}
            </span>
            {session.role === "hq" && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {summary.lowStockBranches + summary.criticalStockBranches}
              </span>
            )}
          </Link>
          {session.role === "branch" && (
            <>
              <Link
                href="/daftar-pesakit"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Building2 className="h-4 w-4 text-slate-400" />
                {lang === "ms" ? "Daftar Pesakit" : "Patient Registration"}
              </Link>
              <Link
                href="/panel-claim"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <ClipboardList className="h-4 w-4 text-slate-400" />
                {lang === "ms" ? "Tuntutan Panel" : "Panel Claims"}
              </Link>
              <Link
                href="/doktor"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Stethoscope className="h-4 w-4 text-slate-400" />
                {lang === "ms" ? "Rawatan Doktor" : "Doctor Consultation"}
              </Link>
            </>
          )}
        </nav>

        <div className="mx-3 mt-4 rounded-xl border border-slate-300 bg-slate-50 p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {t.signedInAs}
          </div>
          <div className="mt-1.5 text-xs font-bold text-slate-900">
            {session.role === "doctor" ? session.doctorName : session.userName}
          </div>
          <div className="text-[11px] text-slate-500">
            {session.role === "hq"
              ? t.fullAccess500
              : session.role === "doctor"
                ? `${loggedInBranch?.name ?? ""} (Doctor)`
                : `${loggedInBranch?.name ?? ""} (${session.userRole})`}
          </div>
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
            <div className="text-[10px] opacity-80">Medicine Stock Page</div>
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
                  {session.role === "hq"
                    ? t.stockPageTitleHq
                    : `${t.medicineStock} — ${loggedInBranch?.code}`}
                </h1>
                <p className="text-xs text-slate-500">
                  {session.role === "hq"
                    ? t.stockPageSubHq
                    : t.stockPageSubBranch}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <IdleLogoutGuard
                timeoutMinutes={session.role === "hq" ? 30 : 15}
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
          {session.role === "branch" && loggedInBranch ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveBranchStock}
                className="space-y-4 rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-6 shadow-sm lg:col-span-8"
              >
                <div className="-mx-6 -mt-6 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-slate-300 bg-gradient-to-r from-blue-50/75 via-slate-50 to-white px-6 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {lang === "ms"
                        ? "Kemas Kini Baki Stok Ubat"
                        : "Update Remaining Medicine Stock"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {lang === "ms"
                        ? "Masukkan baki stok ubat semasa atau guna butang +/- pantas."
                        : "Enter the remaining stock balance at your branch or use the quick +/- buttons."}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-blue-50 px-3 py-1 font-mono text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                      {loggedInBranch.code}
                    </span>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[11px] font-medium text-slate-500">
                      <Clock className="h-3 w-3 text-blue-600" />
                      <span>
                        {lang === "ms" ? "Kemaskini:" : "Updated:"}{" "}
                        {loggedInBranch.lastUpdatedTime} (
                        {loggedInBranch.updatedBy})
                      </span>
                    </div>
                  </div>
                </div>

                {saveMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    {saveMsg}
                  </div>
                )}

                <div className="divide-y divide-slate-200 rounded-xl border border-slate-300">
                  {branchMedicines.map((med, idx) => (
                    <div
                      key={`${med.name}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {med.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>
                            Remaining:{" "}
                            <strong className="text-slate-800">
                              {med.quantity} {med.unit}
                            </strong>
                          </span>
                          {med.batchNo && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                              {med.batchNo}
                            </span>
                          )}
                          {med.expiryDate && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                med.expiryDate <= "2027-02-15"
                                  ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              Exp: {med.expiryDate}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              handleMedicineChange(
                                idx,
                                "quantity",
                                med.quantity - 5
                              )
                            }
                            className="border-r border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleMedicineChange(
                                idx,
                                "quantity",
                                med.quantity - 1
                              )
                            }
                            className="border-r border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            -1
                          </button>
                          <input
                            type="number"
                            min={0}
                            aria-label={`Remaining stock for ${med.name}`}
                            value={med.quantity}
                            onChange={(e) =>
                              handleMedicineChange(
                                idx,
                                "quantity",
                                Number(e.target.value)
                              )
                            }
                            className="w-16 px-2 py-1.5 text-center text-sm font-bold text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleMedicineChange(
                                idx,
                                "quantity",
                                med.quantity + 1
                              )
                            }
                            className="border-l border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleMedicineChange(
                                idx,
                                "quantity",
                                med.quantity + 5
                              )
                            }
                            className="border-l border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            +5
                          </button>
                        </div>

                        <span className="text-xs text-slate-500">
                          {med.unit}
                        </span>

                        <select
                          value={med.status}
                          onChange={(e) =>
                            handleMedicineChange(
                              idx,
                              "status",
                              e.target.value as StockStatus
                            )
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${STOCK_BADGE[med.status]}`}
                        >
                          <option value="Sufficient">Sufficient</option>
                          <option value="Low">Low</option>
                          <option value="Critical">Critical</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Save Stock to HQ
                  </button>
                </div>
              </form>

              <div className="space-y-4 lg:col-span-4">
                <form
                  onSubmit={handleRecordStockTaken}
                  className="space-y-3 rounded-2xl border border-slate-300 border-t-4 border-t-amber-500 bg-white p-5 shadow-sm"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === "ms"
                      ? "Rekod Ubat Diambil"
                      : "Record Medicine Taken"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {lang === "ms"
                      ? "Tolak stok serta-merta & rekod tarikh, kuantiti dan nama pengambil."
                      : "Deduct stock immediately & log date, quantity, and staff name."}
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Pilih Ubat" : "Select Medicine"}
                    </label>
                    <select
                      value={takeMedName}
                      onChange={(e) => setTakeMedName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                    >
                      {branchMedicines.map((m) => (
                        <option key={m.name} value={m.name}>
                          {m.name} ({lang === "ms" ? "Baki" : "Left"}:{" "}
                          {m.quantity} {m.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {lang === "ms" ? "Kuantiti Diambil" : "Qty Taken"}
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={takeQty}
                        onChange={(e) => setTakeQty(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {lang === "ms" ? "Diambil Oleh" : "Taken By"}
                      </label>
                      <input
                        type="text"
                        required
                        value={takeBy}
                        onChange={(e) => setTakeBy(e.target.value)}
                        placeholder={session.userName}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Tujuan / Catatan" : "Reason / Note"}
                    </label>
                    <input
                      type="text"
                      value={takeNote}
                      onChange={(e) => setTakeNote(e.target.value)}
                      placeholder={
                        lang === "ms"
                          ? "Contoh: Pesakit kaunter / Bilik Doktor 1"
                          : "Example: Counter dispensing / Consultation Room 1"
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Pill className="h-4 w-4" />
                    {lang === "ms"
                      ? "Rekod Pengambilan Ubat"
                      : "Record Stock Taken"}
                  </button>
                </form>

                <form
                  onSubmit={handleAddMedicineItem}
                  className="h-fit space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === "ms"
                      ? "Tambah Item Ubat Baru"
                      : "Add New Medicine Item"}
                  </h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Nama Ubat" : "Medicine Name"}
                    </label>
                    <input
                      type="text"
                      required
                      value={newMedName}
                      onChange={(e) => setNewMedName(e.target.value)}
                      placeholder="Example: Loratadine 10mg"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {lang === "ms" ? "Kuantiti" : "Quantity"}
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={newMedQty}
                        onChange={(e) => setNewMedQty(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {lang === "ms" ? "Unit" : "Unit"}
                      </label>
                      <input
                        type="text"
                        required
                        value={newMedUnit}
                        onChange={(e) => setNewMedUnit(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                    {lang === "ms" ? "Tambah ke Senarai" : "Add to List"}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <>
              {/* 4 HQ Medicine Stock KPI Cards */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-300 border-t-4 border-t-rose-500 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Critical Stock
                    </span>
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  </div>
                  <div className="mt-3 text-3xl font-bold text-rose-600">
                    {summary.criticalStockBranches}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Urgent restock required
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-300 border-t-4 border-t-amber-500 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Low Stock
                    </span>
                    <Package className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="mt-3 text-3xl font-bold text-amber-600">
                    {summary.lowStockBranches}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Schedule restock soon
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-300 border-t-4 border-t-emerald-500 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Sufficient Stock
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="mt-3 text-3xl font-bold text-emerald-700">
                    {summary.totalBranches -
                      summary.criticalStockBranches -
                      summary.lowStockBranches}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Branches in healthy status
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Tracked Medicines
                    </span>
                    <Building2 className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="mt-3 text-3xl font-bold text-slate-900">
                    {allMedicineNames.length}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Across 500 branches
                  </p>
                </div>
              </section>

              {/* 500-Branch Medicine Stock Table */}
              <section className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white shadow-sm">
                <div className="rounded-t-xl border-b border-slate-300 bg-gradient-to-r from-blue-50/75 via-slate-50 to-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        All Branches Medicine Stock Status (
                        {filteredBranches.length})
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
                          placeholder="Search code, branch, medicine..."
                          className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <select
                        value={medicineFilter}
                        onChange={(e) => {
                          setMedicineFilter(e.target.value);
                          setPage(1);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="all">All Medicines</option>
                        {allMedicineNames.map((m) => (
                          <option key={m} value={m}>
                            {m} (Low/Critical)
                          </option>
                        ))}
                      </select>

                      <select
                        value={stateFilter}
                        onChange={(e) => {
                          setStateFilter(e.target.value);
                          setPage(1);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="all">All States</option>
                        {allStates.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={handleExportStockCsv}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-600" />
                        Export CSV
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {(["all", "Critical", "Low", "Sufficient"] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setStatusFilter(st);
                            setPage(1);
                          }}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            statusFilter === st
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {st === "all" ? "All Statuses" : `Stock ${st}`}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Branch</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Medicine Stock Details</th>
                        <th className="px-4 py-3">Updated By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {paginatedBranches.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3">
                            <div className="font-mono text-xs font-semibold text-blue-700">
                              {b.code}
                            </div>
                            <div className="font-semibold text-slate-900">
                              {b.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {b.state}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STOCK_BADGE[b.medicineStockStatus]}`}
                            >
                              {stockLabel[b.medicineStockStatus]}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {b.medicineItems.map((m) => (
                                <span
                                  key={m.name}
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                    m.status === "Critical"
                                      ? "border-rose-300 bg-rose-50 text-rose-800"
                                      : m.status === "Low"
                                        ? "border-amber-300 bg-amber-50 text-amber-800"
                                        : "border-slate-300 bg-slate-50 text-slate-700"
                                  }`}
                                >
                                  {m.name}:{" "}
                                  <strong>
                                    {m.quantity} {m.unit}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-xs font-semibold text-slate-900">
                              {b.updatedBy}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {b.lastUpdatedTime}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 px-5 py-3.5">
                  <p className="text-xs text-slate-500">
                    Page <span className="font-semibold">{safePage}</span> of{" "}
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
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Rekod Tarikh Kemaskini & Pengambilan Stok */}
          {(() => {
            const visibleMovements =
              session.role === "branch" && loggedInBranch
                ? stockMovements.filter((m) => m.branchId === loggedInBranch.id)
                : stockMovements;

            return (
              <section className="rounded-2xl border border-slate-300 border-t-4 border-t-slate-700 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-slate-300 bg-gradient-to-r from-slate-100 via-slate-50 to-white px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {lang === "ms"
                        ? "Rekod Tarikh Kemaskini & Pengambilan Ubat"
                        : "Stock Update Date & Dispense / Taken Log"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {lang === "ms"
                        ? "Setiap kemaskini stok, ubat ditambah, atau ubat diambil (kaunter/doktor) direkodkan bersama tarikh, masa dan nama staf."
                        : "Every stock update, new medicine added, or medicine taken (counter/doctor) is recorded with date, time, and staff name."}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
                    {visibleMovements.length}{" "}
                    {lang === "ms" ? "rekod" : "records"}
                  </span>
                </div>

                {visibleMovements.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    {lang === "ms"
                      ? "Belum ada rekod pengambilan atau kemaskini stok direkodkan hari ini."
                      : "No stock updates or dispense records logged yet."}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-300 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">
                            {lang === "ms" ? "Tarikh & Masa" : "Date & Time"}
                          </th>
                          {session.role === "hq" && (
                            <th className="px-4 py-3">
                              {lang === "ms" ? "Cawangan" : "Branch"}
                            </th>
                          )}
                          <th className="px-4 py-3">
                            {lang === "ms" ? "Nama Ubat" : "Medicine"}
                          </th>
                          <th className="px-4 py-3">
                            {lang === "ms" ? "Jenis Rekod" : "Action"}
                          </th>
                          <th className="px-4 py-3">
                            {lang === "ms" ? "Kuantiti & Baki" : "Qty & Balance"}
                          </th>
                          <th className="px-4 py-3">
                            {lang === "ms"
                              ? "Direkod Oleh & Catatan"
                              : "Recorded By & Note"}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {visibleMovements.slice(0, 30).map((mv) => (
                          <tr key={mv.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-slate-700">
                              {mv.dateTime}
                            </td>
                            {session.role === "hq" && (
                              <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-blue-700">
                                {mv.branchCode}
                              </td>
                            )}
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {mv.medicineName}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  mv.actionType === "taken"
                                    ? "bg-amber-50 text-amber-800 ring-1 ring-amber-300"
                                    : mv.actionType === "added"
                                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300"
                                      : "bg-sky-50 text-sky-700 ring-1 ring-sky-300"
                                }`}
                              >
                                {mv.actionType === "taken"
                                  ? lang === "ms"
                                    ? "Diambil"
                                    : "Taken"
                                  : mv.actionType === "added"
                                    ? lang === "ms"
                                      ? "Stok Baru"
                                      : "Added"
                                    : lang === "ms"
                                      ? "Dikemaskini"
                                      : "Updated"}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className="font-bold text-slate-900">
                                {mv.actionType === "taken" ? "-" : ""}
                                {mv.quantityChanged} {mv.unit}
                              </span>
                              <span className="ml-1.5 text-slate-500">
                                ({lang === "ms" ? "Baki" : "Left"}:{" "}
                                {mv.remainingBalance} {mv.unit})
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-800">
                                {mv.actorName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {mv.note}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })()}
        </main>
      </div>
    </div>
  );
}
