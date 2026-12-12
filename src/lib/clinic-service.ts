import { generateInitialBranches } from "./mock-data";
import { getSupabaseClient } from "./supabase";
import type { ClinicBranch } from "./types";

export async function loadBranches(): Promise<{
  branches: ClinicBranch[];
  source: "supabase" | "demo";
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { branches: generateInitialBranches(), source: "demo" };
  }

  try {
    const { data, error } = await supabase
      .from("branches")
      .select("*")
      .order("code", { ascending: true });

    if (error || !data || data.length === 0) {
      return {
        branches: generateInitialBranches(),
        source: "demo",
        error: error?.message,
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    const { data: reports } = await supabase
      .from("branch_daily_reports")
      .select("*")
      .eq("report_date", today);

    const reportMap = new Map(
      (reports ?? []).map((r) => [r.branch_id, r])
    );

    const fallback = generateInitialBranches();
    const branches: ClinicBranch[] = data.map((row, idx) => {
      const report = reportMap.get(row.id);
      const base = fallback[idx % fallback.length];
      const cash = Number(report?.cash_collection_rm ?? 0);
      const online = Number(report?.online_collection_rm ?? 0);

      return {
        ...base,
        id: row.id,
        code: row.code,
        name: row.name,
        state: row.state,
        zone: base.zone,
        city: row.city,
        phone: row.phone ?? base.phone,
        isActive: row.is_active,
        patientsToday: report?.patients_today ?? 0,
        cashCollectionRm: cash,
        onlineCollectionRm: online,
        revenueTodayRm: cash + online,
        doctorsOnDuty: report?.doctors_on_duty ?? [],
        medicineStockStatus: base.medicineStockStatus,
        medicineItems: report?.medicine_stock_items?.length
          ? report.medicine_stock_items
          : base.medicineItems,
        notes: report?.notes ?? "",
        updatedBy: report?.updated_by_name ?? "-",
        updatedByRole: report ? "Branch Staff" : "-",
        lastUpdatedTime: report?.updated_at
          ? new Date(report.updated_at).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Not updated yet",
        hasSubmittedToday: Boolean(report),
      };
    });

    return { branches, source: "supabase" };
  } catch (err) {
    return {
      branches: generateInitialBranches(),
      source: "demo",
      error: err instanceof Error ? err.message : "Supabase connection error",
    };
  }
}
