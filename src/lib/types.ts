export type StockStatus = "Sufficient" | "Low" | "Critical";

export interface MedicineStockItem {
  name: string;
  quantity: number;
  unit: string;
  status: StockStatus;
  batchNo?: string;
  expiryDate?: string;
}

export interface UpdateLogEntry {
  id: string;
  branchId: string;
  branchCode: string;
  branchName: string;
  updatedBy: string;
  roleLabel: string;
  summary: string;
  timestamp: string;
}

export interface ClinicBranch {
  id: string;
  code: string;
  name: string;
  state: string;
  zone: "Central" | "Northern" | "Southern" | "East Coast" | "Borneo";
  city: string;
  phone: string;
  isActive: boolean;
  patientsToday: number;
  cashCollectionRm: number;
  onlineCollectionRm: number;
  revenueTodayRm: number;
  doctorsOnDuty: string[];
  staffCount: number;
  medicineStockStatus: StockStatus;
  medicineItems: MedicineStockItem[];
  notes: string;
  updatedBy: string;
  updatedByRole: string;
  lastUpdatedTime: string;
  hasSubmittedToday: boolean;
}

export interface HqSummary {
  totalBranches: number;
  activeBranches: number;
  submittedTodayCount: number;
  totalPatientsToday: number;
  totalCashRm: number;
  totalOnlineRm: number;
  totalRevenueTodayRm: number;
  lowStockBranches: number;
  criticalStockBranches: number;
  totalDoctorsOnDuty: number;
}

export interface PanelCompany {
  id: string;
  branchId: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
}

export interface PanelVisitRecord {
  id: string;
  branchId: string;
  panelId: string;
  patientName: string;
  staffId: string;
  visitDate: string;
  visitDay: string;
  visitTime: string;
  diagnosis: string;
  medicines: string;
  mcGiven: boolean;
  mcDays: number;
  amountRm: number;
  claimMonth: string;
}

export interface ConsultationRecord {
  id: string;
  branchId: string;
  branchCode: string;
  doctorName: string;
  patientName: string;
  patientType: "walk_in" | "panel";
  panelName?: string;
  diagnosis: string;
  doctorNotes?: string;
  prescribedMedicines: { name: string; quantity: number; unit: string }[];
  mcGiven: boolean;
  mcDays: number;
  feeRm: number;
  paymentMethod: "cash" | "online" | "panel";
  timestamp: string;
}

export interface PatientQueueItem {
  id: string;
  queueNumber: string;
  branchId: string;
  patientName: string;
  icNumber?: string;
  phone?: string;
  patientType: "walk_in" | "panel";
  panelId?: string;
  panelName?: string;
  staffId?: string;
  paymentMethod: "cash" | "online" | "panel";
  complaint: string;
  registeredBy: string;
  registeredAt: string;
  status: "waiting_doctor" | "ready_dispense" | "completed";
  doctorName?: string;
  diagnosis?: string;
  doctorNotes?: string;
  prescribedMedicines?: { name: string; quantity: number; unit: string }[];
  mcGiven?: boolean;
  mcDays?: number;
  otherDocument?: string;
  feeRm?: number;
  treatedAt?: string;
  dispensedBy?: string;
  completedAt?: string;
}

export interface RegisteredPatient {
  id: string;
  icNumber: string;
  fullName: string;
  phone: string;
  defaultType: "walk_in" | "panel";
  panelId?: string;
  staffId?: string;
  lastVisitDate: string;
}
