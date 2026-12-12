# PROJECT_INDEX.md — Sistem Poliklinik Dr. Azhar (PDAR)

> **Purpose:** Token-saving architectural map for AI agents. Read this file first instead of scanning the entire codebase.

## 1. Tech Stack & Conventions
- **Framework:** Next.js `16.5.1` (App Router, Turbopack, Cache Components enabled) + React `19.3.1` + TypeScript + Tailwind CSS `v4` (`src/app/globals.css`).
- **Icons & Backend:** `lucide-react`, `@supabase/supabase-js` (optional; runs in Local Demo Mode via `localStorage` when env vars are absent).
- **Theme:** PDAR Corporate Blue (`blue-700`/`800`/`900`) + Medical Green (`emerald-600`/`700`) + Rose accent (`rose-500`), `#e9eff5` canvas background, crisp `border-slate-300` borders.
- **Languages:** Dual language (`en` | `ms`) via `src/lib/i18n.ts` and `src/components/LanguageSwitcher.tsx`.

## 2. Routes & Pages (`src/app/`)
| Route | File | Primary Role | Key Responsibilities |
| :--- | :--- | :--- | :--- |
| `/` | `src/app/page.tsx` → `src/components/ClinicDashboard.tsx` | HQ Admin & Auth | Split-screen Role Sign-In (`HQ Admin`, `Branch Staff`, `Doctor`), HQ Command Center (`overview`, `attendance`, `revenue`, `doctors`, `unreported`, `logs`, `setup`), Branch Daily Report (`/?view=report`). |
| `/daftar-pesakit` | `src/app/daftar-pesakit/page.tsx` | Branch Staff (Default) | IC lookup, Patient Registration + searchable Corporate Panel picker, Doctor Queue dispatch, Counter Check-out & Payment (`handleCompleteDispenseAndPayment` auto-deducts branch medicine stock & logs `StockMovementRecord`). |
| `/doktor` | `src/app/doktor/page.tsx` | Doctor | Waiting Patients card list (click patient to open full-width form), auto-summary of staff-registered Walk-in/Panel info, searchable Medicine picker, Edit Mode (`editingConsultId`), click-to-view modals (`Patient History`, `Check Medicine Stock` with search, `Today's Treatments` with Edit). |
| `/stok-ubat` | `src/app/stok-ubat/page.tsx` | Branch Staff & HQ | Branch stock balance update (`+/-` quick buttons), **Record Medicine Taken** form, Add New Medicine, HQ 4-KPI Stock Overview + branch table, **Stock Update Date & Dispense/Taken Log**. |
| `/panel-claim` | `src/app/panel-claim/page.tsx` | Branch Staff | Corporate panel registration, monthly itemized visits, and email claim generator. |
| `/branches` | `src/app/branches/page.tsx` | HQ Admin | PDAR Branch Directory (70 real branches `AZH-001`–`AZH-070`), Add/Edit branch drawer, **Live Data** inspector (`BranchLiveModal`). |

## 3. Shared Components (`src/components/`)
- `BranchSidebar.tsx`: Unified sidebar for Branch Staff & Doctor (`register`, `doctor`, `stock`, `panel`, `report`).
- `BranchLiveModal.tsx`: HQ modal to inspect any branch live (date picker, waiting/ready-dispense/settled counts, revenue, doctors on duty, medicine stock + movement logs, activity logs).
- `LanguageSwitcher.tsx`: `EN | BM` toggle.

## 4. Data, Store & Types (`src/lib/` & `supabase/`)
- `src/lib/types.ts`: `ClinicBranch`, `MedicineStockItem`, `PatientQueueItem`, `ConsultationRecord`, `PanelCompany`, `PanelVisitRecord`, `RegisteredPatient`, `UpdateLogEntry`, `HqSummary`.
- `src/lib/mock-data.ts`: `REAL_PDAR_BRANCHES` (70 real PDAR branches `AZH-001`–`AZH-070` & 30 real PDAR doctors from `poliklinikdrazhar.com`), `generateInitialBranches()`, `generateInitialLogs()`, `computeHqSummary()`.
- `src/lib/clinic-store.ts`: `localStorage` persistence & `StockMovementRecord`:
  - `BRANCHES_KEY = "klinik_azhar_branches_v4"`
  - `SESSION_KEY = "klinik_azhar_session_v2"`
  - `LOGS_KEY = "klinik_azhar_logs_v2"`
  - `LANG_KEY = "klinik_azhar_lang_v1"`
  - `PANELS_KEY = "klinik_azhar_panels_v1"`
  - `PANEL_VISITS_KEY = "klinik_azhar_panel_visits_v1"`
  - `CONSULTATIONS_KEY = "klinik_azhar_consultations_v1"`
  - `PATIENT_QUEUE_KEY = "klinik_azhar_patient_queue_v2"`
  - `PATIENTS_KEY = "klinik_azhar_patients_v1"`
  - `STOCK_MOVEMENTS_KEY = "klinik_azhar_stock_movements_v1"`
- `src/lib/clinic-service.ts` & `src/lib/supabase.ts`: Supabase client & fallback loader (`isSupabaseConfigured`, `getSupabaseClient()`).
- `supabase/schema.sql` & `supabase/seed.sql`: PostgreSQL tables for production Supabase setup.

## 5. End-to-End Clinical Flow (Synced via `clinic-store.ts`)
1. **Counter Staff (`/daftar-pesakit`)** registers patient (IC, Walk-in/Panel, Panel search) → creates `waiting_doctor` item in `patientQueue`.
2. **Doctor (`/doktor`)** clicks waiting patient → enters Diagnosis, Clinical Notes, Medicines (searchable), MC, Document, Fee → saves `ready_dispense` + `ConsultationRecord` + `PanelVisitRecord` (if Panel) + branch revenue/doctor update. Can edit later via `Ubah Semula` or `Today's Treatments`.
3. **Counter Staff (`/daftar-pesakit`)** clicks Check-out & Payment → marks `completed`, auto-deducts prescribed medicines from branch stock, and logs `StockMovementRecord` (`taken`) visible in `/stok-ubat`.

## 6. Demo Login Credentials
- **HQ Admin:** ID `HQ-ADMIN`, PIN `HQ2026`
- **Branch Staff / Doctor:** Branch Code `AZH-001` to `AZH-070`

## 7. Critical Implementation Rules (Next.js 16 + React Compiler)
1. **Cache Components:** Never call `new Date()` inside `useState(...)` initializers. Initialize date/time state with `""` and set inside `useEffect` (`Promise.resolve().then(...)`).
2. **ESLint Purity / Effects:** Avoid synchronous `setState` directly inside `useEffect` (`react-hooks/set-state-in-effect`) and avoid `Date.now()` in nested closures (`react-hooks/purity` — use `const now = new Date(); now.getTime()`).
3. **Verification:** Always run `npm run build; npm run lint` before pushing to `origin/main` (Vercel auto-deploys from `main`).
