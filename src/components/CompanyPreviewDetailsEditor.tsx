"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Eye, EyeOff, GripVertical, ImagePlus, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import {
  DEFAULT_COMPANY_PREVIEW,
  getCompanyPreviewTabOrder,
  isCompanyPreviewSettings,
  isCompanyPreviewTabHidden,
  type CompanyAboutSection,
  type CompanyCustomTab,
  type CompanyCustomTabField,
  type CompanyMetric,
  type CompanyPreviewSettings,
  type CompanyService,
  type EnquiryField,
} from "@/lib/company-content";

let entryCounter = 0;

function createEntryId() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
  entryCounter += 1;
  return `entry-${Date.now().toString(36)}-${entryCounter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function responseMessage(value: unknown, fallback: string) {
  return value && typeof value === "object" && "message" in value && typeof value.message === "string"
    ? value.message
    : fallback;
}

function ImageEditor({
  label,
  value,
  onChange,
  onUpload,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-700">{label}</label>
      <div className="flex flex-wrap items-center gap-3">
        {value && <Image src={value} alt={`${label} preview`} width={112} height={80} unoptimized className="h-20 w-28 rounded-lg border border-slate-200 bg-white object-cover" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {value.startsWith("data:image/") ? (
            <p className="text-sm text-slate-600">Uploaded image</p>
          ) : (
            <input value={value} onChange={(event) => onChange(event.target.value)} maxLength={2048} placeholder="Image URL or public path" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
          )}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <ImagePlus size={16} />Upload image
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUpload} className="sr-only" />
            </label>
            {value && <button type="button" onClick={() => onChange("")} className="rounded-lg border border-red-100 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">Remove image</button>}
          </div>
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-500">PNG, JPEG, or WebP · maximum 500 KB</p>
    </div>
  );
}

type CompanyPreviewDetailsEditorProps = {
  embedded?: boolean;
  scrollable?: boolean;
  initialCardId?: string;
  initialPreview?: CompanyPreviewSettings;
  initialIsCustom?: boolean;
  onSaved?: (preview: CompanyPreviewSettings, isCustom: boolean) => void;
  onClose?: () => void;
};

export default function CompanyPreviewDetailsEditor({
  embedded = false,
  scrollable = false,
  initialCardId,
  initialPreview,
  initialIsCustom = false,
  onSaved,
  onClose,
}: CompanyPreviewDetailsEditorProps) {
  const [preview, setPreview] = useState<CompanyPreviewSettings>(initialPreview ?? DEFAULT_COMPANY_PREVIEW);
  const [cardId, setCardId] = useState(initialCardId ?? "");
  const [isCustom, setIsCustom] = useState(initialIsCustom);
  const [activeSlide, setActiveSlide] = useState("about");
  const [newTabDrawerOpen, setNewTabDrawerOpen] = useState(false);
  const [newTabTitle, setNewTabTitle] = useState("");
  const [newTabFields, setNewTabFields] = useState<CompanyCustomTabField[]>([]);
  const [newTabError, setNewTabError] = useState("");
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [focusItemId, setFocusItemId] = useState("");
  const [loading, setLoading] = useState(!embedded);
  const [loaded, setLoaded] = useState(embedded && Boolean(initialPreview));
  const [saving, setSaving] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (embedded) {
      if (!initialPreview) {
        setError("Card preview details are unavailable.");
        setLoading(false);
        return;
      }
      setCardId(initialCardId ?? "");
      setPreview(initialPreview);
      setIsCustom(initialIsCustom);
      setLoaded(true);
      setLoading(false);
      return;
    }

    const selectedCardId = new URLSearchParams(window.location.search).get("cardId") || "";
    setCardId(selectedCardId);
    let cancelled = false;
    async function loadPreview() {
      try {
        const sessionResponse = await fetch("/api/auth/session");
        const session: unknown = await sessionResponse.json();
        if (sessionResponse.status === 401) {
          window.location.assign("/login");
          return;
        }
        if (!sessionResponse.ok) throw new Error(responseMessage(session, "Unable to verify your account."));
        if (!session || typeof session !== "object" || !("user" in session) ||
            !session.user || typeof session.user !== "object" || !("role" in session.user)) {
          throw new Error("Account details are invalid.");
        }
        const user = session.user as { role: unknown; mustChangePassword?: unknown };
        if (user.mustChangePassword) {
          window.location.assign("/change-password");
          return;
        }
        const hasCompanyWorkspace = user.role === "COMPANY_ADMIN" ||
          (user.role === "SUPER_ADMIN" && "activeCompanyId" in session && Boolean(session.activeCompanyId));
        if (!selectedCardId && !hasCompanyWorkspace) {
          window.location.assign("/");
          return;
        }

        const response = await fetch(selectedCardId ? `/api/cards/${encodeURIComponent(selectedCardId)}/preview` : "/api/company");
        const result: unknown = await response.json();
        if (!response.ok) throw new Error(responseMessage(result, "Unable to load preview details."));
        if (!result || typeof result !== "object" || !("preview" in result) || !isCompanyPreviewSettings(result.preview)) {
          throw new Error("Preview details response is invalid.");
        }
        setPreview(result.preview);
        if (selectedCardId) {
          if (!("isCustom" in result) || typeof result.isCustom !== "boolean") {
            throw new Error("Card preview response is invalid.");
          }
          setIsCustom(result.isCustom);
        }
        setLoaded(true);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load preview details.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPreview();
    return () => { cancelled = true; };
  }, [embedded, initialCardId, initialIsCustom, initialPreview]);

  useEffect(() => {
    if (!focusItemId) return;
    const item = document.getElementById(`preview-entry-${focusItemId}`);
    if (!item) return;
    item.scrollIntoView({ behavior: "smooth", block: "center" });
    item.focus({ preventScroll: true });
  }, [focusItemId]);

  function updateAbout<K extends keyof CompanyPreviewSettings["about"]>(
    key: K,
    value: CompanyPreviewSettings["about"][K]
  ) {
    setPreview((current) => ({ ...current, about: { ...current.about, [key]: value } }));
  }

  function updateMetric(id: string, key: keyof CompanyMetric, value: string) {
    updateAbout("metrics", preview.about.metrics.map((metric) => metric.id === id ? { ...metric, [key]: value } : metric));
  }

  function updateSection(id: string, key: keyof CompanyAboutSection, value: string) {
    updateAbout("sections", preview.about.sections.map((section) => section.id === id ? { ...section, [key]: value } : section));
  }

  function updateService(id: string, key: keyof CompanyService, value: string) {
    setPreview((current) => ({
      ...current,
      services: {
        ...current.services,
        items: current.services.items.map((service) => service.id === id ? { ...service, [key]: value } : service),
      },
    }));
  }

  function updateEnquiryField<K extends keyof EnquiryField>(id: string, key: K, value: EnquiryField[K]) {
    setPreview((current) => ({
      ...current,
      enquiry: {
        ...current.enquiry,
        fields: current.enquiry.fields.map((field) => field.id === id ? { ...field, [key]: value } : field),
      },
    }));
  }

  function tabLabel(tabId: string, current: CompanyPreviewSettings) {
    if (tabId === "about") return current.tabs.about || "About Us";
    if (tabId === "services") return current.tabs.services || "Services";
    if (tabId === "enquiry") return current.tabs.enquiry || "Enquiry";
    return current.customTabs?.find((tab) => tab.id === tabId)?.title || "Untitled tab";
  }

  function moveTab(tabId: string, destinationId: string) {
    setPreview((current) => {
      const order = getCompanyPreviewTabOrder(current);
      const sourceIndex = order.indexOf(tabId);
      const destinationIndex = order.indexOf(destinationId);
      if (sourceIndex < 0 || destinationIndex < 0 || sourceIndex === destinationIndex) return current;
      const [movedTab] = order.splice(sourceIndex, 1);
      order.splice(destinationIndex, 0, movedTab);
      return { ...current, tabOrder: order };
    });
  }

  function toggleTabVisibility(tabId: string) {
    setPreview((current) => {
      const hiddenTabs = new Set(current.hiddenTabs ?? []);
      const isHidden = hiddenTabs.has(tabId) ||
        (tabId === "services" && current.services.enabled === false);
      if (isHidden) hiddenTabs.delete(tabId);
      else hiddenTabs.add(tabId);
      return {
        ...current,
        hiddenTabs: [...hiddenTabs],
        ...(tabId === "services" ? { services: { ...current.services, enabled: true } } : {}),
      };
    });
  }

  function finishTabDrag() {
    setDraggedTabId(null);
    setDragOverTabId(null);
  }

  function getTabIdAtPoint(clientX: number, clientY: number) {
    return document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-preview-tab-target]")
      ?.getAttribute("data-preview-tab-target") ?? null;
  }

  function updateCustomTab(tabId: string, update: Partial<CompanyCustomTab>) {
    setPreview((current) => ({
      ...current,
      customTabs: (current.customTabs ?? []).map((tab) => tab.id === tabId ? { ...tab, ...update } : tab),
    }));
  }

  function updateCustomTabField(tabId: string, fieldId: string, update: Partial<CompanyCustomTabField>) {
    setPreview((current) => ({
      ...current,
      customTabs: (current.customTabs ?? []).map((tab) => tab.id === tabId
        ? { ...tab, fields: tab.fields.map((field) => field.id === fieldId ? { ...field, ...update } : field) }
        : tab),
    }));
  }

  function addCustomTabField(tabId: string) {
    const field: CompanyCustomTabField = {
      id: createEntryId(),
      type: "service",
      content: "",
      title: "",
      href: "",
      description: "",
      image: "",
    };
    setPreview((current) => ({
      ...current,
      customTabs: (current.customTabs ?? []).map((tab) => tab.id === tabId
        ? { ...tab, fields: [...tab.fields, field] }
        : tab),
    }));
    setFocusItemId(field.id);
  }

  function removeCustomTab(tabId: string) {
    setPreview((current) => ({
      ...current,
      customTabs: (current.customTabs ?? []).filter((tab) => tab.id !== tabId),
      tabOrder: getCompanyPreviewTabOrder(current).filter((id) => id !== tabId),
      hiddenTabs: (current.hiddenTabs ?? []).filter((id) => id !== tabId),
    }));
    setActiveSlide("about");
  }

  function openNewTabDrawer() {
    setNewTabTitle("");
    setNewTabFields([]);
    setNewTabError("");
    setNewTabDrawerOpen(true);
  }

  function addNewTabField() {
    setNewTabFields((current) => [...current, {
      id: createEntryId(),
      type: "service",
      content: "",
      title: "",
      href: "",
      description: "",
      image: "",
    }]);
  }

  function updateNewTabField(fieldId: string, update: Partial<CompanyCustomTabField>) {
    setNewTabFields((current) => current.map((field) => field.id === fieldId ? { ...field, ...update } : field));
  }

  function createNewTab() {
    const title = newTabTitle.trim();
    if (!title) {
      setNewTabError("Enter a tab name.");
      return;
    }
    const tab: CompanyCustomTab = { id: createEntryId(), title, fields: newTabFields };
    setPreview((current) => ({
      ...current,
      customTabs: [...(current.customTabs ?? []), tab],
      tabOrder: [...getCompanyPreviewTabOrder(current), tab.id],
    }));
    setActiveSlide(tab.id);
    setNewTabDrawerOpen(false);
  }

  function isEnquiryFieldType(value: string): value is EnquiryField["type"] {
    return value === "text" || value === "email" || value === "tel" || value === "textarea";
  }

  function addMetric() {
    const metric = { id: createEntryId(), value: "", label: "" };
    setPreview((current) => ({ ...current, about: { ...current.about, metrics: [...current.about.metrics, metric] } }));
    setFocusItemId(metric.id);
  }

  function addAboutSection() {
    const section = { id: createEntryId(), title: "", content: "", image: "" };
    setPreview((current) => ({ ...current, about: { ...current.about, sections: [...current.about.sections, section] } }));
    setFocusItemId(section.id);
  }

  function addService() {
    const service = { id: createEntryId(), title: "", href: "", description: "", image: "" };
    setPreview((current) => ({ ...current, services: { ...current.services, items: [...current.services.items, service] } }));
    setFocusItemId(service.id);
  }

  function addEnquiryField() {
    const field: EnquiryField = { id: createEntryId(), label: "", placeholder: "", type: "text", required: false };
    setPreview((current) => ({ ...current, enquiry: { ...current.enquiry, fields: [...current.enquiry.fields, field] } }));
    setFocusItemId(field.id);
  }

  async function uploadImage(event: ChangeEvent<HTMLInputElement>, onChange: (value: string) => void) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 500 * 1024) {
      setError("Choose an image no larger than 500 KB.");
      return;
    }

    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read this image."));
        reader.onerror = () => reject(new Error("Unable to read this image."));
        reader.readAsDataURL(file);
      });
      onChange(image);
      setError("");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to read this image.");
    }
  }

  async function save(): Promise<boolean> {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(cardId ? `/api/cards/${encodeURIComponent(cardId)}/preview` : "/api/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(result, "Unable to save preview details."));
      if (!result || typeof result !== "object" || !("preview" in result) || !isCompanyPreviewSettings(result.preview)) {
        throw new Error("Preview details response is invalid.");
      }
      setPreview(result.preview);
      const isCardCustom = Boolean(cardId);
      if (isCardCustom) setIsCustom(true);
      onSaved?.(result.preview, isCardCustom);
      setMessage(cardId ? "This card’s scan preview and WhatsApp message were saved." : "Preview details saved. They will appear on scanned contact pages.");
      if (embedded) onClose?.();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save preview details.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function applyPreviewToAllCards() {
    if (cardId) return;
    const confirmed = window.confirm(
      "Save the current preview edits and apply them to all existing company cards? This replaces individual card preview settings but keeps contact details and office addresses unchanged."
    );
    if (!confirmed) return;

    setApplyingAll(true);
    setError("");
    setMessage("");
    try {
      if (!await save()) return;
      setMessage("");
      const response = await fetch("/api/company/apply-preview", { method: "POST" });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(result, "Unable to apply preview content to existing cards."));
      if (!result || typeof result !== "object" || !("updatedCount" in result) ||
          typeof result.updatedCount !== "number" || !Number.isInteger(result.updatedCount) || result.updatedCount < 0) {
        throw new Error("Apply all response is invalid.");
      }
      setMessage(`Preview content applied to ${result.updatedCount} existing card${result.updatedCount === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to apply preview content to existing cards.");
    } finally {
      setApplyingAll(false);
    }
  }

  async function restoreCompanyDefaults() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(cardId)}/preview`, { method: "DELETE" });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(result, "Unable to restore company defaults."));
      if (!result || typeof result !== "object" || !("preview" in result) || !isCompanyPreviewSettings(result.preview)) {
        throw new Error("Preview details response is invalid.");
      }
      setPreview(result.preview);
      setIsCustom(false);
      onSaved?.(result.preview, false);
      setMessage("This card now uses the company-wide preview defaults.");
      if (embedded) onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to restore company defaults.");
    } finally {
      setSaving(false);
    }
  }

  const editorTabOrder = getCompanyPreviewTabOrder(preview);
  const Content = embedded ? "div" : "main";
  const embeddedClass = scrollable
    ? "flex h-full min-h-0 flex-col"
    : "flex min-w-0 flex-col";
  const embeddedContentClass = scrollable
    ? "min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-5"
    : "min-w-0 flex-1 p-0";

  return (
    <div className={embedded ? embeddedClass : "flex min-h-screen flex-col md:flex-row"}>
      {!embedded && <Sidebar />}
      <Content className={embedded ? embeddedContentClass : "min-w-0 flex-1 p-5 md:p-8 xl:p-10"}>
        <div className={`mx-auto w-full ${embedded ? (scrollable ? "max-w-3xl" : "max-w-[1440px]") : "max-w-5xl"}`}>
          {cardId && !embedded && <Link href="/my-cards" className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"><ArrowLeft size={16} />Back to My Visiting Cards</Link>}
          <header className="mb-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-blue-50/50 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{cardId ? "Card-specific content" : "Company-wide content"}</p>
                <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{cardId ? "Customize card preview" : "Customize scan page"}</h1>
              </div>
              <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800">
                <span className="h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
                {cardId ? "This card only" : "Company default"}
              </span>
            </div>
            <p className="mt-2 text-sm leading-5 text-slate-600">{cardId
              ? "Choose what visitors see in this card."
              : "Choose what visitors see after scanning a card."}</p>
          </header>

          <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3">
              <h2 className="text-sm font-bold text-slate-900">Preview sections</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Select a section to edit. Drag to reorder, or use the eye button to show or hide it.</p>
            </div>
            <div role="group" aria-label="Preview detail tabs" className="flex flex-wrap items-center gap-2">
              {editorTabOrder.map((tabId) => {
                const label = tabLabel(tabId, preview);
                const isHidden = isCompanyPreviewTabHidden(preview, tabId);
                return (
                  <div
                    key={tabId}
                    data-preview-tab-target={tabId}
                    className={`flex items-center rounded-xl border transition-colors ${
                      dragOverTabId === tabId ? "border-blue-400 bg-blue-50" : activeSlide === tabId ? "border-blue-200 bg-blue-50/70" : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={activeSlide === tabId}
                      aria-controls={`preview-details-${tabId}`}
                      onClick={() => setActiveSlide(tabId)}
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setDraggedTabId(tabId);
                        setDragOverTabId(tabId);
                      }}
                      onPointerMove={(event) => {
                        if (draggedTabId !== tabId) return;
                        setDragOverTabId(getTabIdAtPoint(event.clientX, event.clientY));
                      }}
                      onPointerUp={(event) => {
                        if (draggedTabId === tabId) {
                          const destinationId = getTabIdAtPoint(event.clientX, event.clientY);
                          if (destinationId) moveTab(tabId, destinationId);
                        }
                        finishTabDrag();
                      }}
                      onPointerCancel={finishTabDrag}
                      className={`inline-flex min-h-10 touch-none items-center gap-1.5 rounded-l-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                        activeSlide === tabId ? "text-blue-800" : "text-slate-600 hover:text-slate-900"
                      } ${draggedTabId === tabId ? "cursor-grabbing opacity-50" : "cursor-grab"}`}
                    >
                      <GripVertical size={14} aria-hidden="true" className={activeSlide === tabId ? "text-blue-500" : "text-slate-400"} />
                      {label}
                    </button>
                    <button
                      type="button"
                      aria-label={`${isHidden ? "Show" : "Hide"} ${label} tab`}
                      aria-pressed={!isHidden}
                      title={`${isHidden ? "Show" : "Hide"} tab`}
                      onClick={() => toggleTabVisibility(tabId)}
                      className="rounded-r-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {isHidden ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                );
              })}
              <button type="button" onClick={openNewTabDrawer} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-dashed border-blue-300 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                <Plus size={16} /> Add section
              </button>
            </div>
          </div>

          <div>
            <section id="preview-details-about" aria-labelledby="preview-details-about-title" hidden={activeSlide !== "about"} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 id="preview-details-about-title" className="text-lg font-bold text-slate-900">About section</h2>
              <p className="mt-1 text-sm text-slate-500">Introduce the company and shape the content visitors see in About Us.</p>
              <div className="mt-5 grid gap-5">
                <SectionHeading title="Title and introduction" description="Set the small label, tab name, main heading, and opening text." />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label="Small label above heading" value={preview.about.kicker} onChange={(value) => updateAbout("kicker", value)} />
                  <TextField label="Tab name" maxLength={100} value={preview.tabs.about} onChange={(value) => setPreview((current) => ({ ...current, tabs: { ...current.tabs, about: value } }))} />
                  <TextField label="Main heading" value={preview.about.title} onChange={(value) => updateAbout("title", value)} />
                </div>
                <TextArea label="Introduction text" value={preview.about.description} onChange={(value) => updateAbout("description", value)} />
                <SectionHeading title="Vision and mission" description="Keep each statement with its own heading so visitors can easily tell them apart." />
                <div className="grid gap-4 sm:grid-cols-2">
                  <section aria-labelledby="preview-vision-heading" className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <div>
                      <h3 id="preview-vision-heading" className="font-semibold text-slate-900">Vision statement</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">Describe the future the company is working toward.</p>
                    </div>
                    <TextField label="Heading shown to visitors" value={preview.about.visionTitle} onChange={(value) => updateAbout("visionTitle", value)} />
                    <TextArea label="Vision statement" value={preview.about.vision} onChange={(value) => updateAbout("vision", value)} />
                  </section>
                  <section aria-labelledby="preview-mission-heading" className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <div>
                      <h3 id="preview-mission-heading" className="font-semibold text-slate-900">Mission statement</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">Explain how the company plans to achieve its vision.</p>
                    </div>
                    <TextField label="Heading shown to visitors" value={preview.about.missionTitle} onChange={(value) => updateAbout("missionTitle", value)} />
                    <TextArea label="Mission statement" value={preview.about.mission} onChange={(value) => updateAbout("mission", value)} />
                  </section>
                </div>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">Company highlights</h3>
                    <p className="mt-1 text-xs text-slate-500">Show key figures such as years of experience or clients served.</p>
                  </div>
                  <AddButton onClick={addMetric}>Add metric</AddButton>
                </div>
                <div className="space-y-3">
                  {preview.about.metrics.map((metric) => (
                    <div key={metric.id} id={`preview-entry-${metric.id}`} tabIndex={-1} className="grid gap-3 rounded-xl border border-slate-200 p-4 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:grid-cols-[1fr_1fr_auto]">
                      <TextField label="Value" value={metric.value} onChange={(value) => updateMetric(metric.id, "value", value)} />
                      <TextField label="Label" value={metric.label} onChange={(value) => updateMetric(metric.id, "label", value)} />
                      <RemoveButton label="Remove metric" onClick={() => updateAbout("metrics", preview.about.metrics.filter((item) => item.id !== metric.id))} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">Additional content</h3>
                    <p className="mt-1 text-xs text-slate-500">Add optional sections with a heading, description, or image.</p>
                  </div>
                  <AddButton onClick={addAboutSection}>Add section</AddButton>
                </div>
                <div className="space-y-4">
                  {preview.about.sections.map((section) => (
                    <article key={section.id} id={`preview-entry-${section.id}`} tabIndex={-1} className="space-y-4 rounded-xl border border-slate-200 p-4 focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <div className="flex items-start gap-3">
                        <TextField label="Section heading" value={section.title} onChange={(value) => updateSection(section.id, "title", value)} />
                        <RemoveButton label="Remove section" onClick={() => updateAbout("sections", preview.about.sections.filter((item) => item.id !== section.id))} />
                      </div>
                      <TextArea label="Section content" value={section.content} onChange={(value) => updateSection(section.id, "content", value)} />
                      <ImageEditor label="Section image" value={section.image} onChange={(value) => updateSection(section.id, "image", value)} onUpload={(event) => { void uploadImage(event, (value) => updateSection(section.id, "image", value)); }} />
                    </article>
                  ))}
                </div>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-6">
                <SectionHeading title="Card actions and messages" description="Set the labels visitors see on contact actions, navigation, and the page footer." />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Call action" maxLength={100} value={preview.labels.call} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, call: value } }))} />
                  <TextField label="Contact action" maxLength={100} value={preview.labels.addContact} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, addContact: value } }))} />
                  <TextField label="WhatsApp action" maxLength={100} value={preview.labels.whatsapp} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, whatsapp: value } }))} />
                  <TextField label="Email action" maxLength={100} value={preview.labels.email} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, email: value } }))} />
                  <TextField label="Share action" maxLength={100} value={preview.labels.share} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, share: value } }))} />
                  <TextField label="Share dialog heading" maxLength={100} value={preview.labels.shareDialogTitle ?? "Share this contact"} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, shareDialogTitle: value } }))} />
                  <TextField label="Previous button" maxLength={100} value={preview.labels.previous} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, previous: value } }))} />
                  <TextField label="Next button" maxLength={100} value={preview.labels.next} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, next: value } }))} />
                </div>
                <TextArea label="Page footer" maxLength={200} value={preview.labels.footer} onChange={(value) => setPreview((current) => ({ ...current, labels: { ...current.labels, footer: value } }))} />
                <TextArea label="Default WhatsApp message" maxLength={2000} value={preview.whatsappMessage} onChange={(value) => setPreview((current) => ({ ...current, whatsappMessage: value }))} />
                <p className="text-xs text-slate-500">Use {"{name}"} to insert the card holder&apos;s name.</p>
              </div>
            </section>

            <section id="preview-details-services" aria-labelledby="preview-details-services-title" hidden={activeSlide !== "services"} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="preview-details-services-title" className="text-lg font-bold text-slate-900">Services section</h2>
                  <p className="mt-1 text-sm text-slate-500">Choose the section title and add the services visitors can browse.</p>
                </div>
                <AddButton onClick={addService}>Add service</AddButton>
              </div>
              <div className="mb-5 border-t border-slate-100 pt-5">
                <SectionHeading title="Tab and section titles" description="These headings appear in the preview navigation and Services section." />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label="Tab name" maxLength={100} value={preview.tabs.services} onChange={(value) => setPreview((current) => ({ ...current, tabs: { ...current.tabs, services: value } }))} />
                  <TextField label="Section heading" value={preview.services.title} onChange={(value) => setPreview((current) => ({ ...current, services: { ...current.services, title: value } }))} />
                  <TextField label="More link label" maxLength={100} value={preview.services.moreLabel} onChange={(value) => setPreview((current) => ({ ...current, services: { ...current.services, moreLabel: value } }))} />
                  <TextField label="More link URL" maxLength={2048} value={preview.services.moreLink} onChange={(value) => setPreview((current) => ({ ...current, services: { ...current.services, moreLink: value } }))} />
                </div>
              </div>
              <div className="space-y-5 border-t border-slate-100 pt-5">
                <SectionHeading title="Service listings" description="Add a title, description, optional link, and image for each service." />
                {preview.services.items.map((service, index) => {
                  return (
                    <article key={service.id} id={`preview-entry-${service.id}`} tabIndex={-1} className="space-y-4 rounded-xl border border-slate-200 p-4 focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-semibold text-slate-900">Service {index + 1}</h3>
                        <RemoveButton label={`Remove service ${index + 1}`} onClick={() => setPreview((current) => ({ ...current, services: { ...current.services, items: current.services.items.filter((item) => item.id !== service.id) } }))} />
                      </div>
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <TextField label="Title" value={service.title} onChange={(value) => updateService(service.id, "title", value)} />
                          <TextField label="Link URL" maxLength={2048} value={service.href} onChange={(value) => updateService(service.id, "href", value)} />
                        </div>
                        <TextArea label="Description" value={service.description} onChange={(value) => updateService(service.id, "description", value)} />
                        <ImageEditor
                          label="Service image"
                          value={service.image}
                          onChange={(value) => updateService(service.id, "image", value)}
                          onUpload={(event) => { void uploadImage(event, (value) => updateService(service.id, "image", value)); }}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section id="preview-details-enquiry" aria-labelledby="preview-details-enquiry-title" hidden={activeSlide !== "enquiry"} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
              <h2 id="preview-details-enquiry-title" className="text-lg font-bold text-slate-900">Enquiry form</h2>
              <p className="mt-1 text-sm text-slate-500">Configure the form visitors use to contact the card owner.</p>
              <SectionHeading title="Form setup" description="Set the tab name, form heading, introduction, and submit button." className="mt-5" />
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <TextField label="Tab name" maxLength={100} value={preview.tabs.enquiry} onChange={(value) => setPreview((current) => ({ ...current, tabs: { ...current.tabs, enquiry: value } }))} />
                <TextField label="Form heading" value={preview.enquiry.title} onChange={(value) => setPreview((current) => ({ ...current, enquiry: { ...current.enquiry, title: value } }))} />
                <TextField label="Submit button label" maxLength={100} value={preview.enquiry.submitLabel} onChange={(value) => setPreview((current) => ({ ...current, enquiry: { ...current.enquiry, submitLabel: value } }))} />
                <TextArea label="Introductory text" maxLength={2000} value={preview.enquiry.description} onChange={(value) => setPreview((current) => ({ ...current, enquiry: { ...current.enquiry, description: value } }))} />
              </div>
              <div className="mt-8 border-t border-slate-100 pt-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">Visitor information fields</h3>
                  <AddButton onClick={addEnquiryField}>Add field</AddButton>
                </div>
                <div className="space-y-4">
                  {preview.enquiry.fields.map((field, index) => (
                    <article key={field.id} id={`preview-entry-${field.id}`} tabIndex={-1} className="grid gap-4 rounded-xl border border-slate-200 p-4 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:grid-cols-2">
                      <div className="flex items-end gap-3">
                        <TextField label={`Field ${index + 1} label`} value={field.label} onChange={(value) => updateEnquiryField(field.id, "label", value)} />
                        <RemoveButton label={`Remove field ${index + 1}`} onClick={() => setPreview((current) => ({ ...current, enquiry: { ...current.enquiry, fields: current.enquiry.fields.filter((item) => item.id !== field.id) } }))} />
                      </div>
                      <TextField label="Placeholder" value={field.placeholder} onChange={(value) => updateEnquiryField(field.id, "placeholder", value)} />
                      <label className="block">
                        <span className="mb-2 block text-sm font-semibold text-slate-700">Field type</span>
                        <select value={field.type} onChange={(event) => { if (isEnquiryFieldType(event.target.value)) updateEnquiryField(field.id, "type", event.target.value); }} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
                          <option value="text">Text</option><option value="email">Email</option><option value="tel">Phone</option><option value="textarea">Message area</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700">
                        <input type="checkbox" checked={field.required} onChange={(event) => updateEnquiryField(field.id, "required", event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-blue-600" />
                        Required
                      </label>
                    </article>
                  ))}
                </div>
              </div>
            </section>
            {(preview.customTabs ?? []).map((tab) => (
              <section key={tab.id} id={`preview-details-${tab.id}`} aria-labelledby={`preview-details-title-${tab.id}`} hidden={activeSlide !== tab.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 id={`preview-details-title-${tab.id}`} className="text-lg font-bold text-slate-900">Custom section</h2>
                    <p className="mt-1 text-sm text-slate-500">Set the section name and organize its content.</p>
                    <TextField label="Tab heading" maxLength={100} value={tab.title} onChange={(value) => updateCustomTab(tab.id, { title: value })} />
                  </div>
                  <RemoveButton label={`Remove ${tab.title || "custom"} tab`} onClick={() => removeCustomTab(tab.id)} />
                </div>
                <div className="mb-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <div>
                    <h3 className="font-semibold text-slate-900">Tab fields</h3>
                    <p className="mt-1 text-xs text-slate-500">Each field can have an optional heading, description, and image.</p>
                  </div>
                  <AddButton onClick={() => addCustomTabField(tab.id)}>Add field</AddButton>
                </div>
                <div className="space-y-4">
                  {tab.fields.map((field, index) => (
                    <CustomTabFieldEditor
                      key={field.id}
                      field={field}
                      index={index}
                      onChange={(update) => updateCustomTabField(tab.id, field.id, update)}
                      onRemove={() => updateCustomTab(tab.id, { fields: tab.fields.filter((item) => item.id !== field.id) })}
                      onUploadImage={(event, onChange) => { void uploadImage(event, onChange); }}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          {loading && <p role="status" className="mt-5 text-sm text-slate-500">Loading preview details...</p>}
          {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
          {(!embedded || !scrollable) && (
            <footer className="mt-7 flex flex-wrap justify-end gap-3 border-t border-slate-200 py-5">
              {cardId && <button type="button" onClick={() => { void restoreCompanyDefaults(); }} disabled={loading || !loaded || saving || !isCustom} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"><RotateCcw size={17} />Restore company defaults</button>}
              {!cardId && <button type="button" onClick={() => { void applyPreviewToAllCards(); }} disabled={loading || !loaded || saving || applyingAll} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60">{applyingAll ? "Applying..." : "Apply all"}</button>}
              <button type="button" onClick={() => { void save(); }} disabled={loading || !loaded || saving || applyingAll} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"><Save size={17} />{saving ? "Saving..." : cardId ? "Save changes" : "Save preview"}</button>
            </footer>
          )}
        </div>
      </Content>
      {embedded && scrollable && (
        <footer className="shrink-0 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur">
          <div className="mx-auto grid max-w-4xl grid-cols-1 gap-2 min-[400px]:grid-cols-2">
            {cardId && <button type="button" onClick={() => { void restoreCompanyDefaults(); }} disabled={loading || !loaded || saving || !isCustom} className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 px-2 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"><RotateCcw size={17} />Restore defaults</button>}
            {!cardId && <button type="button" onClick={() => { void applyPreviewToAllCards(); }} disabled={loading || !loaded || saving || applyingAll} className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-blue-200 bg-blue-50 px-2 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60">{applyingAll ? "Applying..." : "Apply all"}</button>}
            <button type="button" onClick={() => { void save(); }} disabled={loading || !loaded || saving || applyingAll} className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-2 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"><Save size={17} />{saving ? "Saving..." : cardId ? "Save changes" : "Save preview"}</button>
          </div>
        </footer>
      )}
      {newTabDrawerOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-slate-950/40">
          <button type="button" aria-label="Close new tab form" onClick={() => setNewTabDrawerOpen(false)} className="absolute inset-0 h-full w-full cursor-default" />
          <aside role="dialog" aria-modal="true" aria-labelledby="new-tab-title" className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Preview tab</p>
                <h2 id="new-tab-title" className="mt-1 text-xl font-bold text-slate-950">Add a new tab</h2>
                <p className="mt-1 text-sm text-slate-500">Choose a heading and add the content fields this tab needs.</p>
              </div>
              <button type="button" aria-label="Close new tab form" onClick={() => setNewTabDrawerOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button>
            </header>
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <TextField label="Tab heading" maxLength={100} value={newTabTitle} onChange={(value) => { setNewTabTitle(value); setNewTabError(""); }} />
              <div className="border-t border-slate-100 pt-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">Content fields</h3>
                    <p className="mt-1 text-xs text-slate-500">Every field can include an optional heading, description, and image.</p>
                  </div>
                  <AddButton onClick={addNewTabField}>Add field</AddButton>
                </div>
                <div className="space-y-4">
                  {newTabFields.map((field, index) => (
                    <CustomTabFieldEditor
                      key={field.id}
                      field={field}
                      index={index}
                      onChange={(update) => updateNewTabField(field.id, update)}
                      onRemove={() => setNewTabFields((current) => current.filter((item) => item.id !== field.id))}
                      onUploadImage={(event, onChange) => { void uploadImage(event, onChange); }}
                    />
                  ))}
                </div>
              </div>
              {newTabError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{newTabError}</p>}
            </div>
            <footer className="flex justify-end gap-3 border-t border-slate-200 p-5">
              <button type="button" onClick={() => setNewTabDrawerOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={createNewTab} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><Plus size={16} />Create tab</button>
            </footer>
          </aside>
        </div>
      )}
    </div>
  );
}

function CustomTabFieldEditor({
  field,
  index,
  onChange,
  onRemove,
  onUploadImage,
}: {
  field: CompanyCustomTabField;
  index: number;
  onChange: (update: Partial<CompanyCustomTabField>) => void;
  onRemove: () => void;
  onUploadImage: (event: ChangeEvent<HTMLInputElement>, onChange: (value: string) => void) => void;
}) {
  const heading = field.type === "heading" ? field.content : field.title ?? "";
  const description = field.type === "text" ? field.content : field.description ?? "";
  const image = field.type === "image" ? field.content : field.image ?? "";

  function isFieldType(value: string): value is CompanyCustomTabField["type"] {
    return value === "heading" || value === "text" || value === "image" || value === "service";
  }

  function updateHeading(value: string) {
    onChange(field.type === "heading" ? { content: value } : { title: value });
  }

  function updateDescription(value: string) {
    onChange(field.type === "text" ? { content: value } : { description: value });
  }

  function updateImage(value: string) {
    onChange(field.type === "image" ? { content: value } : { image: value });
  }

  return (
    <article
      id={`preview-entry-${field.id}`}
      tabIndex={-1}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <div className="flex items-end gap-3">
        <label className="block min-w-0 flex-1">
          <span className="mb-2 block text-sm font-semibold text-slate-700">Field {index + 1} type</span>
          <select
            value={field.type}
            onChange={(event) => {
              if (isFieldType(event.target.value)) {
                onChange({ type: event.target.value, content: "", title: "", href: "", description: "", image: "" });
              }
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="heading">Heading</option>
            <option value="text">Text</option>
            <option value="image">Image</option>
            <option value="service">Service card</option>
          </select>
        </label>
        <RemoveButton label={`Remove field ${index + 1}`} onClick={onRemove} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Heading (optional)" maxLength={200} value={heading} onChange={updateHeading} />
        {field.type === "service" && (
          <TextField label="Link URL (optional)" maxLength={2048} value={field.href ?? ""} onChange={(value) => onChange({ href: value })} />
        )}
      </div>
      <TextArea label="Description (optional)" value={description} onChange={updateDescription} />
      <ImageEditor
        label="Image (optional)"
        value={image}
        onChange={updateImage}
        onUpload={(event) => onUploadImage(event, updateImage)}
      />
    </article>
  );
}

function TextField({ label, value, onChange, maxLength = 200 }: { label: string; value: string; onChange: (value: string) => void; maxLength?: number }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-2 block text-sm font-semibold text-slate-700">{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
    </label>
  );
}

function TextArea({ label, value, onChange, maxLength = 10_000 }: { label: string; value: string; onChange: (value: string) => void; maxLength?: number }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-700">{label}</span>
      <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={4} maxLength={maxLength} className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
    </label>
  );
}

function SectionHeading({
  title,
  description,
  className = "",
}: {
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
    </div>
  );
}

function AddButton({ children, onClick }: { children: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100"><Plus size={16} />{children}</button>;
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-100 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>;
}
