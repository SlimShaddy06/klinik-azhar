-- ============================================================================
-- Sistem Klinik Azhar (500 Rangkaian) — Skema Supabase (PostgreSQL)
-- Menyokong Login HQ & Cawangan, Kemaskini Kutipan, Stok Ubat, Doktor & Log
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Jadual Cawangan (500 Rangkaian Klinik Azhar)
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- Contoh: AZH-001 hingga AZH-500
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  zone TEXT NOT NULL CHECK (zone IN ('Tengah', 'Utara', 'Selatan', 'Pantai Timur', 'Borneo')),
  city TEXT NOT NULL,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Profil Pengguna (HQ Admin atau Staf Cawangan)
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('hq_admin', 'branch_staff')),
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Laporan Harian Cawangan (Kutipan, Pesakit, Doktor Bertugas, Stok Ubat)
CREATE TABLE IF NOT EXISTS public.branch_daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  patients_today INT NOT NULL DEFAULT 0,
  cash_collection_rm NUMERIC(12, 2) NOT NULL DEFAULT 0,
  online_collection_rm NUMERIC(12, 2) NOT NULL DEFAULT 0,
  doctors_on_duty TEXT[] NOT NULL DEFAULT '{}', -- Senarai nama doktor bertugas
  medicine_stock_status TEXT NOT NULL DEFAULT 'Mencukupi'
    CHECK (medicine_stock_status IN ('Mencukupi', 'Rendah', 'Kritikal')),
  medicine_stock_items JSONB NOT NULL DEFAULT '[]'::JSONB,
  notes TEXT,
  updated_by_name TEXT NOT NULL, -- Siapa yang kemaskini
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (branch_id, report_date)
);

-- 4. Log Audit Kemaskini (Rekod Siapa Update & Bila)
CREATE TABLE IF NOT EXISTS public.branch_update_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  updated_by_name TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_date_branch ON public.branch_daily_reports (report_date, branch_id);
CREATE INDEX IF NOT EXISTS idx_logs_created_at ON public.branch_update_logs (created_at DESC);

-- Aktifkan Row Level Security (RLS)
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_update_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Demo read branches" ON public.branches;
CREATE POLICY "Demo read branches" ON public.branches FOR SELECT USING (true);

DROP POLICY IF EXISTS "Demo all reports" ON public.branch_daily_reports;
CREATE POLICY "Demo all reports" ON public.branch_daily_reports FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Demo all logs" ON public.branch_update_logs;
CREATE POLICY "Demo all logs" ON public.branch_update_logs FOR ALL USING (true) WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.branch_daily_reports;
ALTER PUBLICATION supabase_realtime ADD TABLE public.branch_update_logs;
