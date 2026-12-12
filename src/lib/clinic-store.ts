import {
  generateInitialBranches,
  generateInitialLogs,
} from "./mock-data";
import type {
  ClinicBranch,
  ConsultationRecord,
  PanelCompany,
  PanelVisitRecord,
  PatientQueueItem,
  RegisteredPatient,
  UpdateLogEntry,
} from "./types";

export type HqScope = "super_admin" | "regional_northern" | "finance";

export type AuthSession =
  | { role: "hq"; userName: string; hqScope?: HqScope }
  | { role: "branch"; branchId: string; userName: string; userRole: string }
  | { role: "doctor"; branchId: string; doctorName: string }
  | null;

export function maskIcNumber(ic: string): string {
  const clean = ic.trim();
  if (!clean || clean === "-") return "-";
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 6)}-**-****`;
}

export type AppLang = "en" | "ms";

const SESSION_KEY = "klinik_azhar_session_v2";
const BRANCHES_KEY = "klinik_azhar_branches_v5";
const LOGS_KEY = "klinik_azhar_logs_v2";
const LANG_KEY = "klinik_azhar_lang_v1";
const PANELS_KEY = "klinik_azhar_panels_v1";
const PANEL_VISITS_KEY = "klinik_azhar_panel_visits_v1";
const CONSULTATIONS_KEY = "klinik_azhar_consultations_v1";
const PATIENT_QUEUE_KEY = "klinik_azhar_patient_queue_v2";
const PATIENTS_KEY = "klinik_azhar_patients_v1";

export function readStoredLang(): AppLang {
  if (typeof window === "undefined") return "en";
  try {
    const raw = window.localStorage.getItem(LANG_KEY);
    return raw === "ms" ? "ms" : "en";
  } catch {
    return "en";
  }
}

export function writeStoredLang(lang: AppLang): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore storage quota errors
  }
}

export function readStoredSession(): AuthSession {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function readStoredBranches(): ClinicBranch[] {
  if (typeof window === "undefined") return generateInitialBranches();
  try {
    const raw = window.localStorage.getItem(BRANCHES_KEY);
    if (!raw) return generateInitialBranches();
    const parsed = JSON.parse(raw) as ClinicBranch[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : generateInitialBranches();
  } catch {
    return generateInitialBranches();
  }
}

export function writeStoredBranches(branches: ClinicBranch[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BRANCHES_KEY, JSON.stringify(branches));
  } catch {
    // Ignore storage quota errors
  }
}

export function readStoredLogs(branches: ClinicBranch[]): UpdateLogEntry[] {
  if (typeof window === "undefined") return generateInitialLogs(branches);
  try {
    const raw = window.localStorage.getItem(LOGS_KEY);
    if (!raw) return generateInitialLogs(branches);
    const parsed = JSON.parse(raw) as UpdateLogEntry[];
    return Array.isArray(parsed) ? parsed : generateInitialLogs(branches);
  } catch {
    return generateInitialLogs(branches);
  }
}

export function writeStoredLogs(logs: UpdateLogEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultPanelsForBranch(branchId: string): PanelCompany[] {
  return [
    {
      id: `panel-mbs-${branchId}`,
      branchId,
      companyName: "Majlis Bandaraya Sepang",
      contactPerson: "Pn. Nurul Huda (Unit HR & Kebajikan)",
      email: "claim.hr@mbsepang.gov.my",
      phone: "03-83190200",
    },
    {
      id: `panel-tnb-${branchId}`,
      branchId,
      companyName: "Tenaga Nasional Berhad (TNB)",
      contactPerson: "En. Hafizuddin (Medical Benefits)",
      email: "medical.claim@tnb.com.my",
      phone: "03-22965566",
    },
  ];
}

export function getDefaultPanelVisitsForBranch(
  branchId: string
): PanelVisitRecord[] {
  const mbsId = `panel-mbs-${branchId}`;
  const currentMonth = new Date().toISOString().slice(0, 7);
  return [
    {
      id: `pv-1-${branchId}`,
      branchId,
      panelId: mbsId,
      patientName: "Ahmad Faiz bin Roslan",
      staffId: "MBS-1042",
      visitDate: `${currentMonth}-03`,
      visitDay: "Thursday",
      visitTime: "09:15 AM",
      diagnosis: "Upper Respiratory Tract Infection (Fever & Cough)",
      medicines: "Paracetamol 500mg, Cough Syrup, Vitamin C",
      mcGiven: true,
      mcDays: 2,
      amountRm: 85,
      claimMonth: currentMonth,
    },
    {
      id: `pv-2-${branchId}`,
      branchId,
      panelId: mbsId,
      patientName: "Siti Aisyah binti Kamarudin",
      staffId: "MBS-2189",
      visitDate: `${currentMonth}-07`,
      visitDay: "Monday",
      visitTime: "11:40 AM",
      diagnosis: "Acute Gastritis",
      medicines: "Omeprazole 20mg, Antacid Suspension",
      mcGiven: false,
      mcDays: 0,
      amountRm: 65,
      claimMonth: currentMonth,
    },
    {
      id: `pv-3-${branchId}`,
      branchId,
      panelId: mbsId,
      patientName: "Muhammad Hafiz bin Zulkifli",
      staffId: "MBS-0874",
      visitDate: `${currentMonth}-11`,
      visitDay: "Friday",
      visitTime: "03:20 PM",
      diagnosis: "Migraine & Hypertension Follow-up",
      medicines: "Amlodipine 5mg, Sumatriptan 50mg",
      mcGiven: true,
      mcDays: 1,
      amountRm: 110,
      claimMonth: currentMonth,
    },
  ];
}

export function readStoredPanels(branchId: string): PanelCompany[] {
  if (typeof window === "undefined") return getDefaultPanelsForBranch(branchId);
  try {
    const raw = window.localStorage.getItem(PANELS_KEY);
    if (!raw) return getDefaultPanelsForBranch(branchId);
    const all = JSON.parse(raw) as PanelCompany[];
    const forBranch = all.filter((p) => p.branchId === branchId);
    return forBranch.length > 0 ? forBranch : getDefaultPanelsForBranch(branchId);
  } catch {
    return getDefaultPanelsForBranch(branchId);
  }
}

export function writeStoredPanelsForBranch(
  branchId: string,
  panels: PanelCompany[]
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(PANELS_KEY);
    const existing = raw ? (JSON.parse(raw) as PanelCompany[]) : [];
    const others = existing.filter((p) => p.branchId !== branchId);
    window.localStorage.setItem(
      PANELS_KEY,
      JSON.stringify([...others, ...panels])
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readStoredPanelVisits(branchId: string): PanelVisitRecord[] {
  if (typeof window === "undefined") {
    return getDefaultPanelVisitsForBranch(branchId);
  }
  try {
    const raw = window.localStorage.getItem(PANEL_VISITS_KEY);
    if (!raw) return getDefaultPanelVisitsForBranch(branchId);
    const all = JSON.parse(raw) as PanelVisitRecord[];
    const forBranch = all.filter((v) => v.branchId === branchId);
    return forBranch.length > 0
      ? forBranch
      : getDefaultPanelVisitsForBranch(branchId);
  } catch {
    return getDefaultPanelVisitsForBranch(branchId);
  }
}

export function writeStoredPanelVisitsForBranch(
  branchId: string,
  visits: PanelVisitRecord[]
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(PANEL_VISITS_KEY);
    const existing = raw ? (JSON.parse(raw) as PanelVisitRecord[]) : [];
    const others = existing.filter((v) => v.branchId !== branchId);
    window.localStorage.setItem(
      PANEL_VISITS_KEY,
      JSON.stringify([...others, ...visits])
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultConsultations(branchId: string): ConsultationRecord[] {
  return [
    {
      id: `cons-seed-1-${branchId}`,
      branchId,
      branchCode: "AZH-001",
      doctorName: "Dr. Nur Syafiqah",
      patientName: "Nurul Huda binti Ahmad",
      patientType: "panel",
      panelName: "Majlis Bandaraya Sepang",
      diagnosis: "Acute Tonsillitis",
      doctorNotes:
        "Temp 38.2°C, throat inflamed. Complete 5-day antibiotic course, gargle warm salt water.",
      prescribedMedicines: [
        { name: "Amoxicillin 500mg", quantity: 1, unit: "boxes" },
        { name: "Paracetamol 500mg", quantity: 1, unit: "boxes" },
      ],
      mcGiven: true,
      mcDays: 2,
      feeRm: 95,
      paymentMethod: "panel",
      timestamp: "2026-11-18 • 10:15 AM",
    },
    {
      id: `cons-seed-2-${branchId}`,
      branchId,
      branchCode: "AZH-001",
      doctorName: "Dr. Azharul Nizam",
      patientName: "Tan Wei Ming",
      patientType: "walk_in",
      diagnosis: "Tension Headache & Mild Dehydration",
      doctorNotes:
        "BP 118/76. Advised adequate hydration and screen breaks.",
      prescribedMedicines: [
        { name: "Paracetamol 500mg", quantity: 1, unit: "boxes" },
      ],
      mcGiven: false,
      mcDays: 0,
      feeRm: 55,
      paymentMethod: "online",
      timestamp: "2026-10-29 • 03:40 PM",
    },
    {
      id: `cons-seed-3-${branchId}`,
      branchId,
      branchCode: "AZH-001",
      doctorName: "Dr. Azharul Nizam",
      patientName: "Ahmad Faiz bin Roslan",
      patientType: "panel",
      panelName: "Majlis Bandaraya Sepang",
      diagnosis: "Upper Respiratory Tract Infection (URTI)",
      doctorNotes:
        "Lungs clear. Take cough syrup 10ml TDS after meals.",
      prescribedMedicines: [
        { name: "Cough Syrup", quantity: 1, unit: "bottles" },
        { name: "Paracetamol 500mg", quantity: 1, unit: "boxes" },
      ],
      mcGiven: true,
      mcDays: 1,
      feeRm: 85,
      paymentMethod: "panel",
      timestamp: "2026-12-03 • 09:15 AM",
    },
  ];
}

export function readStoredConsultations(branchId: string): ConsultationRecord[] {
  if (typeof window === "undefined") return getDefaultConsultations(branchId);
  try {
    const raw = window.localStorage.getItem(CONSULTATIONS_KEY);
    if (!raw) return getDefaultConsultations(branchId);
    const all = JSON.parse(raw) as ConsultationRecord[];
    const forBranch = all.filter((c) => c.branchId === branchId);
    return forBranch.length > 0
      ? forBranch
      : getDefaultConsultations(branchId);
  } catch {
    return getDefaultConsultations(branchId);
  }
}

export function writeStoredConsultationsForBranch(
  branchId: string,
  records: ConsultationRecord[]
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(CONSULTATIONS_KEY);
    const existing = raw ? (JSON.parse(raw) as ConsultationRecord[]) : [];
    const others = existing.filter((c) => c.branchId !== branchId);
    window.localStorage.setItem(
      CONSULTATIONS_KEY,
      JSON.stringify([...others, ...records])
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultPatientQueueForBranch(
  branchId: string
): PatientQueueItem[] {
  return [
    {
      id: `pq-1-${branchId}`,
      queueNumber: "Q-001",
      branchId,
      patientName: "Nurul Huda binti Ahmad",
      icNumber: "920415-10-5431",
      phone: "012-3456789",
      patientType: "panel",
      panelId: `panel-mbs-${branchId}`,
      panelName: "Majlis Bandaraya Sepang",
      staffId: "MBS-1108",
      paymentMethod: "panel",
      complaint: "Demam & sakit tekak sejak semalam",
      registeredBy: "Ms. Siti Aminah",
      registeredAt: "09:10 AM",
      status: "waiting_doctor",
    },
    {
      id: `pq-2-${branchId}`,
      queueNumber: "Q-002",
      branchId,
      patientName: "Tan Wei Ming",
      icNumber: "880912-14-6123",
      phone: "019-8765432",
      patientType: "walk_in",
      paymentMethod: "online",
      complaint: "Sakit kepala & pening",
      registeredBy: "Ms. Siti Aminah",
      registeredAt: "09:22 AM",
      status: "waiting_doctor",
    },
  ];
}

export function readStoredPatientQueue(branchId: string): PatientQueueItem[] {
  if (typeof window === "undefined") {
    return getDefaultPatientQueueForBranch(branchId);
  }
  try {
    const raw = window.localStorage.getItem(PATIENT_QUEUE_KEY);
    if (!raw) return getDefaultPatientQueueForBranch(branchId);
    const all = JSON.parse(raw) as PatientQueueItem[];
    const forBranch = all.filter((q) => q.branchId === branchId);
    return forBranch.length > 0
      ? forBranch
      : getDefaultPatientQueueForBranch(branchId);
  } catch {
    return getDefaultPatientQueueForBranch(branchId);
  }
}

export function writeStoredPatientQueueForBranch(
  branchId: string,
  queue: PatientQueueItem[]
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(PATIENT_QUEUE_KEY);
    const existing = raw ? (JSON.parse(raw) as PatientQueueItem[]) : [];
    const others = existing.filter((q) => q.branchId !== branchId);
    window.localStorage.setItem(
      PATIENT_QUEUE_KEY,
      JSON.stringify([...others, ...queue])
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultPatients(): RegisteredPatient[] {
  return [
    {
      id: "pat-1",
      icNumber: "920415-10-5431",
      fullName: "Nurul Huda binti Ahmad",
      phone: "012-3456789",
      defaultType: "panel",
      staffId: "MBS-1108",
      lastVisitDate: "2026-12-10",
    },
    {
      id: "pat-2",
      icNumber: "880912-14-6123",
      fullName: "Tan Wei Ming",
      phone: "019-8765432",
      defaultType: "walk_in",
      lastVisitDate: "2026-12-08",
    },
    {
      id: "pat-3",
      icNumber: "950120-01-5210",
      fullName: "Ahmad Faiz bin Roslan",
      phone: "017-2233445",
      defaultType: "panel",
      staffId: "MBS-1042",
      lastVisitDate: "2026-12-03",
    },
  ];
}

export function readStoredPatients(): RegisteredPatient[] {
  if (typeof window === "undefined") return getDefaultPatients();
  try {
    const raw = window.localStorage.getItem(PATIENTS_KEY);
    if (!raw) return getDefaultPatients();
    const parsed = JSON.parse(raw) as RegisteredPatient[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : getDefaultPatients();
  } catch {
    return getDefaultPatients();
  }
}

export function writeStoredPatients(patients: RegisteredPatient[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
  } catch {
    // Ignore storage quota errors
  }
}

export interface StockMovementRecord {
  id: string;
  branchId: string;
  branchCode: string;
  medicineName: string;
  actionType: "taken" | "updated" | "added";
  quantityChanged: number;
  remainingBalance: number;
  unit: string;
  actorName: string;
  note: string;
  dateTime: string;
}

const STOCK_MOVEMENTS_KEY = "klinik_azhar_stock_movements_v1";

export function readStoredStockMovements(): StockMovementRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STOCK_MOVEMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StockMovementRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeStoredStockMovements(records: StockMovementRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STOCK_MOVEMENTS_KEY,
      JSON.stringify(records.slice(0, 200))
    );
  } catch {
    // Ignore storage quota errors
  }
}
