import type {
  ClinicBranch,
  HqSummary,
  MedicineStockItem,
  StockStatus,
  UpdateLogEntry,
} from "./types";

interface StateConfig {
  state: string;
  zone: ClinicBranch["zone"];
  cities: string[];
}

const MALAYSIA_STATES: StateConfig[] = [
  {
    state: "Selangor",
    zone: "Central",
    cities: [
      "Shah Alam",
      "Petaling Jaya",
      "Subang Jaya",
      "Klang",
      "Kajang",
      "Bangi",
      "Rawang",
      "Puchong",
    ],
  },
  {
    state: "WP Kuala Lumpur",
    zone: "Central",
    cities: [
      "Cheras",
      "Setapak",
      "Bangsar",
      "Kepong",
      "Wangsa Maju",
      "Bukit Bintang",
    ],
  },
  {
    state: "Johor",
    zone: "Southern",
    cities: [
      "Johor Bahru",
      "Batu Pahat",
      "Muar",
      "Kluang",
      "Pasir Gudang",
      "Skudai",
    ],
  },
  {
    state: "Pulau Pinang",
    zone: "Northern",
    cities: [
      "Georgetown",
      "Butterworth",
      "Bayan Lepas",
      "Bukit Mertajam",
      "Nibong Tebal",
    ],
  },
  {
    state: "Perak",
    zone: "Northern",
    cities: ["Ipoh", "Taiping", "Teluk Intan", "Sitiawan", "Kampar"],
  },
  {
    state: "Kedah",
    zone: "Northern",
    cities: ["Alor Setar", "Sungai Petani", "Kulim", "Langkawi", "Jitra"],
  },
  {
    state: "Pahang",
    zone: "East Coast",
    cities: ["Kuantan", "Temerloh", "Bentong", "Raub", "Pekan"],
  },
  {
    state: "Kelantan",
    zone: "East Coast",
    cities: ["Kota Bharu", "Pasir Mas", "Tanah Merah", "Machang"],
  },
  {
    state: "Terengganu",
    zone: "East Coast",
    cities: ["Kuala Terengganu", "Kemaman", "Dungun", "Besut"],
  },
  {
    state: "Negeri Sembilan",
    zone: "Southern",
    cities: ["Seremban", "Nilai", "Port Dickson", "Senawang"],
  },
  {
    state: "Melaka",
    zone: "Southern",
    cities: ["Melaka City", "Ayer Keroh", "Alor Gajah", "Jasin"],
  },
  {
    state: "Sabah",
    zone: "Borneo",
    cities: ["Kota Kinabalu", "Sandakan", "Tawau", "Lahad Datu"],
  },
  {
    state: "Sarawak",
    zone: "Borneo",
    cities: ["Kuching", "Miri", "Sibu", "Bintulu"],
  },
  {
    state: "Perlis",
    zone: "Northern",
    cities: ["Kangar", "Arau"],
  },
  {
    state: "WP Putrajaya",
    zone: "Central",
    cities: ["Presint 8", "Presint 15"],
  },
];

const SAMPLE_DOCTORS = [
  "Dr. Azharul Nizam",
  "Dr. Nur Syafiqah",
  "Dr. Amirul Hakim",
  "Dr. Chong Mei Ling",
  "Dr. S. Karthik",
  "Dr. Farah Nabila",
  "Dr. Hafizuddin Omar",
  "Dr. Aisyah Rahman",
  "Dr. Lim Wei Jian",
  "Dr. Priya Nair",
];

const SAMPLE_UPDATERS = [
  { name: "Ms. Siti Aminah", role: "Front Desk Clerk" },
  { name: "Mr. Firdaus Razak", role: "Clinic Assistant" },
  { name: "Ms. Nurul Izzah", role: "Branch Supervisor" },
  { name: "Ms. Noraini Salleh", role: "Pharmacy / Stock" },
  { name: "Mr. Danial Hakim", role: "Front Desk Clerk" },
];

export function deriveOverallStockStatus(
  items: MedicineStockItem[]
): StockStatus {
  if (items.some((item) => item.status === "Critical")) return "Critical";
  if (items.some((item) => item.status === "Low")) return "Low";
  return "Sufficient";
}

function buildMedicineItems(index: number): MedicineStockItem[] {
  const isCritical = index % 29 === 0;
  const isLow = !isCritical && index % 12 === 0;

  return [
    {
      name: "Paracetamol 500mg",
      quantity: isCritical ? 8 : isLow ? 22 : 120 + (index % 80),
      unit: "boxes",
      status: isCritical ? "Critical" : isLow ? "Low" : "Sufficient",
    },
    {
      name: "Amoxicillin 500mg",
      quantity: isCritical ? 12 : isLow ? 18 : 85 + (index % 45),
      unit: "boxes",
      status: isCritical ? "Low" : isLow ? "Low" : "Sufficient",
    },
    {
      name: "Cough Syrup",
      quantity: isLow ? 14 : 60 + (index % 40),
      unit: "bottles",
      status: isLow ? "Low" : "Sufficient",
    },
    {
      name: "Chronic / Insulin Pack",
      quantity: isCritical ? 5 : 40 + (index % 30),
      unit: "packs",
      status: isCritical ? "Critical" : "Sufficient",
    },
  ];
}

export function generateInitialBranches(): ClinicBranch[] {
  const branches: ClinicBranch[] = [];

  for (let i = 1; i <= 500; i++) {
    const stateCfg = MALAYSIA_STATES[(i - 1) % MALAYSIA_STATES.length];
    const city = stateCfg.cities[i % stateCfg.cities.length];
    const code = `AZH-${String(i).padStart(3, "0")}`;

    const isActive = i % 62 !== 0;
    const hasSubmittedToday = isActive && i % 19 !== 0;

    const patientsToday = !isActive
      ? 0
      : hasSubmittedToday
        ? 22 + (i % 38)
        : 8 + (i % 10);

    const cashCollectionRm = !isActive
      ? 0
      : Math.round(patientsToday * (28 + (i % 12)));
    const onlineCollectionRm = !isActive
      ? 0
      : Math.round(patientsToday * (42 + (i % 18)));
    const revenueTodayRm = cashCollectionRm + onlineCollectionRm;

    const doctorCount = !isActive ? 0 : i % 5 === 0 ? 3 : i % 9 === 0 ? 1 : 2;
    const doctorsOnDuty: string[] = [];
    for (let d = 0; d < doctorCount; d++) {
      doctorsOnDuty.push(SAMPLE_DOCTORS[(i + d * 3) % SAMPLE_DOCTORS.length]);
    }

    const medicineItems = buildMedicineItems(i);
    const medicineStockStatus = deriveOverallStockStatus(medicineItems);

    const updater = SAMPLE_UPDATERS[i % SAMPLE_UPDATERS.length];
    const hour = 8 + (i % 9);
    const minute = (i * 7) % 60;
    const lastUpdatedTime = hasSubmittedToday
      ? `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
      : "Not updated";

    branches.push({
      id: `branch-${i}`,
      code,
      name: `Klinik Azhar ${city} #${i}`,
      state: stateCfg.state,
      zone: stateCfg.zone,
      city,
      phone: `03-${String(4100000 + i * 173).slice(0, 7)}`,
      isActive,
      patientsToday,
      cashCollectionRm,
      onlineCollectionRm,
      revenueTodayRm,
      doctorsOnDuty,
      staffCount: !isActive ? 0 : doctorCount * 3 + 2 + (i % 4),
      medicineStockStatus,
      medicineItems,
      notes:
        medicineStockStatus === "Critical"
          ? "Urgent restock needed for Paracetamol & Insulin."
          : medicineStockStatus === "Low"
            ? "Please schedule cough syrup restock for next week."
            : "Daily operations running smoothly.",
      updatedBy: hasSubmittedToday ? updater.name : "-",
      updatedByRole: hasSubmittedToday ? updater.role : "-",
      lastUpdatedTime,
      hasSubmittedToday,
    });
  }

  return branches;
}

export function generateInitialLogs(
  branches: ClinicBranch[]
): UpdateLogEntry[] {
  return branches
    .filter((b) => b.hasSubmittedToday)
    .slice(0, 15)
    .map((b, idx) => ({
      id: `log-init-${idx + 1}`,
      branchId: b.id,
      branchCode: b.code,
      branchName: b.name,
      updatedBy: b.updatedBy,
      roleLabel: b.updatedByRole,
      summary: `Updated ${b.patientsToday} patients, collection RM ${b.revenueTodayRm.toLocaleString("en-US")}, stock ${b.medicineStockStatus}`,
      timestamp: b.lastUpdatedTime,
    }));
}

export function computeHqSummary(branches: ClinicBranch[]): HqSummary {
  let activeBranches = 0;
  let submittedTodayCount = 0;
  let totalPatientsToday = 0;
  let totalCashRm = 0;
  let totalOnlineRm = 0;
  let totalRevenueTodayRm = 0;
  let lowStockBranches = 0;
  let criticalStockBranches = 0;
  let totalDoctorsOnDuty = 0;

  for (const b of branches) {
    if (b.isActive) activeBranches++;
    if (b.hasSubmittedToday) submittedTodayCount++;
    totalPatientsToday += b.patientsToday;
    totalCashRm += b.cashCollectionRm;
    totalOnlineRm += b.onlineCollectionRm;
    totalRevenueTodayRm += b.revenueTodayRm;
    totalDoctorsOnDuty += b.doctorsOnDuty.length;
    if (b.medicineStockStatus === "Low") lowStockBranches++;
    if (b.medicineStockStatus === "Critical") criticalStockBranches++;
  }

  return {
    totalBranches: branches.length,
    activeBranches,
    submittedTodayCount,
    totalPatientsToday,
    totalCashRm,
    totalOnlineRm,
    totalRevenueTodayRm,
    lowStockBranches,
    criticalStockBranches,
    totalDoctorsOnDuty,
  };
}

export interface ZonePerformance {
  zone: ClinicBranch["zone"];
  branchCount: number;
  patientsToday: number;
  revenueRm: number;
  stockAlertCount: number;
}

export function computeZoneStats(branches: ClinicBranch[]): ZonePerformance[] {
  const zones: ClinicBranch["zone"][] = [
    "Central",
    "Southern",
    "Northern",
    "East Coast",
    "Borneo",
  ];

  return zones.map((zone) => {
    const list = branches.filter((b) => b.zone === zone);
    return {
      zone,
      branchCount: list.length,
      patientsToday: list.reduce((s, b) => s + b.patientsToday, 0),
      revenueRm: list.reduce((s, b) => s + b.revenueTodayRm, 0),
      stockAlertCount: list.filter(
        (b) => b.medicineStockStatus !== "Sufficient"
      ).length,
    };
  });
}

export interface StatePerformance {
  state: string;
  zone: ClinicBranch["zone"];
  branchCount: number;
  patientsToday: number;
  revenueRm: number;
  stockAlertCount: number;
}

export function computeStateStats(branches: ClinicBranch[]): StatePerformance[] {
  const map = new Map<
    string,
    {
      zone: ClinicBranch["zone"];
      count: number;
      patients: number;
      revenue: number;
      alerts: number;
    }
  >();

  for (const b of branches) {
    const entry = map.get(b.state) ?? {
      zone: b.zone,
      count: 0,
      patients: 0,
      revenue: 0,
      alerts: 0,
    };
    entry.count += 1;
    entry.patients += b.patientsToday;
    entry.revenue += b.revenueTodayRm;
    if (b.medicineStockStatus !== "Sufficient") entry.alerts += 1;
    map.set(b.state, entry);
  }

  return Array.from(map.entries())
    .map(([state, v]) => ({
      state,
      zone: v.zone,
      branchCount: v.count,
      patientsToday: v.patients,
      revenueRm: v.revenue,
      stockAlertCount: v.alerts,
    }))
    .sort((a, b) => b.revenueRm - a.revenueRm);
}
