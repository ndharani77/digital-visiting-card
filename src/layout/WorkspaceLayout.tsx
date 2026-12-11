"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import WorkspaceHeader from "@/layout/WorkspaceHeader";
import { WorkspaceLayoutContext } from "@/layout/WorkspaceLayoutContext";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const publicCardRoute = /^\/card\/[^/]+\/?$/.test(pathname);
  const publicCardFormRoute = /^\/f\/[^/]+\/?$/.test(pathname);
  const [authenticatedCardPath, setAuthenticatedCardPath] = useState<string | null>(null);
  const [cardRouteMode, setCardRouteMode] = useState<{ pathname: string; publicOnly: boolean } | null>(null);
  const [cardFormMode, setCardFormMode] = useState<{ pathname: string; canvas: boolean } | null>(null);
  const [cardPreviewCanvas, setCardPreviewCanvas] = useState<{ pathname: string; returnPath: string } | null>(null);

  useEffect(() => {
    setCardRouteMode({
      pathname,
      publicOnly: publicCardRoute &&
        ["preview", "qr"].includes(new URLSearchParams(window.location.search).get("source") ?? ""),
    });
  }, [pathname, publicCardRoute]);

  useEffect(() => {
    function syncCardPreviewCanvas() {
      const state = window.history.state;
      const returnPath = state && typeof state === "object" &&
        "cardPreviewDrawer" in state && typeof state.cardPreviewDrawer === "string" &&
        "cardPreviewReturnPath" in state && typeof state.cardPreviewReturnPath === "string"
        ? state.cardPreviewReturnPath
        : null;
      setCardPreviewCanvas(returnPath && publicCardRoute ? { pathname, returnPath } : null);
    }

    syncCardPreviewCanvas();
    window.addEventListener("popstate", syncCardPreviewCanvas);
    window.addEventListener("card-preview-canvas-change", syncCardPreviewCanvas);
    return () => {
      window.removeEventListener("popstate", syncCardPreviewCanvas);
      window.removeEventListener("card-preview-canvas-change", syncCardPreviewCanvas);
    };
  }, [pathname, publicCardRoute]);

  useEffect(() => {
    setCardFormMode({
      pathname,
      canvas: pathname === "/create-card" &&
        new URLSearchParams(window.location.search).get("canvas") === "1",
    });
  }, [pathname]);

  const cardRouteModeResolved = !publicCardRoute || cardRouteMode?.pathname === pathname;
  const publicOnlyCardRoute = publicCardRoute &&
    cardRouteMode?.pathname === pathname &&
    cardRouteMode.publicOnly;
  const isCardPreviewCanvas = publicCardRoute && cardPreviewCanvas?.pathname === pathname;

  useEffect(() => {
    if (!publicCardRoute || !cardRouteModeResolved || publicOnlyCardRoute) return;
    let cancelled = false;

    async function checkCardPreviewSession() {
      try {
        const response = await fetch("/api/auth/session");
        if (response.status === 401) return;
        if (!response.ok) throw new Error("Unable to verify workspace access for this card preview.");
        if (!cancelled) setAuthenticatedCardPath(pathname);
      } catch (error) {
        if (!cancelled) console.error("Unable to verify workspace access for this card preview.", error);
      }
    }

    void checkCardPreviewSession();
    return () => {
      cancelled = true;
    };
  }, [pathname, publicCardRoute, cardRouteModeResolved, publicOnlyCardRoute]);

  const isCardFormRoute = pathname === "/create-card";
  const cardFormModeResolved = !isCardFormRoute || cardFormMode?.pathname === pathname;
  const canvasCardForm = cardFormMode?.pathname === pathname && cardFormMode.canvas;
  const showWorkspace = isCardPreviewCanvas ||
    (pathname !== "/login" && !publicCardFormRoute && cardFormModeResolved && !canvasCardForm &&
      (!publicCardRoute || (
        cardRouteModeResolved &&
        !publicOnlyCardRoute &&
        authenticatedCardPath === pathname
      )));
  const showWorkspaceHeader = !publicCardRoute || isCardPreviewCanvas;

  if (!showWorkspace) {
    return (
      <WorkspaceLayoutContext.Provider value={true}>
        {children}
      </WorkspaceLayoutContext.Provider>
    );
  }

  return (
    <WorkspaceLayoutContext.Provider value={true}>
      <div className="min-h-screen md:flex">
        <div className="hidden w-[264px] shrink-0 md:block">
          <Sidebar persistent />
        </div>
        <div className="min-w-0 flex-1">
          {showWorkspaceHeader && <WorkspaceHeader />}
          <div className={`workspace-route-content${showWorkspaceHeader ? " workspace-route-content-with-header" : ""}`}>
            {children}
          </div>
        </div>
      </div>
    </WorkspaceLayoutContext.Provider>
  );
}
