"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, LoaderCircle, Power, Save, Trash2, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import QRCodeDownloads from "@/components/QRCodeDownloads";
import VisitingCardFace from "@/components/VisitingCardFace";
import type { UserRole, VisitingCard } from "@/lib/types";
import { getCardPreviewPath, getCardQrUrl, isValidQrDestinationUrl } from "@/lib/card-slug";

export default function CardPreviewDrawer({
  card,
  role,
  onClose,
}: {
  card: VisitingCard;
  role: UserRole;
  onClose: () => void;
}) {
  const router = useRouter();
  const previewFrameRef = useRef<HTMLIFrameElement>(null);
  const previewResizeObserverRef = useRef<ResizeObserver | null>(null);
  const previewMutationObserverRef = useRef<MutationObserver | null>(null);
  const previewHistoryPathRef = useRef<string | null>(null);
  const hasPreviewHistoryEntryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const copiedMessageTimeout = useRef<number | null>(null);
  const [isActive, setIsActive] = useState(card.isActive);
  const [qrUrl, setQrUrl] = useState("");
  const [qrDestinationDraft, setQrDestinationDraft] = useState("");
  const [savingQrDestination, setSavingQrDestination] = useState(false);
  const [qrDestinationError, setQrDestinationError] = useState("");
  const [qrDestinationMessage, setQrDestinationMessage] = useState("");
  const [previewHeight, setPreviewHeight] = useState<number | null>(null);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleteConfirmationOpen, setDeleteConfirmationOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previewPath = getCardPreviewPath(card);
    if (previewHistoryPathRef.current !== previewPath) {
      previewHistoryPathRef.current = previewPath;
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (currentPath !== previewPath) {
        const currentState = window.history.state;
        const previewState = currentState && typeof currentState === "object"
          ? { ...currentState, cardPreviewDrawer: card.id, cardPreviewReturnPath: currentPath }
          : { cardPreviewDrawer: card.id, cardPreviewReturnPath: currentPath };
        window.history.pushState(previewState, "", previewPath);
        hasPreviewHistoryEntryRef.current = true;
        window.dispatchEvent(new Event("card-preview-canvas-change"));
      } else {
        const currentState = window.history.state;
        hasPreviewHistoryEntryRef.current = currentState !== null &&
          typeof currentState === "object" &&
          "cardPreviewDrawer" in currentState &&
          currentState.cardPreviewDrawer === card.id;
      }
    }

    function closeOnBrowserBack() {
      const activePreviewPath = previewHistoryPathRef.current;
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (!activePreviewPath || !hasPreviewHistoryEntryRef.current || currentPath === activePreviewPath) return;
      previewHistoryPathRef.current = null;
      hasPreviewHistoryEntryRef.current = false;
      onCloseRef.current();
    }

    window.addEventListener("popstate", closeOnBrowserBack);
    return () => window.removeEventListener("popstate", closeOnBrowserBack);
  }, [card]);

  const closeDrawer = useCallback(() => {
    const activePreviewPath = previewHistoryPathRef.current;
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (activePreviewPath && hasPreviewHistoryEntryRef.current && currentPath === activePreviewPath) {
      hasPreviewHistoryEntryRef.current = false;
      previewHistoryPathRef.current = null;
      window.history.back();
    } else {
      hasPreviewHistoryEntryRef.current = false;
      previewHistoryPathRef.current = null;
    }
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const qrUrl = getCardQrUrl(card, window.location.origin);
    setQrUrl(qrUrl);
    setQrDestinationDraft(card.qrDestinationUrl || qrUrl);
  }, [card]);

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      previewResizeObserverRef.current?.disconnect();
      previewMutationObserverRef.current?.disconnect();
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      if (copiedMessageTimeout.current !== null) window.clearTimeout(copiedMessageTimeout.current);
    };
  }, []);

  useEffect(() => {
    previewResizeObserverRef.current?.disconnect();
    previewMutationObserverRef.current?.disconnect();
    setPreviewHeight(null);
    setFrameLoaded(false);
    setIsActive(card.isActive);
  }, [card.id, card.isActive]);

  function resizePreviewFrame() {
    const frameDocument = previewFrameRef.current?.contentDocument;
    const previewPage = frameDocument?.querySelector<HTMLElement>(".public-card-page");
    if (!frameDocument?.body || !previewPage) return;
    setPreviewHeight(Math.max(420, Math.ceil(previewPage.scrollHeight) + 2));
  }

  function handlePreviewFrameLoad() {
    setFrameLoaded(true);
    const frameDocument = previewFrameRef.current?.contentDocument;
    if (!frameDocument?.body) return;

    previewResizeObserverRef.current?.disconnect();
    previewMutationObserverRef.current?.disconnect();
    const observer = new ResizeObserver(resizePreviewFrame);
    observer.observe(frameDocument.body);
    observer.observe(frameDocument.documentElement);
    const previewPage = frameDocument.querySelector<HTMLElement>(".public-card-page");
    if (previewPage) observer.observe(previewPage);
    previewResizeObserverRef.current = observer;
    const mutationObserver = new MutationObserver(resizePreviewFrame);
    mutationObserver.observe(frameDocument.body, { childList: true, subtree: true });
    previewMutationObserverRef.current = mutationObserver;
    resizePreviewFrame();
  }

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      closeDrawer();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [closeDrawer]);

  useEffect(() => {
    function handlePreviewMessage(event: MessageEvent<unknown>) {
      if (event.origin !== window.location.origin || event.source !== previewFrameRef.current?.contentWindow) return;
      if (!event.data || typeof event.data !== "object" || !("type" in event.data) ||
          !("cardId" in event.data) || event.data.cardId !== card.id) return;
      if (event.data.type === "card-preview-ready") {
        setFrameLoaded(true);
      } else if (event.data.type === "card-preview-status-changed" && "isActive" in event.data &&
          typeof event.data.isActive === "boolean") {
        setIsActive(event.data.isActive);
        router.refresh();
      } else if (event.data.type === "card-preview-card-updated" && "publicSlug" in event.data &&
          typeof event.data.publicSlug === "string") {
        const updatedPath = getCardPreviewPath({ ...card, publicSlug: event.data.publicSlug });
        window.history.replaceState(window.history.state, "", updatedPath);
        previewHistoryPathRef.current = updatedPath;
        router.refresh();
      } else if (event.data.type === "card-preview-deleted") {
        router.refresh();
        closeDrawer();
      }
    }

    window.addEventListener("message", handlePreviewMessage);
    return () => window.removeEventListener("message", handlePreviewMessage);
  }, [card.id, closeDrawer, router]);

  async function toggleActive() {
    setUpdatingStatus(true);
    setError("");
    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !isActive }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
          ? result.message
          : "Unable to update card status.";
        throw new Error(message);
      }
      if (!result || typeof result !== "object" || !("isActive" in result) || typeof result.isActive !== "boolean") {
        throw new Error("Card status response is invalid.");
      }
      setIsActive(result.isActive);
      router.refresh();
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Unable to update card status.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function deleteCard() {
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, { method: "DELETE" });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
          ? result.message
          : "Unable to delete card.";
        throw new Error(message);
      }
      if (!result || typeof result !== "object" || !("success" in result) || result.success !== true) {
        throw new Error("Card deletion response is invalid.");
      }
      router.refresh();
      closeDrawer();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete card.");
    } finally {
      setDeleting(false);
    }
  }

  async function saveQrDestination(destination: string): Promise<string | null> {
    const normalizedDestination = destination.trim();
    if (!isValidQrDestinationUrl(normalizedDestination)) {
      setQrDestinationError("Enter a valid HTTP or HTTPS destination URL.");
      return null;
    }
    if (normalizedDestination === qrUrl) return normalizedDestination;

    setSavingQrDestination(true);
    setQrDestinationError("");
    setQrDestinationMessage("");
    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}/qr-destination`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrDestinationUrl: normalizedDestination }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
          ? result.message
          : "Unable to update QR destination.";
        throw new Error(message);
      }
      if (!result || typeof result !== "object" || !("qrDestinationUrl" in result) ||
          !isValidQrDestinationUrl(result.qrDestinationUrl)) {
        throw new Error("QR destination response is invalid.");
      }
      setQrUrl(getCardQrUrl(card, window.location.origin));
      setQrDestinationDraft(result.qrDestinationUrl);
      setQrDestinationMessage("QR destination saved.");
      router.refresh();
      return result.qrDestinationUrl;
    } catch (saveError) {
      setQrDestinationError(saveError instanceof Error ? saveError.message : "Unable to update QR destination.");
      return null;
    } finally {
      setSavingQrDestination(false);
    }
  }

  async function copyQrDestination() {
    setQrDestinationError("");
    let destination = qrDestinationDraft.trim();
    if (!isValidQrDestinationUrl(destination)) {
      setQrDestinationError("Enter a valid HTTP or HTTPS destination URL.");
      return;
    }
    if (destination !== qrUrl) {
      const savedDestination = await saveQrDestination(destination);
      if (!savedDestination) return;
      destination = savedDestination;
    }

    try {
      try {
        await navigator.clipboard.writeText(destination);
      } catch {
        const input = document.createElement("textarea");
        input.value = destination;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand("copy");
        input.remove();
        if (!copied) throw new Error("The QR destination was saved, but could not be copied.");
      }
      if (copiedMessageTimeout.current !== null) window.clearTimeout(copiedMessageTimeout.current);
      setQrDestinationMessage("Copied!");
      copiedMessageTimeout.current = window.setTimeout(() => {
        setQrDestinationMessage("");
        copiedMessageTimeout.current = null;
      }, 1000);
    } catch (copyError) {
      setQrDestinationError(copyError instanceof Error ? copyError.message : "Unable to copy the QR destination.");
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-slate-950/45">
      <button
        type="button"
        aria-label="Close card preview"
        onClick={closeDrawer}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-preview-drawer-title"
        className="relative flex h-full w-full flex-col overflow-y-auto border-l border-slate-200 bg-slate-50 shadow-2xl sm:w-[45%]"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Card preview</p>
            <h2 id="card-preview-drawer-title" className="truncate text-lg font-bold text-slate-950">{card.fullName}</h2>
          </div>
          <button
            type="button"
            aria-label="Close card preview"
            onClick={closeDrawer}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="px-2 pb-3 pt-1 sm:px-3 sm:pb-4 sm:pt-2">
          {isActive ? (
            <div className="relative mx-auto w-full max-w-[500px]">
              {!frameLoaded && (
                <div role="status" className="min-h-[420px] rounded-xl border border-slate-200 bg-white p-2">
                  <VisitingCardFace {...card} />
                  <p className="flex items-center justify-center gap-2 py-3 text-sm font-medium text-slate-500">
                    <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                    Loading complete preview...
                  </p>
                </div>
              )}
              <iframe
                ref={previewFrameRef}
                title={`${card.fullName}'s live digital visiting card`}
                src={getCardPreviewPath(card)}
                scrolling="no"
                onLoad={handlePreviewFrameLoad}
                style={previewHeight ? { height: `${previewHeight}px` } : undefined}
                className={`mx-auto block min-h-[420px] w-full rounded-xl border border-slate-200 bg-white ${frameLoaded ? "" : "hidden"}`}
              />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[430px]">
              <VisitingCardFace {...card} />
            </div>
          )}
        </div>
        {qrUrl && (
          <section id="card-preview-qr-code" aria-label={`${card.fullName} QR code`} className="mx-auto mb-6 flex w-full max-w-[500px] flex-col items-center border-t border-slate-200 px-4 pt-5">
            <h3 className="text-base font-semibold text-slate-900">Card QR code</h3>
            <p className="mt-1 text-center text-sm text-slate-600">
              {isActive
                ? "Scan to open the destination configured for this QR code."
                : card.qrDestinationUrl
                  ? "This card is inactive; its custom QR destination may still be accessible."
                  : "This QR code will work after the card is activated."}
            </p>
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
              <QRCodeSVG value={qrUrl} size={180} level="H" includeMargin title={`QR code for ${card.fullName}`} />
            </div>
            <div className="mt-4 w-full max-w-[500px]">
              <label htmlFor="card-qr-destination" className="mb-1.5 block text-left text-xs font-semibold text-slate-700">
                QR destination
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white shadow-sm focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10">
                <input
                  id="card-qr-destination"
                  type="url"
                  required
                  maxLength={2048}
                  value={qrDestinationDraft}
                  onChange={(event) => {
                    setQrDestinationDraft(event.target.value);
                    setQrDestinationError("");
                    setQrDestinationMessage("");
                  }}
                  aria-describedby={qrDestinationError ? "card-qr-destination-error" : undefined}
                  className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-left text-sm text-slate-800 outline-none"
                />
                <button
                  type="button"
                  disabled={savingQrDestination || !qrDestinationDraft.trim()}
                  onClick={() => { void copyQrDestination(); }}
                  aria-label="Save and copy QR destination"
                  title="Save and copy QR destination"
                  className="mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingQrDestination ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
                </button>
              </div>
              {qrDestinationError && <p id="card-qr-destination-error" role="alert" className="mt-1.5 text-left text-xs text-red-600">{qrDestinationError}</p>}
              {qrDestinationMessage && <p role="status" className="mt-1.5 text-left text-xs text-emerald-700">{qrDestinationMessage}</p>}
              {qrDestinationDraft.trim() !== qrUrl && (
                <button
                  type="button"
                  disabled={savingQrDestination}
                  onClick={() => { void saveQrDestination(qrDestinationDraft); }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
                >
                  <Save size={14} aria-hidden="true" />
                  {savingQrDestination ? "Saving destination..." : "Save destination"}
                </button>
              )}
            </div>
            <QRCodeDownloads name={card.fullName} value={qrUrl} className="mt-4" />
          </section>
        )}
        <section aria-label="Card management" className="mt-auto px-4 pb-4 pt-1">
          {!isActive && <p role="status" className="mb-2 text-sm text-amber-800">Inactive - public card access is disabled.</p>}
          <div className={`grid gap-2 ${role === "EMPLOYEE" ? "grid-cols-1" : "grid-cols-2"}`}>
            <button
              type="button"
              disabled={updatingStatus || deleting}
              onClick={() => void toggleActive()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
            >
              {updatingStatus ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Power size={17} aria-hidden="true" />}
              {updatingStatus ? "Updating..." : isActive ? "Deactivate" : "Activate"}
            </button>
            {role !== "EMPLOYEE" && (
              <button
                type="button"
                disabled={updatingStatus || deleting}
                onClick={() => { setError(""); setDeleteConfirmationOpen(true); }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
              >
                <Trash2 size={17} aria-hidden="true" />Delete
              </button>
            )}
          </div>
          {error && !deleteConfirmationOpen && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        </section>
      </aside>
      {deleteConfirmationOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="alertdialog" aria-modal="true" aria-labelledby="preview-delete-title" aria-describedby="preview-delete-description" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Trash2 size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 id="preview-delete-title" className="text-lg font-bold text-slate-950">Delete this card?</h2>
                <p id="preview-delete-description" className="mt-2 text-sm leading-6 text-slate-600">
                  This permanently deletes {card.fullName}&apos;s visiting card. This action cannot be undone.
                </p>
              </div>
            </div>
            {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" autoFocus disabled={deleting} onClick={() => setDeleteConfirmationOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                Cancel
              </button>
              <button type="button" disabled={deleting} onClick={() => { void deleteCard(); }} className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-wait disabled:opacity-60">
                {deleting && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                {deleting ? "Deleting..." : "Delete card"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
