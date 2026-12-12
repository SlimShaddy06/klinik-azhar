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
  "Dr. Mohd Ridha Bin Abdullah",
  "Dr. Rosyafatin Binti Hassan",
  "Dr. Muhammad Firdaus Bin Mohd Rasidi",
  "Dr. Wan Mohamad Alimin Bin Wan Ariffin",
  "Dr. Zahida Binti Ahmad",
  "Dr. Adnan Bin Omar",
  "Dr. Mohd Zamani Bin Md Nor",
  "Dr. Muhammad Arif Fahmi Bin Abu Bakar",
  "Dr. Mohd Aqyounie Bin Mohamad Aziz",
  "Dr. Tahir Bin Ahmad",
  "Dr. Nabilah Binti Hassan",
  "Dr. Sha'ari Bin Mohd Noor",
  "Dr. Yusri Bin Zakaria",
  "Dr. Muhammad Faiz Bin Hassan Basri",
  "Dr. Mohd Adeeb Aiman Bin Rosli",
  "Dr. Mohamad Zahidan Bin Md Nor",
  "Dr. Nur Shahzlina Binti Jamaluddin",
  "Dr. Syed Ameer Raif Bin Syed Hussin",
  "Dr. Anis Farah Syafiqah Binti Ab Razak",
  "Dr. Aina Bt Zahari",
  "Dr. Abdul Rahim Bin Abdul Razak",
  "Dr. Meor Aris Bin Hj. Mohamed Khan",
  "Dr. Mohamad Shahrizal Bin Mohamad Rozali",
  "Dr. Sofia Zaihan Bt Ismadi",
  "Dr. Siti Rafidah Binti Khalid",
  "Dr. Kamal Syakier Bin Mohamed",
  "Dr. Ahmad Afiq Bin Kamaruddin",
  "Dr. Muhammad Akbar Bin Abdullah",
  "Dr. Fathi Bin Abdullah",
  "Dr. Nor Iziani Sazlia Binti Mohamed",
];

interface RealPdarBranch {
  name: string;
  city: string;
  state: string;
  zone: ClinicBranch["zone"];
  doctor?: string;
}

const REAL_PDAR_BRANCHES: RealPdarBranch[] = [
  { name: "Poliklinik Dr. Azhar Kuala Perlis", city: "Kuala Perlis", state: "Perlis", zone: "Northern", doctor: "Dr. Mohd Ridha Bin Abdullah" },
  { name: "Poliklinik Dr. Azhar Kangar", city: "Kangar", state: "Perlis", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Jejawi", city: "Arau", state: "Perlis", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Simpang Empat Perlis", city: "Simpang Empat", state: "Perlis", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Beseri", city: "Beseri", state: "Perlis", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Padang Besar", city: "Padang Besar", state: "Perlis", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Pauh", city: "Arau", state: "Perlis", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Taman Pasu", city: "Jitra", state: "Kedah", zone: "Northern", doctor: "Dr. Rosyafatin Binti Hassan" },
  { name: "Poliklinik Dr. Azhar Alor Mengkudu", city: "Alor Setar", state: "Kedah", zone: "Northern", doctor: "Dr. Muhammad Firdaus Bin Mohd Rasidi" },
  { name: "Poliklinik Dr. Azhar Mergong", city: "Alor Setar", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Datuk Kumbar", city: "Alor Setar", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Simpang Empat Alor Star", city: "Alor Setar", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Kerpan", city: "Air Hitam", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Kuala Kedah", city: "Kuala Kedah", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Guar Chempedak", city: "Guar Chempedak", state: "Kedah", zone: "Northern", doctor: "Dr. Wan Mohamad Alimin Bin Wan Ariffin" },
  { name: "Poliklinik Dr. Azhar Bandar Puteri Jaya", city: "Sungai Petani", state: "Kedah", zone: "Northern", doctor: "Dr. Zahida Binti Ahmad" },
  { name: "Poliklinik Dr. Azhar Taman Cindai Jaya", city: "Sungai Petani", state: "Kedah", zone: "Northern", doctor: "Dr. Adnan Bin Omar" },
  { name: "Poliklinik Dr. Azhar Taman Kelisa", city: "Sungai Petani", state: "Kedah", zone: "Northern", doctor: "Dr. Mohd Zamani Bin Md Nor" },
  { name: "Poliklinik Dr. Azhar Taman Keladi", city: "Sungai Petani", state: "Kedah", zone: "Northern", doctor: "Dr. Muhammad Arif Fahmi Bin Abu Bakar" },
  { name: "Poliklinik Dr. Azhar Pekan Baru", city: "Sungai Petani", state: "Kedah", zone: "Northern", doctor: "Dr. Mohd Aqyounie Bin Mohamad Aziz" },
  { name: "Poliklinik Dr. Azhar Taman Ria", city: "Sungai Petani", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Taman Sejati", city: "Sungai Petani", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Taman Tuanku Haminah", city: "Sungai Petani", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Teluk Bayu SP", city: "Sungai Petani", state: "Kedah", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Kelang Lama", city: "Kulim", state: "Kedah", zone: "Northern", doctor: "Dr. Tahir Bin Ahmad" },
  { name: "Poliklinik Dr. Azhar Cemara Sg. Layar", city: "Sungai Petani", state: "Kedah", zone: "Northern", doctor: "Dr. Nabilah Binti Hassan" },
  { name: "Poliklinik Dr. Azhar Serdang", city: "Serdang", state: "Kedah", zone: "Northern", doctor: "Dr. Sha'ari Bin Mohd Noor" },
  { name: "Poliklinik Dr. Azhar Bandar Tasek Mutiara", city: "Simpang Ampat", state: "Pulau Pinang", zone: "Northern", doctor: "Dr. Yusri Bin Zakaria" },
  { name: "Poliklinik Dr. Azhar Taman Sena Jaya", city: "Kepala Batas", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Tasek Gelugor", city: "Tasek Gelugor", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Nibong Tebal", city: "Nibong Tebal", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Bertam", city: "Kepala Batas", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Permatang Pauh", city: "Permatang Pauh", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Bagan Ajam", city: "Butterworth", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Balik Pulau", city: "Balik Pulau", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Sungai Dua", city: "Butterworth", state: "Pulau Pinang", zone: "Northern" },
  { name: "Poliklinik Dr. Azhar Ampang Ipoh", city: "Ipoh", state: "Perak", zone: "Northern", doctor: "Dr. Muhammad Faiz Bin Hassan Basri" },
  { name: "Poliklinik Dr. Azhar Tapah", city: "Tapah", state: "Perak", zone: "Northern", doctor: "Dr. Mohd Adeeb Aiman Bin Rosli" },
  { name: "Poliklinik Dr. Azhar Sungai Siput", city: "Sungai Siput", state: "Perak", zone: "Northern", doctor: "Dr. Mohamad Zahidan Bin Md Nor" },
  { name: "Poliklinik Dr. Azhar Kampar", city: "Kampar", state: "Perak", zone: "Northern", doctor: "Dr. Nur Shahzlina Binti Jamaluddin" },
  { name: "Poliklinik Dr. Azhar Changkat Jering", city: "Taiping", state: "Perak", zone: "Northern", doctor: "Dr. Syed Ameer Raif Bin Syed Hussin" },
  { name: "Poliklinik Dr. Azhar Sungkai", city: "Sungkai", state: "Perak", zone: "Northern", doctor: "Dr. Anis Farah Syafiqah Binti Ab Razak" },
  { name: "Poliklinik Dr. Azhar Batu Gajah", city: "Batu Gajah", state: "Perak", zone: "Northern", doctor: "Dr. Aina Bt Zahari" },
  { name: "Poliklinik Dr. Azhar Slim River", city: "Slim River", state: "Perak", zone: "Northern", doctor: "Dr. Abdul Rahim Bin Abdul Razak" },
  { name: "Poliklinik Dr. Azhar Parit Buntar", city: "Parit Buntar", state: "Perak", zone: "Northern", doctor: "Dr. Meor Aris Bin Hj. Mohamed Khan" },
  { name: "Poliklinik Dr. Azhar Manjung 1", city: "Seri Manjung", state: "Perak", zone: "Northern", doctor: "Dr. Khairunnisa Binti Mohd Aman" },
  { name: "Poliklinik Dr. Azhar Manjung 2", city: "Seri Manjung", state: "Perak", zone: "Northern", doctor: "Dr. Farah Shahida Binti Badrul Hisham" },
  { name: "Poliklinik Dr. Azhar Manjung 3", city: "Seri Manjung", state: "Perak", zone: "Northern", doctor: "Dr. Ellizza Binti Kamarudin" },
  { name: "Poliklinik Dr. Azhar Bidor", city: "Bidor", state: "Perak", zone: "Northern", doctor: "Dr. Fakrul Hakimi Bin Osman" },
  { name: "Poliklinik Dr. Azhar Meru Ipoh", city: "Ipoh", state: "Perak", zone: "Northern", doctor: "Dr. Muhamad Asrul Hadi Bin Abdul Rahman" },
  { name: "Poliklinik Dr. Azhar Seri Rampai", city: "Setapak", state: "WP Kuala Lumpur", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Pantai Dalam", city: "Pantai Dalam", state: "WP Kuala Lumpur", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Kuala Selangor", city: "Kuala Selangor", state: "Selangor", zone: "Central", doctor: "Dr. Mohamad Shahrizal Bin Mohamad Rozali" },
  { name: "Poliklinik Dr. Azhar Sungai Besar", city: "Sungai Besar", state: "Selangor", zone: "Central", doctor: "Dr. Sofia Zaihan Bt Ismadi" },
  { name: "Poliklinik Dr. Azhar Subang", city: "Shah Alam", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Cyberjaya", city: "Cyberjaya", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Puchong", city: "Puchong", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Kota Damansara", city: "Petaling Jaya", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Puncak Alam", city: "Puncak Alam", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Saujana Utama", city: "Sungai Buloh", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Meru Klang", city: "Klang", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Gombak", city: "Gombak", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar TTDI Grove Kajang", city: "Kajang", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Bandar Mahkota Cheras", city: "Cheras", state: "Selangor", zone: "Central" },
  { name: "Poliklinik Dr. Azhar Sendayan", city: "Seremban", state: "Negeri Sembilan", zone: "Southern", doctor: "Dr. Siti Rafidah Binti Khalid" },
  { name: "Poliklinik Dr. Azhar Seremban 2", city: "Seremban", state: "Negeri Sembilan", zone: "Southern", doctor: "Dr. Kamal Syakier Bin Mohamed" },
  { name: "Poliklinik Dr. Azhar Mantin", city: "Mantin", state: "Negeri Sembilan", zone: "Southern", doctor: "Dr. Ahmad Afiq Bin Kamaruddin" },
  { name: "Poliklinik Dr. Azhar Semabok", city: "Semabok", state: "Melaka", zone: "Southern", doctor: "Dr. Muhammad Akbar Bin Abdullah" },
  { name: "Poliklinik Dr. Azhar Pasir Tumboh", city: "Kota Bharu", state: "Kelantan", zone: "East Coast", doctor: "Dr. Fathi Bin Abdullah" },
  { name: "Poliklinik Dr. Azhar Gong Badak", city: "Kuala Terengganu", state: "Terengganu", zone: "East Coast", doctor: "Dr. Nor Iziani Sazlia Binti Mohamed" },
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
  const nearExpiry = index % 11 === 0;

  return [
    {
      name: "Paracetamol 500mg",
      quantity: isCritical ? 8 : isLow ? 22 : 120 + (index % 80),
      unit: "boxes",
      status: isCritical ? "Critical" : isLow ? "Low" : "Sufficient",
      batchNo: `PCM-${2400 + index}`,
      expiryDate: nearExpiry ? "2027-01-15" : "2028-05-30",
    },
    {
      name: "Amoxicillin 500mg",
      quantity: isCritical ? 12 : isLow ? 18 : 85 + (index % 45),
      unit: "boxes",
      status: isCritical ? "Low" : isLow ? "Low" : "Sufficient",
      batchNo: `AMX-${1900 + index}`,
      expiryDate: index % 17 === 0 ? "2027-01-28" : "2027-11-20",
    },
    {
      name: "Cough Syrup",
      quantity: isLow ? 14 : 60 + (index % 40),
      unit: "bottles",
      status: isLow ? "Low" : "Sufficient",
      batchNo: `CGH-${3100 + index}`,
      expiryDate: "2027-09-15",
    },
    {
      name: "Chronic / Insulin Pack",
      quantity: isCritical ? 5 : 40 + (index % 30),
      unit: "packs",
      status: isCritical ? "Critical" : "Sufficient",
      batchNo: `INS-${5200 + index}`,
      expiryDate: nearExpiry ? "2027-01-20" : "2027-12-10",
    },
  ];
}

export function generateInitialBranches(): ClinicBranch[] {
  const branches: ClinicBranch[] = [];

  for (let i = 1; i <= REAL_PDAR_BRANCHES.length; i++) {
    const realBranch = REAL_PDAR_BRANCHES[i - 1];
    const city = realBranch.city;
    const branchState = realBranch.state;
    const branchZone = realBranch.zone;
    const branchName = realBranch.name;
    const code = `AZH-${String(i).padStart(3, "0")}`;

    const isActive = true;
    const hasSubmittedToday = i % 15 !== 0;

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
    if (realBranch?.doctor && isActive) {
      doctorsOnDuty.push(realBranch.doctor);
    }
    for (let d = doctorsOnDuty.length; d < doctorCount; d++) {
      const candidate = SAMPLE_DOCTORS[(i + d * 3) % SAMPLE_DOCTORS.length];
      if (!doctorsOnDuty.includes(candidate)) {
        doctorsOnDuty.push(candidate);
      }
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
      name: branchName,
      state: branchState,
      zone: branchZone,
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
