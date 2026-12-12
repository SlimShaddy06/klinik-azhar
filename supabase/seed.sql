-- ============================================================================
-- Sistem Klinik Azhar — Skrip Seed Data (500 Cawangan + Lawatan Hari Ini)
-- Jalankan selepas schema.sql di dalam Supabase SQL Editor.
-- ============================================================================

WITH states AS (
  SELECT * FROM (VALUES
    (1, 'Selangor', 'Tengah', ARRAY['Shah Alam', 'Petaling Jaya', 'Subang Jaya', 'Klang', 'Kajang', 'Bangi', 'Rawang', 'Puchong']),
    (2, 'WP Kuala Lumpur', 'Tengah', ARRAY['Cheras', 'Setapak', 'Bangsar', 'Kepong', 'Wangsa Maju', 'Bukit Bintang']),
    (3, 'Johor', 'Selatan', ARRAY['Johor Bahru', 'Batu Pahat', 'Muar', 'Kluang', 'Pasir Gudang', 'Skudai']),
    (4, 'Pulau Pinang', 'Utara', ARRAY['Georgetown', 'Butterworth', 'Bayan Lepas', 'Bukit Mertajam', 'Nibong Tebal']),
    (5, 'Perak', 'Utara', ARRAY['Ipoh', 'Taiping', 'Teluk Intan', 'Sitiawan', 'Kampar']),
    (6, 'Kedah', 'Utara', ARRAY['Alor Setar', 'Sungai Petani', 'Kulim', 'Langkawi', 'Jitra']),
    (7, 'Pahang', 'Pantai Timur', ARRAY['Kuantan', 'Temerloh', 'Bentong', 'Raub', 'Pekan']),
    (8, 'Kelantan', 'Pantai Timur', ARRAY['Kota Bharu', 'Pasir Mas', 'Tanah Merah', 'Machang']),
    (9, 'Terengganu', 'Pantai Timur', ARRAY['Kuala Terengganu', 'Kemaman', 'Dungun', 'Besut']),
    (10, 'Negeri Sembilan', 'Selatan', ARRAY['Seremban', 'Nilai', 'Port Dickson', 'Senawang']),
    (11, 'Melaka', 'Selatan', ARRAY['Bandaraya Melaka', 'Ayer Keroh', 'Alor Gajah', 'Jasin']),
    (12, 'Sabah', 'Borneo', ARRAY['Kota Kinabalu', 'Sandakan', 'Tawau', 'Lahad Datu']),
    (13, 'Sarawak', 'Borneo', ARRAY['Kuching', 'Miri', 'Sibu', 'Bintulu']),
    (14, 'Perlis', 'Utara', ARRAY['Kangar', 'Arau']),
    (15, 'WP Putrajaya', 'Tengah', ARRAY['Presint 8', 'Presint 15'])
  ) AS t(idx, state_name, zone_name, cities)
),
generated_branches AS (
  SELECT
    gs AS n,
    'AZH-' || LPAD(gs::TEXT, 3, '0') AS code,
    s.state_name,
    s.zone_name,
    s.cities[1 + (gs % array_length(s.cities, 1))] AS city,
    CASE
      WHEN gs % 45 = 0 THEN 1
      WHEN gs % 5 = 0 THEN 3
      ELSE 2
    END AS doctors_on_duty,
    (35 + (gs % 30)) AS daily_target_patients,
    (gs % 60 <> 0) AS is_active
  FROM generate_series(1, 500) AS gs
  JOIN states s ON s.idx = 1 + ((gs - 1) % 15)
)
INSERT INTO public.branches (code, name, state, zone, city, phone, doctors_on_duty, daily_target_patients, is_active)
SELECT
  code,
  'Klinik Azhar ' || city || ' #' || n,
  state_name,
  zone_name,
  city,
  '03-' || LPAD((4000000 + n * 137)::TEXT, 7, '0'),
  doctors_on_duty,
  daily_target_patients,
  is_active
FROM generated_branches
ON CONFLICT (code) DO NOTHING;

-- Jana lawatan hari ini untuk setiap cawangan aktif
INSERT INTO public.visits (branch_id, patient_name, queue_number, visit_date, status, wait_minutes, fee_rm, complaint)
SELECT
  b.id,
  (ARRAY['Ahmad Faiz', 'Nurul Huda', 'Siti Aisyah', 'Muhammad Hafiz', 'Tan Wei Ming', 'Priya Devi', 'Zulkifli Omar', 'Farah Nabila'])[1 + ((b.code::TEXT || v_num::TEXT)::bytea[1] % 8)],
  b.code || '-Q' || LPAD(v_num::TEXT, 3, '0'),
  CURRENT_DATE,
  CASE
    WHEN v_num <= 2 THEN 'in_consultation'
    WHEN v_num <= 7 AND right(b.code, 2)::INT % 9 = 0 THEN 'waiting'
    WHEN v_num <= 4 THEN 'waiting'
    ELSE 'completed'
  END,
  CASE
    WHEN right(b.code, 2)::INT % 9 = 0 THEN 42 + (v_num % 20) -- Klinik perlahan
    ELSE 10 + (v_num % 18)
  END,
  CASE WHEN v_num > 4 THEN 45 + ((v_num * 15) % 85) ELSE 0 END,
  (ARRAY['Demam & Batuk', 'Pemeriksaan Kesihatan', 'Sakit Perut', 'Rawatan Susulan', 'Alahan Kulit'])[1 + (v_num % 5)]
FROM public.branches b
CROSS JOIN LATERAL generate_series(
  1,
  CASE
    WHEN NOT b.is_active THEN 0
    WHEN right(b.code, 2)::INT % 17 = 0 THEN 12 -- Trafik rendah
    ELSE 20 + (right(b.code, 2)::INT % 28)
  END
) AS v_num
WHERE NOT EXISTS (
  SELECT 1 FROM public.visits existing WHERE existing.visit_date = CURRENT_DATE LIMIT 1
);
