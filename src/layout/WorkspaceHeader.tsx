"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import CompanyNotifications from "@/components/CompanyNotifications";
import { isAppLocale, type AppLocale } from "@/lib/user-preferences";

export default function WorkspaceHeader() {
  const [locale, setLocale] = useState<AppLocale>("en");
  const [settingsHref, setSettingsHref] = useState("/settings");
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    let active = true;
    async function loadHeaderSession() {
      try {
        const response = await fetch("/api/auth/session");
        const session: unknown = await response.json();
        if (!response.ok || !session || typeof session !== "object" || !("user" in session) ||
            !session.user || typeof session.user !== "object") {
          throw new Error("Unable to load workspace header account details.");
        }
        const user = session.user;
        if (!active) return;
        if ("locale" in user && isAppLocale(user.locale)) setLocale(user.locale);
        const hasCompanyWorkspace = "role" in user && (
          user.role === "COMPANY_ADMIN" ||
          (user.role === "SUPER_ADMIN" && "activeCompanyId" in session && Boolean(session.activeCompanyId))
        );
        const isSuperAdmin = "role" in user && user.role === "SUPER_ADMIN";
        setSettingsHref(hasCompanyWorkspace || isSuperAdmin ? "/settings" : "/change-password");
      } catch (error) {
        console.error("Unable to load workspace header account details.", error);
      }
    }

    void loadHeaderSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const updateTime = () => setCurrentTime(new Date());
    updateTime();
    const intervalId = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <header className="fixed left-[264px] right-0 top-0 z-30 hidden h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:flex md:px-8 xl:px-10">
      <div className="flex items-center gap-4">
        <p className="text-sm font-semibold uppercase tracking-tight text-slate-800">DIGITAL VISITING CARDS</p>
        {currentTime && (
          <time dateTime={currentTime.toISOString()} className="border-l border-slate-200 pl-4 text-xs font-medium text-slate-600">
            <span>{currentTime.toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span>{currentTime.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}</span>
          </time>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Link
          href={settingsHref}
          aria-label="Settings"
          title="Settings"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
        >
          <Settings2 size={18} aria-hidden="true" />
        </Link>
        <CompanyNotifications locale={locale} />
        <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
          <span className="text-sm font-semibold text-slate-700">Admin</span>
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">A</span>
        </div>
      </div>
    </header>
  );
}
