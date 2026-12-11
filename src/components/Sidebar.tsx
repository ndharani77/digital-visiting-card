"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import { DEFAULT_COMPANY_LOGO } from "@/lib/card-defaults";
import {
  Building2,
  CreditCard,
  Download,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings2,
  ArrowLeftRight,
  X,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "@/lib/types";
import { DEFAULT_COMPANY_THEME, isCompanyTheme } from "@/lib/company-theme";
import {
  DEFAULT_USER_PREFERENCES,
  isAppLocale,
  isDisplayDensity,
  type AppLocale,
} from "@/lib/user-preferences";
import { translate, type MessageKey } from "@/lib/messages";
import { WorkspaceLayoutContext } from "@/layout/WorkspaceLayoutContext";
import CreateCardDrawerButton from "@/components/CreateCardDrawerButton";

type SessionUser = { role: UserRole; email: string; companyId: string | null; branchId: string | null };
type CompanyOption = { id: string; name: string; branchEnabled?: boolean };
type CompanyBrand = { name: string; logoData: string };
type NavigationItem = { href: string; label: string; messageKey: MessageKey | null; icon: LucideIcon };

function isCompanyBrand(value: unknown): value is CompanyBrand {
  return Boolean(
    value &&
    typeof value === "object" &&
    "name" in value && typeof value.name === "string" &&
    "logoData" in value && typeof value.logoData === "string"
  );
}

const navigation: NavigationItem[] = [
  { href: "/", label: "Dashboard", messageKey: "nav.dashboard", icon: LayoutDashboard },
  { href: "/all-cards", label: "Cards", messageKey: null, icon: CreditCard },
  { href: "/companies", label: "Companies", messageKey: null, icon: Building2 },
  { href: "/analytics", label: "Analytics", messageKey: null, icon: LayoutDashboard },
  { href: "/settings", label: "Settings", messageKey: "nav.settings", icon: Settings2 },
];

const companyNavigation: NavigationItem[] = [
  { href: "/", label: "Dashboard", messageKey: "nav.dashboard", icon: LayoutDashboard },
  { href: "/my-cards", label: "Visiting Cards", messageKey: "nav.cards", icon: CreditCard },
  { href: "/bulk-management", label: "Import / Export", messageKey: null, icon: ArrowLeftRight },
  { href: "/company", label: "Company Profile", messageKey: "nav.companyProfile", icon: Building2 },
  { href: "/settings", label: "Settings", messageKey: "nav.settings", icon: Settings2 },
];

const employeeNavigation: NavigationItem[] = [
  { href: "/", label: "Dashboard", messageKey: "nav.dashboard", icon: LayoutDashboard },
  { href: "/my-cards", label: "My Cards", messageKey: "nav.cards", icon: CreditCard },
  { href: "/bulk-management?tab=export", label: "QR Codes", messageKey: "nav.qrCodes", icon: Download },
];

export default function Sidebar({ persistent = false }: { persistent?: boolean }) {
  const insideWorkspaceLayout = useContext(WorkspaceLayoutContext);
  if (insideWorkspaceLayout && !persistent) return null;
  return <SidebarContents persistent={persistent} />;
}

function SidebarContents({ persistent = false }: { persistent?: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [locale, setLocale] = useState<AppLocale>(DEFAULT_USER_PREFERENCES.locale);
  const [companyBrand, setCompanyBrand] = useState<CompanyBrand | null>(null);
  const [companyBrandLoaded, setCompanyBrandLoaded] = useState(false);
  const [superAdminSidebarLogo, setSuperAdminSidebarLogo] = useState("/brihaspathi-sidebar-logo.svg");
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [accountError, setAccountError] = useState("");

  useEffect(() => {
    let cancelled = false;
    function handleBrandingUpdate(event: Event) {
      if (event instanceof CustomEvent && isCompanyBrand(event.detail)) {
        setCompanyBrand(event.detail);
        setCompanyBrandLoaded(true);
      }
    }
    function handleSuperAdminLogoUpdate(event: Event) {
      if (event instanceof CustomEvent && typeof event.detail === "string") {
        setSuperAdminSidebarLogo(event.detail);
      }
    }
    window.addEventListener("company-branding-updated", handleBrandingUpdate);
    window.addEventListener("superadmin-sidebar-logo-updated", handleSuperAdminLogoUpdate);
    async function loadWorkspace() {
      try {
        const sessionResponse = await fetch("/api/auth/session");
        const session = await sessionResponse.json();
        if (!sessionResponse.ok) throw new Error(session.message || "Unable to load the current account.");
        if (cancelled) return;
        setUser(session.user as SessionUser);
        if (session.user.role === "SUPER_ADMIN") {
          const sidebarLogoResponse = await fetch("/api/platform/sidebar-logo");
          const sidebarLogo = await sidebarLogoResponse.json();
          if (!sidebarLogoResponse.ok) throw new Error(sidebarLogo.message || "Unable to load the superadmin sidebar logo.");
          if (!sidebarLogo || typeof sidebarLogo.sidebarLogoData !== "string") {
            throw new Error("Superadmin sidebar logo settings are invalid.");
          }
          if (!cancelled) setSuperAdminSidebarLogo(sidebarLogo.sidebarLogoData);
        }
        const preferencesResponse = await fetch("/api/auth/preferences");
        const preferences = await preferencesResponse.json();
        if (!preferencesResponse.ok) throw new Error(preferences.message || "Unable to load personal preferences.");
        if (isAppLocale(preferences.locale)) {
          setLocale(preferences.locale);
          document.documentElement.lang = preferences.locale;
        }
        if (isDisplayDensity(preferences.displayDensity)) {
          document.documentElement.dataset.displayDensity = preferences.displayDensity;
        }
        const hasCompanyWorkspace = session.user.role === "COMPANY_ADMIN";
        if (!hasCompanyWorkspace) {
          document.documentElement.dataset.companyTheme = DEFAULT_COMPANY_THEME;
          if (session.user.role === "EMPLOYEE") return;
        }

        const companiesResponse = await fetch("/api/companies");
        const companyList = await companiesResponse.json();
        if (!companiesResponse.ok) throw new Error(companyList.message || "Unable to load companies.");
        if (!cancelled) setCompanies(companyList as CompanyOption[]);
        if (hasCompanyWorkspace) {
          const settingsResponse = await fetch("/api/company");
          const settings = await settingsResponse.json();
          if (!settingsResponse.ok) throw new Error(settings.message || "Unable to load company theme.");
          if (typeof settings.companyName !== "string" ||
              typeof settings.logoData !== "string" ||
              !isCompanyTheme(settings.theme)) {
            throw new Error("Company branding settings are invalid.");
          }
          if (!cancelled) {
            setCompanyBrand({ name: settings.companyName, logoData: settings.logoData });
            document.documentElement.dataset.companyTheme = settings.theme;
          }
        }
      } catch (error) {
        if (!cancelled) setAccountError(error instanceof Error ? error.message : "Unable to load the current account.");
      } finally {
        if (!cancelled) setCompanyBrandLoaded(true);
      }
    }
    void loadWorkspace();
    return () => {
      cancelled = true;
      window.removeEventListener("company-branding-updated", handleBrandingUpdate);
      window.removeEventListener("superadmin-sidebar-logo-updated", handleSuperAdminLogoUpdate);
      document.documentElement.dataset.companyTheme = DEFAULT_COMPANY_THEME;
      document.documentElement.dataset.displayDensity = DEFAULT_USER_PREFERENCES.displayDensity;
      document.documentElement.lang = DEFAULT_USER_PREFERENCES.locale;
    };
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  function isActive(href: string) {
    const path = href.split("?")[0];
    return path === "/" ? pathname === "/" : pathname === path;
  }

  function isHighlighted(href: string) {
    return isActive(href) && href !== "/create-card";
  }

  function navClass(href: string) {
    return `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors ${
      isHighlighted(href)
        ? "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
    }`;
  }

  const isPlatformWideAdmin = user?.role === "SUPER_ADMIN";
  const isCompanyWorkspace = user?.role === "COMPANY_ADMIN";
  const visibleNavigation = !user
    ? employeeNavigation.slice(0, 2)
    : isPlatformWideAdmin
      ? navigation
      : isCompanyWorkspace
        ? (() => {
          const baseNavigation = user.role === "SUPER_ADMIN"
            ? companyNavigation.filter(({ href }) => href !== "/my-cards")
            : companyNavigation;
          const activeCompany = companies.find((company) => company.id === user.companyId);
          if (!activeCompany?.branchEnabled || user.branchId) return baseNavigation;
          const withBranches = [...baseNavigation];
          const insertAt = Math.max(1, withBranches.findIndex(({ href }) => href === "/company"));
          withBranches.splice(insertAt >= 0 ? insertAt : withBranches.length, 0, {
            href: "/branches",
            label: "Branches",
            messageKey: null,
            icon: GitBranch,
          });
          return withBranches;
        })()
        : employeeNavigation;
  const translateNavigation = (label: string, key: MessageKey | null) =>
    key ? translate(locale, key) : label;
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const useSuppliedDefaultLogo = !companyBrand?.logoData ||
    companyBrand.logoData === DEFAULT_COMPANY_LOGO ||
    companyBrand.logoData === "/brihaspathi-brand.png" ||
    companyBrand.logoData === "/brihaspathi-brand-cropped.jpg";
  const companyLogo = isSuperAdmin ? (
    <Image
      src={superAdminSidebarLogo}
      alt="Brihaspathi Technologies logo"
      width={220}
      height={64}
      unoptimized
      priority
      className="h-full w-full object-contain object-left"
    />
  ) : !companyBrandLoaded ? null : companyBrand?.logoData && !useSuppliedDefaultLogo ? (
    <Image
      src={companyBrand.logoData}
      alt={`${companyBrand.name} logo`}
      width={220}
      height={56}
      unoptimized
      className="h-full w-full object-contain object-left"
    />
  ) : (
    <Image
      src="/brihaspathi-sidebar-logo.svg"
      alt="Brihaspathi Technologies logo"
      width={180}
      height={48}
      unoptimized
      className="h-full w-full object-contain object-left"
    />
  );
  async function signOut() {
    setSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Unable to sign out.");
      window.location.assign("/login");
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Unable to sign out.");
      setSigningOut(false);
    }
  }

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur md:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-[180px] shrink-0 items-center justify-start overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-1">
            {companyLogo}
          </span>
        </Link>
        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileOpen((open) => !open)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {mobileOpen && (
        <nav id="mobile-navigation" aria-label="Main navigation" className="fixed inset-x-0 top-[68px] z-40 max-h-[calc(100vh-68px)] overflow-y-auto border-b border-slate-200 bg-white p-3 shadow-xl md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {visibleNavigation.map(({ href, label, messageKey, icon: Icon }) => (
              href === "/create-card" ? (
                <CreateCardDrawerButton
                  key={href}
                  className="flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Icon size={18} />{translateNavigation(label, messageKey ?? null)}
                </CreateCardDrawerButton>
              ) : (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                    isHighlighted(href) ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={18} />{translateNavigation(label, messageKey ?? null)}
                </Link>
              )
            ))}
            <button type="button" onClick={() => void signOut()} disabled={signingOut} className="col-span-2 flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60">
              <LogOut size={18} />{signingOut ? "Signing out..." : "Sign out"}
            </button>
            {accountError && <p role="alert" className="col-span-2 px-3 py-1 text-xs text-red-600">{accountError}</p>}
          </div>
        </nav>
      )}

      <aside className={`${persistent ? "fixed inset-y-0 left-0 z-50" : "sticky top-0"} hidden h-screen w-[264px] shrink-0 flex-col overflow-y-auto bg-white px-4 py-6 text-slate-800 shadow-sm md:flex`}>
        <Link href="/" className="mb-6 flex min-w-0 items-center rounded-xl border border-slate-200 bg-white p-2">
          <span className="flex h-14 w-full items-center justify-start overflow-hidden rounded-lg">
            {companyLogo}
          </span>
        </Link>
        {accountError && <p role="alert" className="mb-3 px-2 text-xs text-red-600">{accountError}</p>}

        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
          {isPlatformWideAdmin ? "Platform" : "Workspace"}
        </p>
        <nav aria-label={isPlatformWideAdmin ? "Platform navigation" : "Workspace navigation"} className="space-y-1">
          {visibleNavigation.map(({ href, label, messageKey, icon: Icon }) => (
            href === "/create-card" ? (
              <CreateCardDrawerButton key={href} className={navClass(href)}>
                <Icon size={18} strokeWidth={1.8} />{translateNavigation(label, messageKey ?? null)}
              </CreateCardDrawerButton>
            ) : (
              <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={navClass(href)}>
                <Icon size={18} strokeWidth={1.8} />{translateNavigation(label, messageKey ?? null)}
              </Link>
            )
          ))}
        </nav>

        <div className="mt-auto flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2">
          <span className="text-sm font-medium text-slate-600">Admin</span>
          <button
            type="button"
            aria-label={signingOut ? "Signing out" : "Sign out"}
            title={signingOut ? "Signing out" : "Sign out"}
            onClick={() => void signOut()}
            disabled={signingOut}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
    </>
  );
}
