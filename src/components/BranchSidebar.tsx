"use client";

import React from "react";
import Link from "next/link";
import {
  ClipboardList,
  Database,
  FileText,
  LogOut,
  Pill,
  Stethoscope,
  UserPlus,
  X,
} from "lucide-react";
import type { AppLang } from "@/lib/clinic-store";
import { UI_TEXT } from "@/lib/i18n";
import { isSupabaseConfigured } from "@/lib/supabase";

export type BranchRouteKey =
  | "register"
  | "doctor"
  | "stock"
  | "panel"
  | "report";

interface BranchSidebarProps {
  activeRoute: BranchRouteKey;
  branchCode: string;
  branchName: string;
  staffName: string;
  staffRole: string;
  lang: AppLang;
  waitingCount?: number;
  panelCount?: number;
  onLogout: () => void;
  onCloseMobile?: () => void;
}

export default function BranchSidebar({
  activeRoute,
  branchCode,
  branchName,
  staffName,
  staffRole,
  lang,
  waitingCount,
  panelCount,
  onLogout,
  onCloseMobile,
}: BranchSidebarProps) {
  const t = UI_TEXT[lang];

  const items: {
    key: BranchRouteKey;
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      key: "register",
      href: "/daftar-pesakit",
      label: lang === "ms" ? "Daftar Pesakit" : "Patient Registration",
      icon: UserPlus,
      badge: waitingCount,
    },
    {
      key: "doctor",
      href: "/doktor",
      label: lang === "ms" ? "Rawatan Doktor" : "Doctor Consultation",
      icon: Stethoscope,
    },
    {
      key: "stock",
      href: "/stok-ubat",
      label: t.medicineStock,
      icon: Pill,
    },
    {
      key: "panel",
      href: "/panel-claim",
      label: lang === "ms" ? "Tuntutan Panel" : "Panel Claims",
      icon: FileText,
      badge: panelCount,
    },
    {
      key: "report",
      href: "/?view=report",
      label: lang === "ms" ? "Laporan Harian" : "Branch Daily Report",
      icon: ClipboardList,
    },
  ];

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
                {branchCode}
              </div>
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1 text-blue-100 hover:bg-white/15 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="space-y-1 p-3">
          <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {t.branchPortal}
          </div>
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={onCloseMobile}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                  isActive
                    ? "bg-blue-50 font-semibold text-blue-800 ring-1 ring-blue-600/15"
                    : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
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
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mx-3 mt-4 rounded-xl border border-slate-300 bg-slate-50 p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {t.signedInAs}
          </div>
          <div className="mt-1.5 text-xs font-bold text-slate-900">
            {staffName}
          </div>
          <div className="text-[11px] text-slate-500">
            {branchName} ({staffRole})
          </div>
          <button
            type="button"
            onClick={onLogout}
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
            <div className="text-[10px] opacity-80">{branchCode}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
