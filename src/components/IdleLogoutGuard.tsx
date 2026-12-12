"use client";

import React, { useEffect } from "react";
import { ShieldCheck } from "lucide-react";
import type { AppLang } from "@/lib/clinic-store";

interface IdleLogoutGuardProps {
  timeoutMinutes: number;
  lang: AppLang;
  onIdleLogout: () => void;
}

export default function IdleLogoutGuard({
  timeoutMinutes,
  lang,
  onIdleLogout,
}: IdleLogoutGuardProps) {
  useEffect(() => {
    const ms = timeoutMinutes * 60 * 1000;
    let timer = setTimeout(() => {
      onIdleLogout();
    }, ms);

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        onIdleLogout();
      }, ms);
    };

    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [onIdleLogout, timeoutMinutes]);

  return (
    <span
      title={
        lang === "ms"
          ? `Keselamatan PDPA: Log keluar automatik selepas ${timeoutMinutes} minit tidak aktif`
          : `PDPA Security: Auto sign-out after ${timeoutMinutes}m inactivity`
      }
      className="hidden items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 sm:inline-flex"
    >
      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
      <span>
        {lang === "ms" ? `Auto-Keluar ${timeoutMinutes}m` : `Idle ${timeoutMinutes}m`}
      </span>
    </span>
  );
}
