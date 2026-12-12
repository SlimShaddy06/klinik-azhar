"use client";

import React from "react";
import { Languages } from "lucide-react";
import type { AppLang } from "@/lib/clinic-store";

interface LanguageSwitcherProps {
  lang: AppLang;
  onChange: (lang: AppLang) => void;
}

export default function LanguageSwitcher({
  lang,
  onChange,
}: LanguageSwitcherProps) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language switcher"
    >
      <span className="px-1.5 text-slate-500">
        <Languages className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        onClick={() => onChange("en")}
        className={`rounded-md px-2 py-1 transition ${
          lang === "en"
            ? "bg-white text-teal-700 shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => onChange("ms")}
        className={`rounded-md px-2 py-1 transition ${
          lang === "ms"
            ? "bg-white text-teal-700 shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        BM
      </button>
    </div>
  );
}
