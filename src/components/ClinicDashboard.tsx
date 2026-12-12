"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Database,
  Download,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Pill,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { loadBranches } from "@/lib/clinic-service";
import {
  readStoredBranches,
  readStoredLang,
  readStoredLogs,
  readStoredPanels,
  readStoredPatientQueue,
  readStoredSession,
  writeStoredBranches,
  writeStoredLang,
  writeStoredLogs,
  writeStoredPatientQueueForBranch,
  writeStoredSession,
  type AppLang,
  type AuthSession,
  type HqScope,
} from "@/lib/clinic-store";
import BranchLiveModal from "@/components/BranchLiveModal";
import BranchSidebar from "@/components/BranchSidebar";
import {
  HqAlertsAndClinicalPanel,
  HqBranchStatusGrid,
  HqPanelAgingCard,
} from "@/components/HqPhase1Panels";
import IdleLogoutGuard from "@/components/IdleLogoutGuard";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { STOCK_STATUS_LABEL, UI_TEXT } from "@/lib/i18n";
import {
  computeHqSummary,
  computeStateStats,
  computeZoneStats,
  deriveOverallStockStatus,
  generateInitialBranches,
  generateInitialLogs,
} from "@/lib/mock-data";
import type {
  ClinicBranch,
  MedicineStockItem,
  PanelCompany,
  PatientQueueItem,
  StockStatus,
  UpdateLogEntry,
} from "@/lib/types";

const PAGE_SIZE = 20;

const STOCK_BADGE: Record<StockStatus, string> = {
  Sufficient: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  Low: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
  Critical: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
};

type SortOption =
  | "highest_revenue"
  | "most_patients"
  | "stock_alert"
  | "code";

type NavSection =
  | "overview"
  | "doctors"
  | "patients"
  | "collections"
  | "unreported"
  | "logs"
  | "setup"
  | "future_queue"
  | "future_ai_ris"
  | "future_einvoice"
  | "future_growth";

const DEMO_HQ_ID = "HQ-ADMIN";
const DEMO_HQ_PIN = "HQ2026";

export default function ClinicDashboard() {
  const [branches, setBranches] = useState<ClinicBranch[]>(() =>
    generateInitialBranches()
  );
  const [updateLogs, setUpdateLogs] = useState<UpdateLogEntry[]>(() =>
    generateInitialLogs(generateInitialBranches())
  );
  const [dataSource, setDataSource] = useState<"demo" | "supabase">("demo");
  const [isLoading, setIsLoading] = useState(true);

  // Dual Language (EN / BM)
  const [lang, setLang] = useState<AppLang>("en");
  const t = UI_TEXT[lang];
  const stockLabel = STOCK_STATUS_LABEL[lang];

  const handleLanguageChange = (nextLang: AppLang) => {
    setLang(nextLang);
    writeStoredLang(nextLang);
  };

  // Login Session — starts as null so HQ Summary is strictly gated for HQ Admin
  const router = useRouter();
  const [session, setSession] = useState<AuthSession>(null);
  const [loginTab, setLoginTab] = useState<"hq" | "branch" | "doctor">("hq");
  const [hqIdInput, setHqIdInput] = useState("HQ-ADMIN");
  const [hqPinInput, setHqPinInput] = useState("");
  const [hqScopeInput, setHqScopeInput] = useState<HqScope>("super_admin");
  const [inspectedBranch, setInspectedBranch] = useState<ClinicBranch | null>(
    null
  );
  const [loginBranchCode, setLoginBranchCode] = useState("AZH-001");
  const [loginStaffName, setLoginStaffName] = useState("Ms. Siti Aminah");
  const [loginStaffRole, setLoginStaffRole] = useState("Front Desk Clerk");
  const [loginDoctorName, setLoginDoctorName] = useState("Dr. Azharul Nizam");
  const [loginError, setLoginError] = useState("");

  // Sidebar Navigation
  const [activeNav, setActiveNav] = useState<NavSection>("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // HQ Filters & Search
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | StockStatus>("all");
  const [zoneFilter, setZoneFilter] = useState<string>("all");
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("highest_revenue");
  const [patientPeriod, setPatientPeriod] = useState<
    "daily" | "monthly" | "yearly"
  >("daily");
  const [page, setPage] = useState(1);

  // Branch Detail Drawer (HQ View)
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  // Branch Daily Update Form (when logged in as Branch Staff)
  const [formPatients, setFormPatients] = useState(0);
  const [formCashRm, setFormCashRm] = useState(0);
  const [formOnlineRm, setFormOnlineRm] = useState(0);
  const [formDoctors, setFormDoctors] = useState<string[]>([]);
  const [newDoctorName, setNewDoctorName] = useState("");
  const [formMedicines, setFormMedicines] = useState<MedicineStockItem[]>([]);
  const [formNotes, setFormNotes] = useState("");
  const [formUpdaterName, setFormUpdaterName] = useState("");
  const [formUpdaterRole, setFormUpdaterRole] = useState("");
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");

  // Branch Counter -> Doctor Patient Queue
  const [branchPanels, setBranchPanels] = useState<PanelCompany[]>([]);
  const [patientQueue, setPatientQueue] = useState<PatientQueueItem[]>([]);
  const [qPatientName, setQPatientName] = useState("");
  const [qPatientType, setQPatientType] = useState<"walk_in" | "panel">(
    "walk_in"
  );
  const [qPanelId, setQPanelId] = useState("");
  const [qStaffId, setQStaffId] = useState("");
  const [qPaymentMethod, setQPaymentMethod] = useState<"cash" | "online">(
    "cash"
  );
  const [qComplaint, setQComplaint] = useState("");
  const [qSuccessMsg, setQSuccessMsg] = useState("");

  useEffect(() => {
    let active = true;

    loadBranches().then((res) => {
      if (!active) return;
      const storedSession = readStoredSession();
      const storedLang = readStoredLang();
      const storedBranches =
        res.source === "supabase" ? res.branches : readStoredBranches();
      const storedLogs = readStoredLogs(storedBranches);

      setLang(storedLang);
      setSession(storedSession);
      setBranches(storedBranches);
      setUpdateLogs(storedLogs);
      if (storedSession?.role === "doctor") {
        router.replace("/doktor");
        return;
      }
      if (storedSession?.role === "branch") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("view") !== "report") {
          router.replace("/daftar-pesakit");
          return;
        }
        const target = storedBranches.find(
          (b) => b.id === storedSession.branchId
        );
        if (target) {
          setFormPatients(target.patientsToday);
          setFormCashRm(target.cashCollectionRm);
          setFormOnlineRm(target.onlineCollectionRm);
          setFormDoctors([...target.doctorsOnDuty]);
          setFormMedicines(target.medicineItems.map((m) => ({ ...m })));
          setFormNotes(target.notes);
          setFormUpdaterName(storedSession.userName);
          setFormUpdaterRole(storedSession.userRole);
          const pList = readStoredPanels(target.id);
          setBranchPanels(pList);
          setQPanelId(pList[0]?.id ?? "");
          setPatientQueue(readStoredPatientQueue(target.id));
        }
      }
      setDataSource(res.source);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const scopedBranches = useMemo(() => {
    if (
      session?.role === "hq" &&
      session.hqScope === "regional_northern"
    ) {
      return branches.filter((b) => b.zone === "Northern");
    }
    return branches;
  }, [branches, session]);

  const summary = useMemo(
    () => computeHqSummary(scopedBranches),
    [scopedBranches]
  );
  const zoneStats = useMemo(
    () => computeZoneStats(scopedBranches),
    [scopedBranches]
  );
  const stateStats = useMemo(
    () => computeStateStats(scopedBranches),
    [scopedBranches]
  );
  const allStates = useMemo(
    () => Array.from(new Set(branches.map((b) => b.state))).sort(),
    [branches]
  );

  const loggedInBranch = useMemo(() => {
    if (!session || session.role !== "branch") return null;
    return branches.find((b) => b.id === session.branchId) ?? null;
  }, [branches, session]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? null,
    [branches, selectedBranchId]
  );

  const loadBranchIntoForm = (
    branch: ClinicBranch,
    staffName: string,
    staffRole: string
  ) => {
    setFormPatients(branch.patientsToday);
    setFormCashRm(branch.cashCollectionRm);
    setFormOnlineRm(branch.onlineCollectionRm);
    setFormDoctors([...branch.doctorsOnDuty]);
    setFormMedicines(branch.medicineItems.map((m) => ({ ...m })));
    setFormNotes(branch.notes);
    setFormUpdaterName(staffName);
    setFormUpdaterRole(staffRole);
    setSaveSuccessMsg("");
  };

  const handleHqLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      hqIdInput.trim().toUpperCase() !== DEMO_HQ_ID ||
      hqPinInput.trim() !== DEMO_HQ_PIN
    ) {
      setLoginError(
        `Invalid HQ ID or PIN. (Demo HQ: ${DEMO_HQ_ID} / PIN: ${DEMO_HQ_PIN})`
      );
      return;
    }
    const roleTitle =
      hqScopeInput === "regional_northern"
        ? "Pengurus Wilayah (Utara)"
        : hqScopeInput === "finance"
          ? "Kewangan HQ"
          : "Super Admin HQ";
    const nextSession: AuthSession = {
      role: "hq",
      userName: `Poliklinik Dr. Azhar — ${roleTitle}`,
      hqScope: hqScopeInput,
    };
    setSession(nextSession);
    writeStoredSession(nextSession);
    setActiveNav("overview");
    setLoginError("");
    setMobileSidebarOpen(false);
  };

  const handleBranchLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = loginBranchCode.trim().toUpperCase();
    const target = branches.find(
      (b) => b.code.toUpperCase() === normalized
    );
    if (!target) {
      setLoginError(
        `Branch code "${normalized}" not found. Try AZH-001 to AZH-500.`
      );
      return;
    }
    const staffName = loginStaffName.trim() || "Branch Staff";
    const staffRole = loginStaffRole.trim() || "Front Desk Clerk";
    const nextSession: AuthSession = {
      role: "branch",
      branchId: target.id,
      userName: staffName,
      userRole: staffRole,
    };
    setSession(nextSession);
    writeStoredSession(nextSession);
    loadBranchIntoForm(target, staffName, staffRole);
    const pList = readStoredPanels(target.id);
    setBranchPanels(pList);
    setQPanelId(pList[0]?.id ?? "");
    setPatientQueue(readStoredPatientQueue(target.id));
    setLoginError("");
    setMobileSidebarOpen(false);
    router.push("/daftar-pesakit");
  };

  const handleRegisterPatientToQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch || !session || session.role !== "branch") return;
    if (!qPatientName.trim()) return;

    const nextNum = patientQueue.length + 1;
    const queueNumber = `Q-${String(nextNum).padStart(3, "0")}`;
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const chosenPanel = branchPanels.find((p) => p.id === qPanelId);

    const newItem: PatientQueueItem = {
      id: `pq-${Date.now()}`,
      queueNumber,
      branchId: loggedInBranch.id,
      patientName: qPatientName.trim(),
      patientType: qPatientType,
      panelId: qPatientType === "panel" ? chosenPanel?.id : undefined,
      panelName: qPatientType === "panel" ? chosenPanel?.companyName : undefined,
      staffId: qPatientType === "panel" ? qStaffId.trim() || "-" : undefined,
      paymentMethod: qPatientType === "panel" ? "panel" : qPaymentMethod,
      complaint: qComplaint.trim() || "-",
      registeredBy: session.userName,
      registeredAt: nowTime,
      status: "waiting_doctor",
    };

    const nextQueue = [...patientQueue, newItem];
    setPatientQueue(nextQueue);
    writeStoredPatientQueueForBranch(loggedInBranch.id, nextQueue);
    setQPatientName("");
    setQStaffId("");
    setQComplaint("");
    setQSuccessMsg(
      lang === "ms"
        ? `${newItem.queueNumber} (${newItem.patientName}) dihantar ke bilik doktor!`
        : `${newItem.queueNumber} (${newItem.patientName}) sent to Doctor Queue!`
    );
  };

  const handleDoctorLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = loginBranchCode.trim().toUpperCase();
    const target = branches.find(
      (b) => b.code.toUpperCase() === normalized
    );
    if (!target) {
      setLoginError(
        `Branch code "${normalized}" not found. Try AZH-001 to AZH-500.`
      );
      return;
    }
    const doctorName = loginDoctorName.trim() || "Dr. Azharul Nizam";
    const nextSession: AuthSession = {
      role: "doctor",
      branchId: target.id,
      doctorName,
    };
    setSession(nextSession);
    writeStoredSession(nextSession);
    setLoginError("");
    router.push("/doktor");
  };

  const handleLogout = () => {
    setSession(null);
    writeStoredSession(null);
    setSelectedBranchId(null);
    setMobileSidebarOpen(false);
    setLoginError("");
    setHqPinInput("");
  };

  const handleAddDoctor = () => {
    const trimmed = newDoctorName.trim();
    if (!trimmed) return;
    if (!formDoctors.includes(trimmed)) {
      setFormDoctors((prev) => [...prev, trimmed]);
    }
    setNewDoctorName("");
  };

  const handleRemoveDoctor = (docName: string) => {
    setFormDoctors((prev) => prev.filter((d) => d !== docName));
  };

  const handleMedicineChange = (
    idx: number,
    field: "quantity" | "status",
    value: number | StockStatus
  ) => {
    setFormMedicines((prev) =>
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

  const handleSaveBranchUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInBranch || !session || session.role !== "branch") return;

    const overallStock = deriveOverallStockStatus(formMedicines);
    const totalRevenue = Number(formCashRm) + Number(formOnlineRm);
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const updaterName = formUpdaterName.trim() || session.userName;
    const updaterRole = formUpdaterRole.trim() || "Branch Staff";

    const nextBranches = branches.map((b) => {
      if (b.id !== loggedInBranch.id) return b;
      return {
        ...b,
        isActive: true,
        patientsToday: Number(formPatients),
        cashCollectionRm: Number(formCashRm),
        onlineCollectionRm: Number(formOnlineRm),
        revenueTodayRm: totalRevenue,
        doctorsOnDuty: [...formDoctors],
        medicineItems: formMedicines.map((m) => ({ ...m })),
        medicineStockStatus: overallStock,
        notes: formNotes,
        updatedBy: updaterName,
        updatedByRole: updaterRole,
        lastUpdatedTime: nowTime,
        hasSubmittedToday: true,
      };
    });
    setBranches(nextBranches);
    writeStoredBranches(nextBranches);

    const newLog: UpdateLogEntry = {
      id: `log-${Date.now()}`,
      branchId: loggedInBranch.id,
      branchCode: loggedInBranch.code,
      branchName: loggedInBranch.name,
      updatedBy: updaterName,
      roleLabel: updaterRole,
      summary: `Updated ${formPatients} patients, collection RM ${totalRevenue.toLocaleString("en-US")}, ${formDoctors.length} doctors, stock ${overallStock}`,
      timestamp: nowTime,
    };
    const nextLogs = [newLog, ...updateLogs];
    setUpdateLogs(nextLogs);
    writeStoredLogs(nextLogs);

    setSaveSuccessMsg(
      `Report for ${loggedInBranch.code} saved by ${updaterName} at ${nowTime} and synced to HQ!`
    );
  };

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = branches.filter((b) => {
      if (stockFilter !== "all" && b.medicineStockStatus !== stockFilter) {
        return false;
      }
      if (zoneFilter !== "all" && b.zone !== zoneFilter) {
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
          b.updatedBy.toLowerCase().includes(q) ||
          b.doctorsOnDuty.some((d) => d.toLowerCase().includes(q))
        );
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "highest_revenue") {
        return b.revenueTodayRm - a.revenueTodayRm;
      }
      if (sortBy === "most_patients") {
        return b.patientsToday - a.patientsToday;
      }
      if (sortBy === "stock_alert") {
        const rank: Record<StockStatus, number> = {
          Critical: 0,
          Low: 1,
          Sufficient: 2,
        };
        return rank[a.medicineStockStatus] - rank[b.medicineStockStatus];
      }
      return a.code.localeCompare(b.code);
    });

    return list;
  }, [branches, search, stockFilter, zoneFilter, stateFilter, sortBy]);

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
      "Patients Today",
      "Cash (RM)",
      "Online/QR (RM)",
      "Total Collection (RM)",
      "Doctors On Duty",
      "Medicine Stock Status",
      "Updated By",
      "Updated At",
    ];
    const rows = filteredBranches.map((b) => [
      b.code,
      `"${b.name}"`,
      `"${b.state}"`,
      b.patientsToday,
      b.cashCollectionRm,
      b.onlineCollectionRm,
      b.revenueTodayRm,
      `"${b.doctorsOnDuty.join("; ")}"`,
      b.medicineStockStatus,
      `"${b.updatedBy} (${b.updatedByRole})"`,
      b.lastUpdatedTime,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `klinik-azhar-hq-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const navGroups: {
    groupLabel: string;
    items: (
      | {
          type: "tab";
          id: NavSection;
          label: string;
          icon: React.ComponentType<{ className?: string }>;
          badge?: string | number;
          badgeTone?: "amber" | "rose" | "slate";
        }
      | {
          type: "link";
          href: string;
          label: string;
          icon: React.ComponentType<{ className?: string }>;
          badge?: string | number;
          badgeTone?: "amber" | "rose" | "slate";
        }
    )[];
  }[] = [
    {
      groupLabel: t.groupCommand,
      items: [
        {
          type: "tab",
          id: "overview",
          label: t.navOverview,
          icon: LayoutDashboard,
        },
        {
          type: "link",
          href: "/branches",
          label: t.navDirectory,
          icon: Building2,
          badge: summary.totalBranches,
          badgeTone: "slate",
        },
      ],
    },
    {
      groupLabel: t.groupOperations,
      items: [
        ...(session?.role === "hq" && session.hqScope === "finance"
          ? []
          : [
              {
                type: "tab" as const,
                id: "doctors" as NavSection,
                label: t.navDoctors,
                icon: Stethoscope,
                badge: summary.totalDoctorsOnDuty,
                badgeTone: "slate" as const,
              },
            ]),
        {
          type: "tab",
          id: "patients",
          label: t.navPatients,
          icon: Users,
          badge: summary.totalPatientsToday.toLocaleString("en-US"),
          badgeTone: "slate",
        },
      ],
    },
    {
      groupLabel: t.groupFinance,
      items: [
        {
          type: "tab",
          id: "collections",
          label: t.navCollections,
          icon: Wallet,
        },
      ],
    },
    {
      groupLabel: t.groupInventory,
      items: [
        {
          type: "link",
          href: "/stok-ubat",
          label: t.medicineStock,
          icon: Pill,
          badge: summary.lowStockBranches + summary.criticalStockBranches,
          badgeTone: "amber",
        },
      ],
    },
    {
      groupLabel: t.groupCompliance,
      items: [
        {
          type: "tab",
          id: "unreported",
          label: t.navUnreported,
          icon: ClipboardList,
          badge: summary.totalBranches - summary.submittedTodayCount,
          badgeTone: "rose",
        },
        {
          type: "tab",
          id: "logs",
          label: t.navLogs,
          icon: History,
          badge: updateLogs.length,
          badgeTone: "slate",
        },
        {
          type: "tab",
          id: "setup",
          label: t.navSetup,
          icon: Settings,
        },
      ],
    },
    {
      groupLabel:
        lang === "ms"
          ? "Modul Akan Datang"
          : "Upcoming Modules",
      items: [
        {
          type: "tab",
          id: "future_queue",
          label:
            lang === "ms"
              ? "Temujanji & TV Giliran"
              : "Appointments & Queue TV",
          icon: CalendarClock,
          badge: "Soon",
          badgeTone: "slate",
        },
        {
          type: "tab",
          id: "future_ai_ris",
          label:
            lang === "ms"
              ? "AI Klinikal & RIS"
              : "Clinical AI & RIS",
          icon: Sparkles,
          badge: "Soon",
          badgeTone: "slate",
        },
        {
          type: "tab",
          id: "future_einvoice",
          label:
            lang === "ms"
              ? "e-Invois LHDN & Bayar"
              : "LHDN e-Invoice & Pay",
          icon: Receipt,
          badge: "Soon",
          badgeTone: "slate",
        },
        {
          type: "tab",
          id: "future_growth",
          label:
            lang === "ms"
              ? "WhatsApp & Ganjaran"
              : "WhatsApp & Loyalty",
          icon: MessageSquare,
          badge: "Soon",
          badgeTone: "slate",
        },
      ],
    },
  ];

  const renderSidebarContent = () => {
    if (!session) return null;
    if (session.role === "branch" && loggedInBranch) {
      return (
        <BranchSidebar
          activeRoute="report"
          branchCode={loggedInBranch.code}
          branchName={loggedInBranch.name}
          staffName={session.userName}
          staffRole={session.userRole}
          lang={lang}
          waitingCount={
            patientQueue.filter((q) => q.status === "waiting_doctor").length
          }
          panelCount={branchPanels.length}
          onLogout={handleLogout}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      );
    }
    return (
      <div className="flex h-full flex-col justify-between bg-white">
        <div>
          <div className="flex items-center justify-between border-b border-blue-900/30 bg-gradient-to-r from-blue-900 via-blue-800 to-emerald-700 px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-xs">
                <Stethoscope className="h-5 w-5" />
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-blue-900" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-white">
                  Klinik Azhar
                </div>
                <div className="text-[11px] font-medium text-blue-100">
                  {session.role === "hq"
                    ? t.hqAdminPortal
                    : `${lang === "ms" ? "Cawangan" : "Branch"} ${loggedInBranch?.code ?? ""}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="rounded-lg p-1 text-blue-100 hover:bg-white/15 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {session.role === "hq" && (
            <nav className="space-y-4 overflow-y-auto p-3">
              {navGroups.map((group) => (
                <div key={group.groupLabel} className="space-y-1">
                  <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.groupLabel}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const badgeClass =
                      item.badgeTone === "amber"
                        ? "bg-amber-100 text-amber-800"
                        : item.badgeTone === "rose"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-600";

                    if (item.type === "link") {
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 text-slate-400" />
                            {item.label}
                          </span>
                          {item.badge !== undefined && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    }

                    const isActive = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveNav(item.id);
                          setPage(1);
                          setMobileSidebarOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? "bg-blue-50 font-semibold text-blue-800 ring-1 ring-blue-600/15"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 ${
                              isActive ? "text-blue-600" : "text-slate-400"
                            }`}
                          />
                          {item.label}
                        </span>
                        {item.badge !== undefined && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          )}

          {/* Current Account Box */}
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
              dataSource === "supabase"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            <Database className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="truncate font-semibold">
                {dataSource === "supabase" ? "Supabase Live" : "Local Demo Mode"}
              </div>
              <div className="text-[10px] opacity-80">
                {session.role === "hq"
                  ? `${summary.submittedTodayCount}/${summary.totalBranches} reported today`
                  : `Branch ${loggedInBranch?.code ?? ""}`}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-4 sm:p-6">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl lg:grid-cols-12">
          {/* Left Showcase Panel */}
          <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-900 via-blue-800 to-emerald-800 p-8 text-white lg:col-span-5 lg:flex">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-blue-100 ring-1 ring-white/20">
                <Activity className="h-3.5 w-3.5" />
                Poliklinik Dr. Azhar Network
              </div>
              <h2 className="mt-5 text-2xl font-bold tracking-tight text-white">
                {t.appTitle}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-blue-100/90">
                {lang === "ms"
                  ? "Platform operasi bersepadu untuk rangkaian Poliklinik Dr. Azhar — dari pendaftaran kaunter, rawatan doktor, stok ubat, hingga tuntutan panel dan pemantauan HQ."
                  : "Unified clinical operations platform for Poliklinik Dr. Azhar network — connecting counter registration, doctor consultation, medicine stock, panel claims, and HQ monitoring."}
              </p>

              <div className="mt-7 space-y-3 text-xs">
                <div className="rounded-xl bg-white/10 p-3 ring-1 ring-white/15">
                  <div className="font-bold text-white">
                    {lang === "ms"
                      ? "1. Staf Kaunter → Doktor → Farmasi"
                      : "1. Counter Staff → Doctor → Pharmacy"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-blue-100/80">
                    {lang === "ms"
                      ? "Semak IC pesakit, giliran rawatan, preskripsi, MC & kutipan bayaran secara terus."
                      : "IC lookup, live queue, doctor notes, MC issuance & payment collection."}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-3 ring-1 ring-white/15">
                  <div className="font-bold text-white">
                    {lang === "ms"
                      ? "2. Stok Ubat & Tuntutan Panel Automatik"
                      : "2. Live Medicine Stock & Panel Claims"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-blue-100/80">
                    {lang === "ms"
                      ? "Stok ditolak automatik selepas rawatan & bil panel dijana terus."
                      : "Auto-deducted stock per consultation & instant monthly panel email claims."}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-3 ring-1 ring-white/15">
                  <div className="font-bold text-white">
                    {lang === "ms"
                      ? "3. HQ Command Center (Semua Cawangan)"
                      : "3. HQ Command Center (All Branches)"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-blue-100/80">
                    {lang === "ms"
                      ? "Pantau jumlah pesakit, kutipan tunai/online & audit log seluruh rangkaian."
                      : "Monitor attendance, cash/online revenue & live audit logs across all branches."}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-white/15 pt-4 text-[11px] text-blue-100/80">
              {lang === "ms"
                ? "Mod Demo Aktif • Pilih peranan di sebelah untuk mula"
                : "Demo Mode Active • Select a role on the right to start"}
            </div>
          </div>

          {/* Mobile Hero Header (visible on phone/tablet) */}
          <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-emerald-700 p-5 text-white lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-blue-100 ring-1 ring-white/20">
                <Activity className="h-3 w-3" />
                Poliklinik Dr. Azhar Network
              </div>
              <LanguageSwitcher lang={lang} onChange={handleLanguageChange} />
            </div>
            <h2 className="mt-3 text-lg font-bold tracking-tight text-white">
              {t.appTitle}
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-blue-100/90">
              {lang === "ms"
                ? "Sistem operasi bersepadu Poliklinik Dr. Azhar: Staf Kaunter, Doktor, Stok Ubat, Panel & HQ."
                : "Unified Poliklinik Dr. Azhar platform: Counter, Doctor, Stock, Panel & HQ."}
            </p>
          </div>

          {/* Right Login Card */}
          <div className="p-5 sm:p-8 lg:col-span-7">
          <div className="hidden items-start justify-between gap-2 border-b border-slate-300 pb-4 lg:flex">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                <Stethoscope className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {t.appTitle}
                </h1>
                <p className="text-xs text-slate-500">{t.appSubtitle}</p>
              </div>
            </div>
            <LanguageSwitcher lang={lang} onChange={handleLanguageChange} />
          </div>

          <div className="mt-4 grid grid-cols-3 rounded-xl border border-slate-300 bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setLoginTab("hq");
                setLoginError("");
              }}
              className={`rounded-lg py-2 transition ${
                loginTab === "hq"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.hqAdmin}
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginTab("branch");
                setLoginError("");
              }}
              className={`rounded-lg py-2 transition ${
                loginTab === "branch"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.branchStaff}
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginTab("doctor");
                setLoginError("");
              }}
              className={`rounded-lg py-2 transition ${
                loginTab === "doctor"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {lang === "ms" ? "Doktor" : "Doctor"}
            </button>
          </div>

          {loginError && (
            <div className="mt-4 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {loginError}
            </div>
          )}

          {loginTab === "hq" ? (
            <form onSubmit={handleHqLoginSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {t.hqIdLabel}
                </label>
                <input
                  type="text"
                  required
                  value={hqIdInput}
                  onChange={(e) => setHqIdInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {t.hqPinLabel}
                </label>
                <input
                  type="password"
                  required
                  value={hqPinInput}
                  onChange={(e) => setHqPinInput(e.target.value)}
                  placeholder={t.hqPinPlaceholder}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms"
                    ? "Tahap Akses HQ (RBAC Preview)"
                    : "HQ Access Role (RBAC Preview)"}
                </label>
                <select
                  value={hqScopeInput}
                  onChange={(e) => setHqScopeInput(e.target.value as HqScope)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                >
                  <option value="super_admin">
                    {lang === "ms"
                      ? "Super Admin HQ (Semua Cawangan & Modul)"
                      : "Super Admin HQ (All Branches & Modules)"}
                  </option>
                  <option value="regional_northern">
                    {lang === "ms"
                      ? "Pengurus Wilayah Utara (Zon Utara Sahaja)"
                      : "Regional Manager (Northern Zone Only)"}
                  </option>
                  <option value="finance">
                    {lang === "ms"
                      ? "Kewangan HQ (Tanpa Rekod Klinikal)"
                      : "HQ Finance (No Clinical Records)"}
                  </option>
                </select>
              </div>
              <div className="rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-[11px] text-slate-600">
                Demo HQ: ID <strong>{DEMO_HQ_ID}</strong> • PIN{" "}
                <strong>{DEMO_HQ_PIN}</strong>{" "}
                <button
                  type="button"
                  onClick={() => {
                    setHqIdInput(DEMO_HQ_ID);
                    setHqPinInput(DEMO_HQ_PIN);
                  }}
                  className="ml-1 font-semibold text-blue-700 underline"
                >
                  {t.autoFill}
                </button>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4" />
                {t.signInHq}
              </button>
            </form>
          ) : loginTab === "branch" ? (
            <form
              onSubmit={handleBranchLoginSubmit}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {t.branchCodeLabel}
                </label>
                <input
                  type="text"
                  required
                  value={loginBranchCode}
                  onChange={(e) => setLoginBranchCode(e.target.value)}
                  placeholder={t.branchCodePlaceholder}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {t.staffNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={loginStaffName}
                  onChange={(e) => setLoginStaffName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {t.roleLabel}
                </label>
                <input
                  type="text"
                  required
                  value={loginStaffRole}
                  onChange={(e) => setLoginStaffRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {t.branchAccessNote}
              </p>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <LogIn className="h-4 w-4" />
                {t.signInBranch}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleDoctorLoginSubmit}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {t.branchCodeLabel}
                </label>
                <input
                  type="text"
                  required
                  value={loginBranchCode}
                  onChange={(e) => setLoginBranchCode(e.target.value)}
                  placeholder={t.branchCodePlaceholder}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === "ms" ? "Nama Doktor" : "Doctor Name"}
                </label>
                <input
                  type="text"
                  required
                  value={loginDoctorName}
                  onChange={(e) => setLoginDoctorName(e.target.value)}
                  placeholder="Dr. Azharul Nizam"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {lang === "ms"
                  ? "Rawatan & ubat yang doktor rekodkan akan terus ditolak dari stok cawangan dan disegerakkan ke HQ."
                  : "Treatments & medicines recorded by the doctor automatically deduct branch stock and sync to HQ."}
              </p>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Stethoscope className="h-4 w-4" />
                {lang === "ms" ? "Log Masuk Doktor" : "Sign In as Doctor"}
              </button>
            </form>
          )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#e9eff5] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-300 bg-white lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Sidebar */}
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

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-300 bg-white/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  {session.role === "branch"
                    ? `Branch Update Portal ${loggedInBranch?.code} — ${loggedInBranch?.name}`
                    : activeNav === "overview"
                      ? "HQ Command Center (500 Branches)"
                      : activeNav === "doctors"
                        ? "Doctors & Duty Roster Monitoring"
                        : activeNav === "patients"
                          ? "Patient Attendance & Volume"
                          : activeNav === "collections"
                            ? "Daily Collections (Cash vs Online)"
                            : activeNav === "unreported"
                              ? "Unreported Branches Today"
                              : activeNav === "logs"
                                ? "Update Logs (Audit Trail)"
                                : "Supabase & Free Hosting Setup"}
                </h1>
                <p className="text-xs text-slate-500">
                  {session.role === "branch"
                    ? `Signed in as ${session.userName} (${session.userRole})`
                    : "Monitor daily patients, collections, medicine stock, doctors on duty & who updated."}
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
          {/* ================================================================
              VIEW 1: BRANCH PORTAL (STAFF LOGIN TO UPDATE)
          ================================================================ */}
          {session.role === "branch" && loggedInBranch && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveBranchUpdate}
                className="space-y-5 rounded-2xl border border-slate-300 bg-white p-6 shadow-xs lg:col-span-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Branch Daily Report Form
                    </h2>
                    <p className="text-xs text-slate-500">
                      Any updates submitted here will immediately reflect on the
                      HQ Admin dashboard.
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 font-mono text-xs font-bold text-blue-700">
                    {loggedInBranch.code}
                  </span>
                </div>

                {saveSuccessMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    {saveSuccessMsg}
                  </div>
                )}

                {/* Updated By */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Updated By (Staff Name)
                    </label>
                    <input
                      type="text"
                      required
                      value={formUpdaterName}
                      onChange={(e) => setFormUpdaterName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Role / Position
                    </label>
                    <input
                      type="text"
                      required
                      value={formUpdaterRole}
                      onChange={(e) => setFormUpdaterRole(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Patients & Collection */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Total Patients Today
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={formPatients}
                      onChange={(e) => setFormPatients(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Cash Collection (RM)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={formCashRm}
                      onChange={(e) => setFormCashRm(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      QR / Card / Online Collection (RM)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={formOnlineRm}
                      onChange={(e) => setFormOnlineRm(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Doctors On Duty */}
                <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-4">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Doctors On Duty Today ({formDoctors.length})
                  </label>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {formDoctors.map((doc) => (
                      <span
                        key={doc}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-800 ring-1 ring-slate-300"
                      >
                        <Stethoscope className="h-3.5 w-3.5 text-blue-600" />
                        {doc}
                        <button
                          type="button"
                          onClick={() => handleRemoveDoctor(doc)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={newDoctorName}
                      onChange={(e) => setNewDoctorName(e.target.value)}
                      placeholder="Add doctor name (e.g. Dr. Razif)"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddDoctor}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                {/* Medicine Stock */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Update Remaining Medicine Stock
                  </label>
                  <div className="mt-2.5 divide-y divide-slate-200 rounded-xl border border-slate-300">
                    {formMedicines.map((med, idx) => (
                      <div
                        key={med.name}
                        className="flex flex-wrap items-center justify-between gap-3 p-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {med.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            Unit: {med.unit}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <input
                            type="number"
                            min={0}
                            value={med.quantity}
                            onChange={(e) =>
                              handleMedicineChange(
                                idx,
                                "quantity",
                                Number(e.target.value)
                              )
                            }
                            className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-right text-sm font-semibold focus:border-blue-500 focus:outline-none"
                          />
                          <select
                            value={med.status}
                            onChange={(e) =>
                              handleMedicineChange(
                                idx,
                                "status",
                                e.target.value as StockStatus
                              )
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${STOCK_BADGE[med.status]}`}
                          >
                            <option value="Sufficient">Sufficient</option>
                            <option value="Low">Low</option>
                            <option value="Critical">Critical</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Operational Notes / Restock Requests for HQ
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Example: Requesting cough syrup restock tomorrow..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 pt-4">
                  <div className="text-xs text-slate-500">
                    Total Collection:{" "}
                    <strong className="text-sm text-slate-900">
                      RM{" "}
                      {(
                        Number(formCashRm) + Number(formOnlineRm)
                      ).toLocaleString("en-US")}
                    </strong>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Save &amp; Send to HQ
                  </button>
                </div>
              </form>

              {/* Branch Counter Queue & Update History */}
              <div className="space-y-4 lg:col-span-4">
                <form
                  onSubmit={handleRegisterPatientToQueue}
                  className="space-y-3 rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      {lang === "ms"
                        ? "Daftar Pesakit ke Bilik Doktor"
                        : "Register Patient to Doctor Queue"}
                    </h3>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                      {patientQueue.filter((q) => q.status === "waiting_doctor").length}{" "}
                      {lang === "ms" ? "menunggu" : "waiting"}
                    </span>
                  </div>

                  {qSuccessMsg && (
                    <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs font-medium text-emerald-800">
                      {qSuccessMsg}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms" ? "Nama Pesakit" : "Patient Name"}
                    </label>
                    <input
                      type="text"
                      required
                      value={qPatientName}
                      onChange={(e) => setQPatientName(e.target.value)}
                      placeholder="Ahmad Faiz bin Roslan"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {lang === "ms" ? "Jenis" : "Type"}
                      </label>
                      <select
                        value={qPatientType}
                        onChange={(e) =>
                          setQPatientType(
                            e.target.value as "walk_in" | "panel"
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="walk_in">Walk-in</option>
                        <option value="panel">Panel</option>
                      </select>
                    </div>

                    {qPatientType === "panel" ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          {lang === "ms" ? "No. Staf" : "Staff ID"}
                        </label>
                        <input
                          type="text"
                          value={qStaffId}
                          onChange={(e) => setQStaffId(e.target.value)}
                          placeholder="MBS-1042"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          {lang === "ms" ? "Bayaran" : "Payment"}
                        </label>
                        <select
                          value={qPaymentMethod}
                          onChange={(e) =>
                            setQPaymentMethod(
                              e.target.value as "cash" | "online"
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="cash">
                            {lang === "ms" ? "Tunai" : "Cash"}
                          </option>
                          <option value="online">Online / QR</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {qPatientType === "panel" && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {lang === "ms" ? "Syarikat Panel" : "Panel Company"}
                      </label>
                      <select
                        value={qPanelId}
                        onChange={(e) => setQPanelId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      >
                        {branchPanels.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.companyName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      {lang === "ms"
                        ? "Aduan Awal (Pilihan)"
                        : "Initial Complaint (Optional)"}
                    </label>
                    <input
                      type="text"
                      value={qComplaint}
                      onChange={(e) => setQComplaint(e.target.value)}
                      placeholder={
                        lang === "ms"
                          ? "Demam & batuk"
                          : "Fever & cough"
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {lang === "ms"
                      ? "Hantar ke Giliran Doktor"
                      : "Send to Doctor Queue"}
                  </button>

                  {patientQueue.filter((q) => q.status === "waiting_doctor").length >
                    0 && (
                    <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
                      <div className="text-[11px] font-bold uppercase text-slate-500">
                        {lang === "ms"
                          ? "Sedang Menunggu Doktor:"
                          : "Waiting for Doctor:"}
                      </div>
                      {patientQueue
                        .filter((q) => q.status === "waiting_doctor")
                        .map((q) => (
                          <div
                            key={q.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate font-semibold text-slate-800">
                              <span className="mr-1.5 font-mono text-blue-700">
                                {q.queueNumber}
                              </span>
                              {q.patientName}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {q.patientType === "panel" ? "Panel" : "Walk-in"}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </form>

                <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-bold text-slate-900">
                    Update History — {loggedInBranch.code}
                  </h3>
                  <div className="mt-3 space-y-3">
                    {updateLogs
                      .filter((l) => l.branchId === loggedInBranch.id)
                      .slice(0, 6)
                      .map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold text-slate-900">
                            <span>{log.updatedBy}</span>
                            <span className="font-mono text-slate-500">
                              {log.timestamp}
                            </span>
                          </div>
                          <div className="text-[11px] text-blue-700">
                            {log.roleLabel}
                          </div>
                          <p className="mt-1 text-slate-600">{log.summary}</p>
                        </div>
                      ))}
                    {updateLogs.filter((l) => l.branchId === loggedInBranch.id)
                      .length === 0 && (
                      <p className="text-xs text-slate-500">
                        No update logs recorded for this branch today.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 2: HQ ADMIN (SUMMARY, 500 BRANCHES, LOGS, SETUP)
          ================================================================ */}
          {session.role === "hq" && (
            <>
              {activeNav === "overview" && (
                <>
                  {/* Executive Healthcare Group Banner (Pantai / Metro Hospital Style) */}
                  <section className="rounded-2xl border border-slate-300 bg-gradient-to-r from-slate-900 via-slate-800 to-blue-900 p-5 text-white shadow-sm">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          {lang === "ms"
                            ? `OPERASI RANGKAIAN LANGSUNG • ${summary.totalBranches} KLINIK`
                            : `LIVE NETWORK OPERATIONS • ${summary.totalBranches} CLINICS`}
                        </div>
                        <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                          {lang === "ms"
                            ? "Kumpulan Kesihatan Klinik Azhar — Pusat Kawalan Eksekutif"
                            : "Klinik Azhar Healthcare Group — Executive Command Center"}
                        </h2>
                        <p className="mt-1 text-xs text-slate-300">
                          {lang === "ms"
                            ? `Rangkaian Aktif: ${summary.activeBranches}/${summary.totalBranches} • Pematuhan Laporan: ${Math.round((summary.submittedTodayCount / summary.totalBranches) * 100)}% • Doktor Bertugas: ${summary.totalDoctorsOnDuty}`
                            : `Active Network: ${summary.activeBranches}/${summary.totalBranches} • Reporting Compliance: ${Math.round((summary.submittedTodayCount / summary.totalBranches) * 100)}% • Doctors On Duty: ${summary.totalDoctorsOnDuty}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleExportCsv}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {t.exportCsv}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveNav("unreported")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/30 transition hover:bg-rose-500/30"
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          {t.navUnreported} (
                          {summary.totalBranches - summary.submittedTodayCount})
                        </button>
                        <Link
                          href="/stok-ubat"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-400"
                        >
                          <Pill className="h-3.5 w-3.5" />
                          {t.medicineStock}
                        </Link>
                      </div>
                    </div>
                  </section>

                  {/* 4 Hospital-Grade HQ KPI Cards */}
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-600 bg-white p-5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          {t.kpiPatients}
                        </span>
                        <span className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <Users className="h-4 w-4" />
                        </span>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="text-3xl font-bold tracking-tight text-slate-900">
                          {summary.totalPatientsToday.toLocaleString("en-US")}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          +6.4%
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        {summary.totalDoctorsOnDuty.toLocaleString("en-US")}{" "}
                        {lang === "ms"
                          ? `doktor bertugas di ${summary.activeBranches} klinik`
                          : `doctors on duty across ${summary.activeBranches} clinics`}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-300 border-t-4 border-t-emerald-600 bg-white p-5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          {t.kpiCollections}
                        </span>
                        <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                          <Wallet className="h-4 w-4" />
                        </span>
                      </div>
                      <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                        RM {summary.totalRevenueTodayRm.toLocaleString("en-US")}
                      </div>
                      <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          style={{
                            width: `${Math.round((summary.totalCashRm / Math.max(1, summary.totalRevenueTodayRm)) * 100)}%`,
                          }}
                          className="bg-slate-600"
                        />
                        <div className="flex-1 bg-emerald-500" />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {lang === "ms" ? "Tunai" : "Cash"}: RM{" "}
                        {summary.totalCashRm.toLocaleString("en-US")} • Online:
                        RM {summary.totalOnlineRm.toLocaleString("en-US")}
                      </p>
                    </div>

                    <Link
                      href="/stok-ubat"
                      className="rounded-2xl border border-slate-300 border-t-4 border-t-amber-500 bg-white p-5 text-left shadow-xs transition hover:border-amber-400"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          {t.kpiStockAlerts}
                        </span>
                        <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
                          <Pill className="h-4 w-4" />
                        </span>
                      </div>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-3xl font-bold tracking-tight text-amber-600">
                          {summary.lowStockBranches +
                            summary.criticalStockBranches}
                        </span>
                        <span className="text-xs font-semibold text-rose-600">
                          ({summary.criticalStockBranches}{" "}
                          {lang === "ms" ? "kritikal" : "critical"})
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-medium text-amber-700">
                        {t.openStockPage}
                      </p>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setActiveNav("logs")}
                      className="rounded-2xl border border-slate-300 border-t-4 border-t-sky-600 bg-white p-5 text-left shadow-xs transition hover:border-blue-400"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          {t.kpiReported}
                        </span>
                        <span className="rounded-lg bg-sky-50 p-2 text-sky-600">
                          <UserCheck className="h-4 w-4" />
                        </span>
                      </div>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-3xl font-bold tracking-tight text-slate-900">
                          {summary.submittedTodayCount}
                        </span>
                        <span className="text-sm text-slate-500">
                          / {summary.totalBranches}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          style={{
                            width: `${Math.round((summary.submittedTodayCount / Math.max(1, summary.totalBranches)) * 100)}%`,
                          }}
                          className="h-full rounded-full bg-sky-600"
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-medium text-blue-700">
                        {t.viewLogsLink}
                      </p>
                    </button>
                  </section>

                  {/* 5 Malaysia Zones */}
                  <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {zoneStats.map((z) => {
                      const active = zoneFilter === z.zone;
                      return (
                        <button
                          key={z.zone}
                          type="button"
                          onClick={() => {
                            setZoneFilter(active ? "all" : z.zone);
                            setPage(1);
                          }}
                          className={`rounded-xl border p-3.5 text-left transition ${
                            active
                              ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20"
                              : "border-slate-300 bg-white hover:border-slate-400"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                              <MapPin className="h-3.5 w-3.5 text-blue-600" />
                              {z.zone}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {z.branchCount} clinics
                            </span>
                          </div>
                          <div className="mt-2 text-base font-bold text-slate-900">
                            RM {z.revenueRm.toLocaleString("en-US")}
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">
                              {z.patientsToday.toLocaleString("en-US")} patients
                            </span>
                            {z.stockAlertCount > 0 && (
                              <span className="font-semibold text-amber-700">
                                {z.stockAlertCount} alerts
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </section>

                  {/* Recent Update Logs & State Breakdown */}
                  <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs lg:col-span-7">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                            <History className="h-4 w-4 text-blue-600" />
                            Recent Branch Updates (Who Updated)
                          </h2>
                          <p className="text-xs text-slate-500">
                            Latest staff submissions for collections, medicine
                            stock &amp; doctors on duty.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveNav("logs")}
                          className="text-xs font-semibold text-blue-700 hover:underline"
                        >
                          View All
                        </button>
                      </div>

                      <div className="mt-4 divide-y divide-slate-200">
                        {updateLogs.slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-sm">
                                <span className="font-mono text-xs font-bold text-blue-700">
                                  {log.branchCode}
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {log.updatedBy}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                                  {log.roleLabel}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-600">
                                {log.summary}
                              </p>
                            </div>
                            <span className="font-mono text-xs text-slate-500">
                              {log.timestamp}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs lg:col-span-5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-slate-900">
                          Collections by State
                        </h2>
                        {stateFilter !== "all" && (
                          <button
                            type="button"
                            onClick={() => {
                              setStateFilter("all");
                              setPage(1);
                            }}
                            className="text-xs font-semibold text-blue-700 hover:underline"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                        {stateStats.map((st) => {
                          const isSelected = stateFilter === st.state;
                          return (
                            <button
                              key={st.state}
                              type="button"
                              onClick={() => {
                                setStateFilter(isSelected ? "all" : st.state);
                                setPage(1);
                              }}
                              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                                isSelected
                                  ? "border-blue-500 bg-blue-50/70"
                                  : "border-slate-300 bg-slate-50/60 hover:bg-slate-50"
                              }`}
                            >
                              <div>
                                <div className="text-sm font-semibold text-slate-900">
                                  {st.state}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {st.branchCount} branches •{" "}
                                  {st.patientsToday.toLocaleString("en-US")}{" "}
                                  patients
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm font-bold text-slate-900">
                                  RM {st.revenueRm.toLocaleString("en-US")}
                                </div>
                                {st.stockAlertCount > 0 && (
                                  <div className="text-[11px] font-semibold text-amber-700">
                                    {st.stockAlertCount} low stock
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  <HqAlertsAndClinicalPanel
                    branches={scopedBranches}
                    lang={lang}
                    hqScope={session.hqScope}
                  />

                  <HqBranchStatusGrid
                    branches={scopedBranches}
                    lang={lang}
                    onSelectBranch={(b) => setInspectedBranch(b)}
                  />
                </>
              )}

              {/* Doctors & Roster Tab */}
              {activeNav === "doctors" && (
                <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Doctors On Duty Across 500 Branches (
                        {summary.totalDoctorsOnDuty} Total)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Branches with 0 or 1 doctor on duty are listed first for
                        roster coverage review.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 divide-y divide-slate-200">
                    {[...branches]
                      .sort(
                        (a, b) => a.doctorsOnDuty.length - b.doctorsOnDuty.length
                      )
                      .slice(0, 30)
                      .map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-blue-700">
                                {b.code}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {b.name}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                                {b.state}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {b.doctorsOnDuty.length === 0 ? (
                                <span className="rounded bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                                  No doctor assigned
                                </span>
                              ) : (
                                b.doctorsOnDuty.map((d) => (
                                  <span
                                    key={d}
                                    className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                                  >
                                    {d}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedBranchId(b.id)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Details
                          </button>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Patient Attendance & Volume Tab (Daily, Monthly, Yearly) */}
              {activeNav === "patients" && (() => {
                const multiplier =
                  patientPeriod === "daily"
                    ? 1
                    : patientPeriod === "monthly"
                      ? 26
                      : 312;
                const periodLabel =
                  patientPeriod === "daily"
                    ? "Today (Daily)"
                    : patientPeriod === "monthly"
                      ? "This Month (Monthly)"
                      : "This Year (Yearly)";
                const totalPeriodPatients =
                  summary.totalPatientsToday * multiplier;
                const avgPerBranch =
                  summary.activeBranches > 0
                    ? Math.round(totalPeriodPatients / summary.activeBranches)
                    : 0;
                const sortedByVolume = [...branches].sort(
                  (a, b) => b.patientsToday - a.patientsToday
                );
                const topBranch = sortedByVolume[0];

                return (
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Patient Attendance &amp; Volume — {periodLabel}
                        </h2>
                        <p className="text-xs text-slate-500">
                          Switch between Daily, Monthly, and Yearly patient
                          volume across 500 branches.
                        </p>
                      </div>
                      <div className="flex rounded-xl border border-slate-300 bg-slate-100 p-1 text-xs font-semibold">
                        {(
                          [
                            { id: "daily", label: t.daily },
                            { id: "monthly", label: t.monthly },
                            { id: "yearly", label: t.yearly },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setPatientPeriod(tab.id)}
                            className={`rounded-lg px-3.5 py-1.5 transition ${
                              patientPeriod === tab.id
                                ? "bg-white text-blue-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                        <div className="text-xs font-semibold uppercase text-slate-500">
                          Total Patients ({patientPeriod})
                        </div>
                        <div className="mt-2 text-2xl font-bold text-slate-900">
                          {totalPeriodPatients.toLocaleString("en-US")}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                        <div className="text-xs font-semibold uppercase text-slate-500">
                          Average / Active Branch
                        </div>
                        <div className="mt-2 text-2xl font-bold text-blue-700">
                          {avgPerBranch.toLocaleString("en-US")} patients
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                        <div className="text-xs font-semibold uppercase text-slate-500">
                          Highest Volume Branch
                        </div>
                        <div className="mt-2 text-base font-bold text-slate-900">
                          {topBranch ? `${topBranch.code} (${(topBranch.patientsToday * multiplier).toLocaleString("en-US")})` : "-"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {topBranch?.name}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                      <h3 className="text-base font-bold text-slate-900">
                        Top 25 Branches by Patient Volume ({periodLabel})
                      </h3>
                      <div className="mt-4 divide-y divide-slate-200">
                        {sortedByVolume.slice(0, 25).map((b, idx) => (
                          <div
                            key={b.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-xs font-bold text-slate-700">
                                {idx + 1}
                              </span>
                              <div>
                                <div className="text-sm font-semibold text-slate-900">
                                  <span className="mr-2 font-mono text-xs text-blue-700">
                                    {b.code}
                                  </span>
                                  {b.name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {b.state} • {b.doctorsOnDuty.length} doctors
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-bold text-slate-900">
                                {(b.patientsToday * multiplier).toLocaleString(
                                  "en-US"
                                )}{" "}
                                patients
                              </div>
                              <div className="text-xs text-slate-500">
                                RM{" "}
                                {(b.revenueTodayRm * multiplier).toLocaleString(
                                  "en-US"
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                );
              })()}

              {/* Daily Collections Tab */}
              {activeNav === "collections" && (
                <section className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                      <div className="text-xs font-semibold uppercase text-slate-500">
                        Total Collection Today
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900">
                        RM {summary.totalRevenueTodayRm.toLocaleString("en-US")}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                      <div className="text-xs font-semibold uppercase text-slate-500">
                        Cash Collection
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900">
                        RM {summary.totalCashRm.toLocaleString("en-US")}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                      <div className="text-xs font-semibold uppercase text-slate-500">
                        Online / QR / Card
                      </div>
                      <div className="mt-2 text-2xl font-bold text-blue-700">
                        RM {summary.totalOnlineRm.toLocaleString("en-US")}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                    <h2 className="text-base font-bold text-slate-900">
                      Top Collecting Branches Today
                    </h2>
                    <div className="mt-4 divide-y divide-slate-200">
                      {[...branches]
                        .sort((a, b) => b.revenueTodayRm - a.revenueTodayRm)
                        .slice(0, 20)
                        .map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div>
                              <span className="mr-2 font-mono text-xs font-bold text-blue-700">
                                {b.code}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {b.name}
                              </span>
                              <div className="text-xs text-slate-500">
                                Cash: RM{" "}
                                {b.cashCollectionRm.toLocaleString("en-US")} •
                                Online: RM{" "}
                                {b.onlineCollectionRm.toLocaleString("en-US")}
                              </div>
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              RM {b.revenueTodayRm.toLocaleString("en-US")}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                  <HqPanelAgingCard lang={lang} />
                </section>
              )}

              {/* Unreported Branches Tab */}
              {activeNav === "unreported" && (
                <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900">
                    Unreported Branches Today (
                    {summary.totalBranches - summary.submittedTodayCount})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Branches that have not submitted their daily collection,
                    patient, or stock update yet.
                  </p>
                  <div className="mt-4 divide-y divide-slate-200">
                    {branches
                      .filter((b) => !b.hasSubmittedToday)
                      .map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-blue-700">
                                {b.code}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {b.name}
                              </span>
                              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                Pending Report
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {b.city}, {b.state} • Tel: {b.phone}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedBranchId(b.id)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Details
                          </button>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Update Logs Tab */}
              {activeNav === "logs" && (
                <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900">
                    Branch Update Audit Trail (Who Updated)
                  </h2>
                  <p className="text-xs text-slate-500">
                    All collection, patient, doctor, and medicine stock updates
                    submitted across 500 branches.
                  </p>
                  <div className="mt-4 divide-y divide-slate-200">
                    {updateLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-mono text-xs font-bold text-blue-700">
                              {log.branchCode}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {log.branchName}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="font-semibold text-blue-700">
                              {log.updatedBy}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                              {log.roleLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {log.summary}
                          </p>
                        </div>
                        <span className="font-mono text-xs text-slate-500">
                          {log.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Supabase Setup Tab */}
              {activeNav === "setup" && (
                <section className="rounded-2xl border border-slate-300 bg-white p-6 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900">
                    Supabase Connection Guide (Free Tier)
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    The schema in{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                      supabase/schema.sql
                    </code>{" "}
                    supports daily collection reports, medicine stock, doctors
                    on duty, and staff update audit logs.
                  </p>
                  <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-700">
                    <li>
                      Run{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                        supabase/schema.sql
                      </code>{" "}
                      and{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                        supabase/seed.sql
                      </code>{" "}
                      in the Supabase SQL Editor.
                    </li>
                    <li>
                      Set{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                        NEXT_PUBLIC_SUPABASE_URL
                      </code>{" "}
                      and{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                        NEXT_PUBLIC_SUPABASE_ANON_KEY
                      </code>{" "}
                      in{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                        .env.local
                      </code>
                      .
                    </li>
                  </ol>
                </section>
              )}

              {(activeNav === "future_queue" ||
                activeNav === "future_ai_ris" ||
                activeNav === "future_einvoice" ||
                activeNav === "future_growth") && (() => {
                const plannedMap = {
                  future_queue: {
                    title:
                      lang === "ms"
                        ? "Temujanji & Paparan TV Giliran Pintar"
                        : "Patient Appointment & Smart Queue TV",
                    desc:
                      lang === "ms"
                        ? "Menu perancangan masa depan (belum dibangunkan). Rujukan ciri daripada MedicalMet:"
                        : "Planned future module menu (placeholder only). Feature blueprint from MedicalMet:",
                    items:
                      lang === "ms"
                        ? [
                            "Kalendar Temujanji Pesakit & Doktor (Tempahan Online)",
                            "Sistem Giliran Pintar dengan Paparan Skrin TV di Ruang Menunggu",
                            "Agihan Bilik Rawatan & Panggilan Pesakit Terus dari Doktor",
                            "Borang Saringan Awal Pesakit (Intake Questionnaire) melalui Pautan Sebelum Hadir",
                          ]
                        : [
                            "Online Patient & Doctor Appointment Calendar",
                            "Smart Queue Numbering with Waiting Area TV Display Integration",
                            "Room Assignment & Direct Doctor Call-Out",
                            "Pre-Visit Patient Intake Questionnaire Link",
                          ],
                  },
                  future_ai_ris: {
                    title:
                      lang === "ms"
                        ? "AI Klinikal, Radiologi (RIS) & Carta Anatomi"
                        : "Clinical AI Notes, Radiology (RIS) & Charts",
                    desc:
                      lang === "ms"
                        ? "Menu perancangan masa depan (belum dibangunkan). Rujukan ciri daripada MedicalMet:"
                        : "Planned future module menu (placeholder only). Feature blueprint from MedicalMet:",
                    items:
                      lang === "ms"
                        ? [
                            "Nota Rawatan AI (Transkripsi Suara & Ringkasan Automatik)",
                            "Terjemahan Nota Rawatan AI ke PDF (untuk Tuntutan Insurans / Rujukan)",
                            "Cadangan Ubat Berbantukan AI & Semakan Keselamatan Dos",
                            "Sistem Radiologi (RIS) untuk X-Ray / Ultrasound / MRI & Carta Anatomi Digital",
                          ]
                        : [
                            "AI Treatment Notes (Voice Transcription & Smart Summarization)",
                            "AI Note Translation & Clean PDF Export",
                            "AI Medicine Suggestions & Repeat Prescription Checks",
                            "Radiology Information System (RIS) & Digital Anatomical Charts",
                          ],
                  },
                  future_einvoice: {
                    title:
                      lang === "ms"
                        ? "e-Invois LHDN (MyInvois), TPA & Gerbang Bayaran"
                        : "LHDN e-Invoice (MyInvois), TPA & Online Payments",
                    desc:
                      lang === "ms"
                        ? "Menu perancangan masa depan (belum dibangunkan). Rujukan ciri daripada MedicalMet:"
                        : "Planned future module menu (placeholder only). Feature blueprint from MedicalMet:",
                    items:
                      lang === "ms"
                        ? [
                            "Integrasi API LHDN MyInvois (Pengesahan Masa Nyata & Kod QR pada Resit)",
                            "Sokongan e-Invois Individu & B2C Walk-in Disatukan (Consolidated)",
                            "Pengurusan Harga Panel TPA & Insurans Korporat",
                            "Gerbang Bayaran Online (FPX / DuitNow QR) & Pelan Komisen Staf/Doktor",
                          ]
                        : [
                            "LHDN MyInvois API Integration (Real-Time Validation & Receipt QR)",
                            "Individual & Consolidated B2C Walk-in e-Invoicing",
                            "TPA & Corporate Insurance Pricing Tiers",
                            "Online Payment Gateway & Doctor/Staff Commission Plans",
                          ],
                  },
                  future_growth: {
                    title:
                      lang === "ms"
                        ? "Automasi WhatsApp, Aplikasi Pesakit & Kesetiaan"
                        : "WhatsApp Automation, Patient App & Loyalty",
                    desc:
                      lang === "ms"
                        ? "Menu perancangan masa depan (belum dibangunkan). Rujukan ciri daripada MedicalMet:"
                        : "Planned future module menu (placeholder only). Feature blueprint from MedicalMet:",
                    items:
                      lang === "ms"
                        ? [
                            "Automasi WhatsApp & SMS (Peringatan Temujanji, Susulan Rawatan & Recall)",
                            "Aplikasi Mudah Alih Pesakit (Semak Rekod, Resit, Surat & Temujanji Keluarga)",
                            "Program Mata Ganjaran & Kesetiaan Pesakit (Loyalty Rewards)",
                            "Kempen Pengekalan Pesakit & Ulasan Automatik",
                          ]
                        : [
                            "WhatsApp & SMS Automation (Reminders, Follow-Ups & Recalls)",
                            "Dedicated Patient Mobile App (Records, Invoices, Letters & Family)",
                            "Patient Loyalty & Rewards Program",
                            "Retention Campaigns & Automated Feedback",
                          ],
                  },
                }[activeNav];

                return (
                  <section className="rounded-2xl border border-slate-300 border-t-4 border-t-blue-700 bg-white p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800 ring-1 ring-blue-200">
                          {lang === "ms"
                            ? "Menu Perancangan • Akan Datang"
                            : "Planned Menu • Coming Soon"}
                        </span>
                        <h2 className="mt-2 text-lg font-bold text-slate-900">
                          {plannedMap.title}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {plannedMap.desc}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {plannedMap.items.map((item, idx) => (
                        <div
                          key={item}
                          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-100 font-mono text-[11px] font-bold text-blue-800">
                            {idx + 1}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })()}

            </>
          )}
        </main>
      </div>

      {/* Slide-over Branch Detail Drawer (HQ View) */}
      {selectedBranch && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-300 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-700">
                    {selectedBranch.code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STOCK_BADGE[selectedBranch.medicineStockStatus]}`}
                  >
                    Stock {selectedBranch.medicineStockStatus}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedBranch.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedBranch.city}, {selectedBranch.state} • Tel:{" "}
                  {selectedBranch.phone}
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

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-300 p-3">
                  <div className="text-[11px] text-slate-500">Patients</div>
                  <div className="mt-1 text-xl font-bold text-slate-900">
                    {selectedBranch.patientsToday}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-300 p-3">
                  <div className="text-[11px] text-slate-500">Cash</div>
                  <div className="mt-1 text-lg font-bold text-slate-900">
                    RM {selectedBranch.cashCollectionRm.toLocaleString("en-US")}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-300 p-3">
                  <div className="text-[11px] text-slate-500">Online/QR</div>
                  <div className="mt-1 text-lg font-bold text-blue-700">
                    RM{" "}
                    {selectedBranch.onlineCollectionRm.toLocaleString("en-US")}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Doctors On Duty ({selectedBranch.doctorsOnDuty.length})
                </h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedBranch.doctorsOnDuty.map((doc) => (
                    <span
                      key={doc}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      {doc}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Medicine Stock Status
                </h4>
                <div className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-300">
                  {selectedBranch.medicineItems.map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-medium text-slate-900">
                        {m.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-700">
                          {m.quantity} {m.unit}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STOCK_BADGE[m.status]}`}
                        >
                          {m.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs">
                <div>
                  <span className="text-slate-500">Updated By:</span>{" "}
                  <strong className="text-slate-900">
                    {selectedBranch.updatedBy} ({selectedBranch.updatedByRole})
                  </strong>
                </div>
                <div className="mt-1">
                  <span className="text-slate-500">Updated At:</span>{" "}
                  <strong className="text-slate-900">
                    {selectedBranch.lastUpdatedTime}
                  </strong>
                </div>
                <div className="mt-1">
                  <span className="text-slate-500">Notes:</span>{" "}
                  <span className="text-slate-700">{selectedBranch.notes}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-300 p-4">
              <button
                type="button"
                onClick={() => setSelectedBranchId(null)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
      <BranchLiveModal
        branch={inspectedBranch}
        lang={lang}
        onClose={() => setInspectedBranch(null)}
      />
    </div>
  );
}
