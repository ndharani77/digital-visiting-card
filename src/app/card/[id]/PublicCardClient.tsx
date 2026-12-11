"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { Globe, LoaderCircle, Mail, MapPin, Phone, Linkedin, MessageCircle, Share2, Facebook, Link2, UserPlus, X, Pencil } from "lucide-react";
import VisitingCardFace from "@/components/VisitingCardFace";
import CountryCallingCodePicker from "@/components/CountryCallingCodePicker";
import type { VisitingCard } from "@/lib/types";
import { getCardPreviewPath, getCardQrPath, getCardQrUrl } from "@/lib/card-slug";
import { createVCard } from "@/lib/vcard";
import { normalizeWhatsAppNumber, validateCardFields, type CardFieldErrors } from "@/lib/card-validation";
import { countryCodes, countryFlag, splitInternationalPhoneNumber } from "@/lib/country-calling-codes";
import {
  isCompanyPreviewSettings,
  mergeCardPreviewWithCompanyDefaults,
  type CompanyPreviewSettings,
} from "@/lib/company-content";
import { DEFAULT_COMPANY_THEME, normalizeCompanyTheme, type CompanyTheme } from "@/lib/company-theme";

const QRCodeDownloads = dynamic(() => import("@/components/QRCodeDownloads"), { ssr: false });
const CompanyProfile = dynamic(() => import("@/components/CompanyProfile"), { ssr: false });

type CompanyBranding = { companyName: string; logoData: string };
type CompanyLocation = { id: string; name: string; officeLocation: string };
type CardHolderEditValues = {
  fullName: string;
  designation: string;
  countryCode: string;
  mobile: string;
  whatsappCountryCode: string;
  whatsappMobile: string;
  email: string;
  address: string;
  linkedin: string;
  linkedinName: string;
};

const inlineEditFieldClassName = "h-8 min-w-0 rounded-md border border-transparent border-b border-b-transparent bg-transparent px-0 text-sm text-slate-800 shadow-none outline-none transition-colors placeholder:text-slate-400 hover:text-blue-800 focus:border-b-blue-600 focus:bg-blue-50/30 focus:ring-0";

type InitialCompany = {
  companyName: string;
  logoData: string;
  locations: CompanyLocation[];
  preview: CompanyPreviewSettings;
  theme: CompanyTheme;
};

export default function PublicCardClient({
  initialCard,
  initialCompany,
  initialError,
  initialIsQrVisit,
  initialIsViewOnly,
}: {
  initialCard: VisitingCard | null;
  initialCompany: InitialCompany | null;
  initialError: string;
  initialIsQrVisit: boolean;
  initialIsViewOnly: boolean;
}) {
  const [card, setCard] = useState<VisitingCard | null>(initialCard);
  const viewTrackedFor = useRef("");
  const [companyPreview, setCompanyPreview] = useState<CompanyPreviewSettings | null>(
    initialCompany ? mergeCardPreviewWithCompanyDefaults(initialCompany.preview, initialCard?.preview) : null,
  );
  const companyBranding = initialCompany
    ? { companyName: initialCompany.companyName, logoData: initialCompany.logoData }
    : null;
  const companyLocations = initialCompany?.locations ?? [];
  const companyTheme = initialCompany
    ? normalizeCompanyTheme(initialCompany.theme)
    : DEFAULT_COMPANY_THEME;
  const [canEditCard, setCanEditCard] = useState(false);
  const [isCardPreviewCustom, setIsCardPreviewCustom] = useState(false);
  const [cardEditValues, setCardEditValues] = useState<CardHolderEditValues | null>(null);
  const [cardEditErrors, setCardEditErrors] = useState<CardFieldErrors>({});
  const [cardEditError, setCardEditError] = useState("");
  const [savingCardDetails, setSavingCardDetails] = useState(false);
  const [countryCodePickerOpen, setCountryCodePickerOpen] = useState(false);
  const [countryCodeSearch, setCountryCodeSearch] = useState("");
  const countryCodePickerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(initialError);
  const [qrUrl, setQrUrl] = useState("");
  const isQrVisit = initialIsQrVisit;
  const isViewOnly = initialIsViewOnly;
  const isPublicCardView = isQrVisit || isViewOnly;
  const [isEmbeddedPreview, setIsEmbeddedPreview] = useState(false);
  const canEditInCurrentView = canEditCard && (!isViewOnly || isEmbeddedPreview);
  const [contactError, setContactError] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [shareOptionsOpen, setShareOptionsOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [loadCompanyProfile, setLoadCompanyProfile] = useState(false);
  const companyProfileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!countryCodePickerOpen) return;

    function closePicker(event: PointerEvent) {
      if (event.target instanceof Node && !countryCodePickerRef.current?.contains(event.target)) {
        setCountryCodePickerOpen(false);
        setCountryCodeSearch("");
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCountryCodePickerOpen(false);
        setCountryCodeSearch("");
      }
    }

    document.addEventListener("pointerdown", closePicker);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closePicker);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [countryCodePickerOpen]);

  useEffect(() => {
    if (!isPublicCardView || loadCompanyProfile) return;
    const section = companyProfileRef.current;
    if (!section) return;
    if (!("IntersectionObserver" in window)) {
      setLoadCompanyProfile(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setLoadCompanyProfile(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, [isPublicCardView, loadCompanyProfile]);

  useEffect(() => {
    setIsEmbeddedPreview(window.parent !== window);
  }, []);

  useEffect(() => {
    if (!isEmbeddedPreview) return;
    const previousRootOverflow = document.documentElement.style.overflowY;
    const previousBodyOverflow = document.body.style.overflowY;
    document.documentElement.style.overflowY = "hidden";
    document.body.style.overflowY = "hidden";
    return () => {
      document.documentElement.style.overflowY = previousRootOverflow;
      document.body.style.overflowY = previousBodyOverflow;
    };
  }, [isEmbeddedPreview]);

  useEffect(() => {
    if (!card || !isQrVisit || window.location.pathname + window.location.search === getCardQrPath(card)) return;
    window.history.replaceState(window.history.state, "", getCardQrPath(card));
  }, [card, isQrVisit]);

  useEffect(() => {
    if (!card || isViewOnly || window.parent !== window || viewTrackedFor.current === card.id) return;
    viewTrackedFor.current = card.id;

    async function recordView() {
      try {
        const response = await fetch(`/api/public/cards/${encodeURIComponent(card.id)}/view`, { method: "POST" });
        if (!response.ok) throw new Error(`Unable to record card view (HTTP ${response.status}).`);
      } catch (viewError) {
        console.error("Unable to record public visiting card view:", viewError);
      }
    }

    void recordView();
  }, [card, isViewOnly]);

  useEffect(() => {
    const previewCardId = card?.id ?? "";
    if (!previewCardId || (!isQrVisit && !isEmbeddedPreview)) return;
    let cancelled = false;
    async function checkCardPreviewAccess() {
      try {
        const response = await fetch(`/api/cards/${encodeURIComponent(previewCardId)}/preview`);
        if (response.status === 401 || response.status === 403 || response.status === 404) return;
        const result: unknown = await response.json();
        if (!response.ok) {
          const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
            ? result.message
            : "Unable to verify preview editing access.";
          throw new Error(message);
        }
        if (!result || typeof result !== "object" || !("preview" in result) ||
            !isCompanyPreviewSettings(result.preview) ||
            !("isCustom" in result) || typeof result.isCustom !== "boolean") {
          throw new Error("Card preview access response is invalid.");
        }
        if (!cancelled) {
          setCanEditCard(true);
          setCompanyPreview(result.preview);
          setIsCardPreviewCustom(result.isCustom);
        }
      } catch (accessError) {
        if (!cancelled) console.error("Unable to verify card editing access.", accessError);
      }
    }
    void checkCardPreviewAccess();
    return () => { cancelled = true; };
  }, [card?.id, isEmbeddedPreview, isQrVisit]);

  useEffect(() => {
    if (!card || isQrVisit !== true || !isEmbeddedPreview) return;
    window.parent.postMessage(
      { type: "card-preview-ready", cardId: card.id },
      window.location.origin,
    );
  }, [card, isEmbeddedPreview, isQrVisit]);

  useEffect(() => {
    document.documentElement.dataset.companyTheme = companyTheme;
    return () => { document.documentElement.dataset.companyTheme = DEFAULT_COMPANY_THEME; };
  }, [companyTheme]);

  async function shareCard() {
    if (!card?.isActive || !qrUrl) return;
    const shareData = {
      title: `${card.fullName} | Digital Visiting Card`,
      text: `Contact ${card.fullName}`,
      url: qrUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(qrUrl);
        window.alert("Card link copied.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setContactError(err instanceof Error ? err.message : "Unable to share this card.");
    }
  }

  async function copyCardLink() {
    if (!card?.isActive || !qrUrl) return;
    try {
      await navigator.clipboard.writeText(qrUrl);
      setShareMessage("Card link copied.");
    } catch (err) {
      setShareMessage(err instanceof Error ? "Unable to copy the card link in this browser." : "Unable to copy the card link.");
    }
  }

  async function addToContacts() {
    if (!card?.isActive) return;
    setContactError("");
    setContactMessage("");
    if (!window.confirm(`Continue to add ${card.fullName} to your contacts? Choose Contacts in the next screen, then tap Save or Done.`)) return;

    const fileName = `${card.fullName.replace(/[^a-z0-9-_]/gi, "_") || "contact"}.vcf`;
    const contactFile = new File([createVCard(card)], fileName, { type: "text/vcard" });
    if (!navigator.canShare?.({ files: [contactFile] })) {
      setContactMessage("Opening the contact file. Choose Contacts, then tap Save or Done to finish.");
      window.location.assign(`/api/public/cards/${encodeURIComponent(card.id)}/vcf`);
      return;
    }

    try {
      await navigator.share({ files: [contactFile], title: card.fullName });
      setContactMessage("If you chose Contacts, tap Save or Done there to finish adding this contact.");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setContactError(err instanceof Error ? err.message : "Unable to open the contact-saving menu.");
    }
  }

  async function saveCardHolderDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!card || !cardEditValues || savingCardDetails) return;

    const { whatsappCountryCode, whatsappMobile, ...cardDetails } = cardEditValues;
    const whatsappNumber = whatsappMobile.trim()
      ? normalizeWhatsAppNumber(`${whatsappCountryCode}${whatsappMobile}`)
      : "";
    const payload: Record<string, unknown> = {
      ...cardDetails,
      whatsappNumber,
      company: card.company,
      website: card.website,
    };
    if (card.logoData) payload.logoData = card.logoData;
    const validationErrors = validateCardFields(payload);
    setCardEditErrors(validationErrors);
    setCardEditError("");
    if (Object.keys(validationErrors).length > 0) return;

    setSavingCardDetails(true);
    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
          ? result.message
          : "Unable to update card-holder details.";
        throw new Error(message);
      }

      const publicSlug = result && typeof result === "object" && "publicSlug" in result && typeof result.publicSlug === "string"
        ? result.publicSlug
        : card.publicSlug;
      const updatedCard: VisitingCard = {
        ...card,
        ...cardDetails,
        whatsappNumber,
        publicSlug,
      };
      setCard(updatedCard);
      const updatedQrPath = getCardQrPath(updatedCard);
      setQrUrl(getCardQrUrl(updatedCard, window.location.origin));
      window.history.replaceState(
        window.history.state,
        "",
        isViewOnly ? getCardPreviewPath(updatedCard) : updatedQrPath,
      );
      if (window.parent !== window) {
        window.parent.postMessage(
          { type: "card-preview-card-updated", cardId: updatedCard.id, publicSlug },
          window.location.origin,
        );
      }
      setCardEditValues(null);
      setCountryCodePickerOpen(false);
      setCountryCodeSearch("");
    } catch (err) {
      setCardEditError(err instanceof Error ? err.message : "Unable to update card-holder details.");
    } finally {
      setSavingCardDetails(false);
    }
  }

  if (error) return <main className="flex min-h-screen items-center justify-center p-6"><div className="rounded-2xl bg-white p-8 text-center shadow"><h1 className="text-xl font-bold">Card unavailable</h1><p className="mt-2 text-sm text-slate-500">{error}</p></div></main>;
  if (!card) return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading digital visiting card...</main>;
  if (isPublicCardView && (!companyPreview || !companyBranding)) return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading digital visiting card...</main>;
  const formattedMobile = card.mobile.replace(/^(\d{5})(\d{5})$/, "$1 $2");
  const phoneNumber = `${card.countryCode || "+91"} ${formattedMobile}`;
  const phoneHref = `${card.countryCode || "+91"}${card.mobile}`;
  const whatsappNumber = (card.whatsappNumber?.trim()
    ? normalizeWhatsAppNumber(card.whatsappNumber)
    : phoneHref).replace(/\D/g, "");
  const activeCountryCode = cardEditValues?.countryCode || "";
  const selectedCountry = countryCodes.find(({ code }) => code === activeCountryCode);
  const isCustomCountryCode = Boolean(activeCountryCode) && !selectedCountry;
  const activeWhatsAppCountryCode = cardEditValues?.whatsappCountryCode || "";
  const selectedWhatsAppCountry = countryCodes.find(({ code }) => code === activeWhatsAppCountryCode);
  const isCustomWhatsAppCountryCode = !selectedWhatsAppCountry;
  const filteredCountryCodes = countryCodes.filter(({ country, iso, code }) =>
    `${country} ${iso} ${code}`.toLowerCase().includes(countryCodeSearch.trim().toLowerCase())
  );
  function updateWhatsAppEdit(values: Partial<Pick<CardHolderEditValues, "whatsappCountryCode" | "whatsappMobile">>) {
    setCardEditValues((current) => current ? { ...current, ...values } : current);
    setCardEditErrors((current) => ({ ...current, whatsappNumber: undefined }));
  }

  function toggleCardHolderEdit() {
    if (savingCardDetails) return;
    if (cardEditValues) {
      setCardEditValues(null);
      setCountryCodePickerOpen(false);
      setCountryCodeSearch("");
      setCardEditErrors({});
      setCardEditError("");
      return;
    }
    const whatsappPhone = splitInternationalPhoneNumber(card.whatsappNumber || "", card.countryCode || "+91");
    setCardEditValues({
      fullName: card.fullName,
      designation: card.designation,
      countryCode: card.countryCode || "+91",
      mobile: card.mobile,
      whatsappCountryCode: whatsappPhone.countryCode,
      whatsappMobile: whatsappPhone.mobile,
      email: card.email,
      address: card.address,
      linkedin: card.linkedin,
      linkedinName: card.linkedinName || "",
    });
    setCardEditErrors({});
    setCardEditError("");
  }
  return (
    <main className={isPublicCardView ? `public-card-page ${isEmbeddedPreview ? "" : "min-h-screen"} bg-[#f3f6fa] px-3 pb-6 pt-2` : "min-h-screen bg-slate-50 px-4 py-12"}>
      <div className={`public-card-page-content mx-auto ${isPublicCardView ? "max-w-[430px]" : "max-w-xl"}`}>
        {isPublicCardView ? (
          <section className="pdf-export-page public-card-cover-pdf relative mx-auto max-w-[430px] overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.08)]">
            <svg aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-[100px] w-[56%]" viewBox="0 0 240 112" preserveAspectRatio="none">
              <path d="M0 0h240v112C184 53 103 10 0 0Z" fill="var(--company-brand-color)" />
              <path d="M0 0C103 10 184 53 240 112" fill="none" stroke="#d8e6f2" strokeWidth="3" />
              <path d="M86 0C155 17 207 57 240 101" fill="none" stroke="#a9c5df" strokeWidth="2" />
            </svg>
            {card.isActive && canEditInCurrentView && (
              <button
                type="button"
                aria-label={cardEditValues ? "Cancel card edits" : "Edit card"}
                title={cardEditValues ? "Cancel edits" : "Edit card"}
                aria-expanded={Boolean(cardEditValues)}
                aria-controls="card-holder-edit-form"
                disabled={savingCardDetails}
                onClick={toggleCardHolderEdit}
                className="absolute right-1 top-1 z-20 inline-flex h-7 items-center justify-center gap-1 rounded-full border border-slate-200 bg-white/95 px-2 text-xs font-semibold text-slate-800 shadow-md transition hover:bg-blue-50 hover:text-blue-800 disabled:cursor-wait disabled:opacity-60"
              >
                {cardEditValues ? <X size={14} aria-hidden="true" /> : <Pencil size={14} aria-hidden="true" />}
                {cardEditValues ? "Cancel" : "Edit"}
              </button>
            )}
            <header className="relative z-10 px-5 pt-5">
              <img src={card.logoData || companyBranding?.logoData || "/brihaspathi-brand.webp"} alt={companyBranding?.companyName || "Company"} className="h-10 w-[150px] max-w-full object-contain object-left" />
            </header>

            <div className="relative z-10 mt-10 px-5">
              <div className="w-full max-w-[320px]">
                {cardEditValues ? (
                  <input
                    aria-label="Full name"
                    placeholder="Full name"
                    value={cardEditValues.fullName}
                    onChange={(event) => setCardEditValues((current) => current ? { ...current, fullName: event.target.value } : current)}
                    className={`${inlineEditFieldClassName} h-9 w-full text-xl font-bold leading-tight tracking-tight text-[var(--company-brand-dark)]`}
                  />
                ) : <h1 className="break-words text-xl font-bold leading-tight tracking-tight text-[var(--company-brand-dark)]">{card.fullName}</h1>}
                <div className="mt-2 h-[2px] w-full rounded-full bg-gradient-to-r from-[var(--company-brand-light)] via-[var(--company-brand-color)] to-[var(--company-brand-dark)] shadow-[0_0_6px_rgba(45,131,197,0.55)]" />
              </div>
              {cardEditValues ? (
                <input
                  aria-label="Designation"
                  placeholder="Designation"
                  value={cardEditValues.designation}
                  onChange={(event) => setCardEditValues((current) => current ? { ...current, designation: event.target.value } : current)}
                  className={`${inlineEditFieldClassName} mt-2 w-full max-w-[320px] text-slate-600`}
                />
              ) : <p className="mt-2 text-sm leading-5 text-slate-600">{card.designation}</p>}
            </div>

            <div className="relative z-10 space-y-3 px-5 pb-1 pt-6 text-[var(--company-brand-dark)]">
              {cardEditValues ? (
                <div className="flex items-start gap-3">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><Phone size={15} /></span>
                  <span className="mt-1 w-px self-stretch bg-slate-200" />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="space-y-1">
                      <label htmlFor="card-mobile" className="block text-xs font-semibold text-slate-600">Phone number</label>
                      <div className="flex min-w-0 items-center rounded-lg border border-slate-200 bg-white px-2 transition-colors focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10">
                        <div ref={countryCodePickerRef} className="relative shrink-0">
                          <button
                            type="button"
                            aria-label="Choose country calling code"
                            aria-haspopup="listbox"
                            aria-expanded={countryCodePickerOpen}
                            onClick={() => {
                              setCountryCodePickerOpen((open) => !open);
                              setCountryCodeSearch("");
                            }}
                            className="inline-flex h-9 min-w-[4.5rem] items-center justify-start gap-1 rounded-md px-0 text-xs text-slate-700 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                          >
                            <span aria-hidden="true">{selectedCountry ? countryFlag(selectedCountry.iso) : "🌐"}</span>
                            <span>{selectedCountry?.code || "Other"}</span>
                            <span aria-hidden="true" className="text-[10px] text-slate-500">▾</span>
                          </button>
                          {countryCodePickerOpen && (
                            <div className="absolute left-0 top-full z-[60] mt-1 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xl">
                              <input
                                autoFocus
                                aria-label="Search countries"
                                value={countryCodeSearch}
                                onChange={(event) => setCountryCodeSearch(event.target.value)}
                                placeholder="Search country or code"
                                className="h-10 w-full border-0 border-b border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-0"
                              />
                              <div role="listbox" aria-label="Countries" className="max-h-52 overflow-y-auto p-1">
                                {filteredCountryCodes.map(({ country, iso, code }) => (
                                  <button
                                    key={`${iso}-${code}`}
                                    type="button"
                                    role="option"
                                    aria-selected={code === activeCountryCode}
                                    onClick={() => {
                                      setCardEditValues((current) => current ? {
                                        ...current,
                                        countryCode: code,
                                        ...(current.whatsappMobile ? {} : { whatsappCountryCode: code }),
                                      } : current);
                                      setCountryCodePickerOpen(false);
                                      setCountryCodeSearch("");
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100"
                                  >
                                    <span aria-hidden="true">{countryFlag(iso)}</span>
                                    <span className="min-w-0 flex-1 truncate">{country}</span>
                                    <span className="text-slate-500">{code}</span>
                                  </button>
                                ))}
                                {filteredCountryCodes.length === 0 && <p className="px-3 py-4 text-sm text-slate-500">No matching countries.</p>}
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isCustomCountryCode}
                                  onClick={() => {
                                    setCardEditValues((current) => current ? {
                                      ...current,
                                      countryCode: "",
                                      ...(current.whatsappMobile ? {} : { whatsappCountryCode: "" }),
                                    } : current);
                                    setCountryCodePickerOpen(false);
                                    setCountryCodeSearch("");
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100"
                                >
                                  <span aria-hidden="true">🌐</span>
                                  <span className="flex-1">Other country code</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                        {isCustomCountryCode || cardEditValues.countryCode === "" ? (
                          <input
                            aria-label="Custom country calling code"
                            inputMode="tel"
                            maxLength={4}
                            placeholder="+358"
                            value={cardEditValues.countryCode}
                            onChange={(event) => setCardEditValues((current) => current ? {
                              ...current,
                              countryCode: event.target.value,
                              ...(current.whatsappMobile ? {} : { whatsappCountryCode: event.target.value }),
                            } : current)}
                            className="h-9 w-[4.5rem] shrink-0 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                          />
                        ) : null}
                        <span className="mx-2 h-5 w-px shrink-0 bg-slate-200" />
                        <input
                          id="card-mobile"
                          type="tel"
                          inputMode="tel"
                          placeholder="Phone number"
                          value={cardEditValues.mobile}
                          onChange={(event) => setCardEditValues((current) => current ? { ...current, mobile: event.target.value } : current)}
                          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="card-whatsapp-number" className="block text-xs font-semibold text-slate-600">WhatsApp number <span className="font-normal text-slate-400">(optional)</span></label>
                      <div className="flex min-w-0 items-center rounded-lg border border-slate-200 bg-white px-2 transition-colors focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10">
                        <CountryCallingCodePicker
                          label="WhatsApp"
                          value={activeWhatsAppCountryCode}
                          onChange={(value) => updateWhatsAppEdit({ whatsappCountryCode: value })}
                          variant="inline"
                        />
                        {isCustomWhatsAppCountryCode && (
                          <input
                            aria-label="Custom WhatsApp country calling code"
                            aria-invalid={Boolean(cardEditErrors.whatsappNumber)}
                            aria-describedby={cardEditErrors.whatsappNumber ? "whatsapp-number-error" : undefined}
                            inputMode="tel"
                            maxLength={4}
                            placeholder="+358"
                            value={activeWhatsAppCountryCode}
                            onChange={(event) => updateWhatsAppEdit({
                              whatsappCountryCode: event.target.value.replace(/[^\d+]/g, "").slice(0, 4),
                            })}
                            className="h-9 w-[4.5rem] shrink-0 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                          />
                        )}
                        <span className="mx-2 h-5 w-px shrink-0 bg-slate-200" />
                        <input
                          id="card-whatsapp-number"
                          aria-label="WhatsApp number (optional)"
                          aria-invalid={Boolean(cardEditErrors.whatsappNumber)}
                          aria-describedby={cardEditErrors.whatsappNumber ? "whatsapp-number-error" : undefined}
                          type="tel"
                          inputMode="tel"
                          maxLength={15}
                          placeholder="Enter WhatsApp number"
                          value={cardEditValues.whatsappMobile}
                          onChange={(event) => updateWhatsAppEdit({
                            whatsappMobile: event.target.value.replace(/\D/g, "").slice(0, 15),
                          })}
                          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                        />
                      </div>
                      {cardEditErrors.whatsappNumber
                        ? <p id="whatsapp-number-error" role="alert" className="text-xs leading-4 text-red-600">{cardEditErrors.whatsappNumber}</p>
                        : <p className="text-xs leading-4 text-slate-500">Leave blank to use the phone number.</p>}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><Phone size={15} /></span>
                  <span className="h-7 w-px shrink-0 bg-slate-300" />
                  {card.isActive
                    ? <a href={`tel:${phoneHref}`} className="min-w-0 break-all text-sm font-bold hover:underline">{phoneNumber}</a>
                    : <span aria-disabled="true" className="min-w-0 break-all text-sm font-bold">{phoneNumber}</span>}
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><Mail size={15} /></span>
                <span className="h-7 w-px shrink-0 bg-slate-300" />
                {cardEditValues ? (
                  <input aria-label="Email" placeholder="Email address" type="email" value={cardEditValues.email} onChange={(event) => setCardEditValues((current) => current ? { ...current, email: event.target.value } : current)} className={`${inlineEditFieldClassName} w-full`} />
                ) : card.isActive
                  ? <a href={`mailto:${card.email}`} className="min-w-0 break-all text-sm font-bold hover:underline">{card.email}</a>
                  : <span aria-disabled="true" className="min-w-0 break-all text-sm font-bold">{card.email}</span>}
              </div>
              {(card.address || cardEditValues) && <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><MapPin size={15} /></span>
                <span className="mt-0.5 min-h-7 w-px shrink-0 self-stretch bg-slate-300" />
                {cardEditValues ? (
                  <div className="min-w-0 flex-1 space-y-2">
                    {companyLocations.length > 0 && (
                      <select
                        aria-label="Choose office location"
                        value={companyLocations.find((location) => location.officeLocation === cardEditValues.address)?.id || ""}
                        onChange={(event) => {
                          const location = companyLocations.find((item) => item.id === event.target.value);
                          setCardEditValues((current) => current ? { ...current, address: location?.officeLocation || "" } : current);
                        }}
                        className={`${inlineEditFieldClassName} h-9 w-full`}
                      >
                        <option value="">Choose a location</option>
                        {companyLocations.map((location) => (
                          <option key={location.id} value={location.id}>{location.name}</option>
                        ))}
                      </select>
                    )}
                    <textarea aria-label="Address" placeholder="Office address" value={cardEditValues.address} onChange={(event) => setCardEditValues((current) => current ? { ...current, address: event.target.value } : current)} className={`${inlineEditFieldClassName} h-auto min-h-16 w-full resize-none py-2 leading-[1.4]`} />
                  </div>
                ) : card.isActive
                  ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(card.address)}`} target="_blank" rel="noopener noreferrer" className="min-w-0 whitespace-pre-line text-sm leading-[1.4] hover:underline">{card.address}</a>
                  : <span aria-disabled="true" className="min-w-0 whitespace-pre-line text-sm leading-[1.4]">{card.address}</span>}
              </div>}
              {card.website && <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><Globe size={15} /></span>
                <span className="h-7 w-px shrink-0 bg-slate-300" />
                {card.isActive
                  ? <a href={card.website} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all text-sm hover:underline">{card.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</a>
                  : <span aria-disabled="true" className="min-w-0 break-all text-sm">{card.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</span>}
              </div>}
              {(card.linkedin || cardEditValues) && <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><Linkedin size={15} /></span>
                <span className="h-7 w-px shrink-0 bg-slate-300" />
                {cardEditValues ? (
                  <div className="min-w-0 flex-1 space-y-2">
                    <input aria-label="LinkedIn profile URL" placeholder="LinkedIn profile URL" value={cardEditValues.linkedin} onChange={(event) => setCardEditValues((current) => current ? { ...current, linkedin: event.target.value } : current)} className={`${inlineEditFieldClassName} w-full`} />
                    <input aria-label="LinkedIn display name" placeholder="LinkedIn display name" value={cardEditValues.linkedinName} onChange={(event) => setCardEditValues((current) => current ? { ...current, linkedinName: event.target.value } : current)} className={`${inlineEditFieldClassName} w-full`} />
                  </div>
                ) : card.isActive
                  ? <a href={card.linkedin} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all text-sm hover:underline">{card.linkedinName?.trim() || card.fullName}</a>
                  : <span aria-disabled="true" className="min-w-0 break-all text-sm">{card.linkedinName?.trim() || card.fullName}</span>}
              </div>}
            </div>

            <div className="relative z-10 mx-5 mt-5 border-t border-slate-200">
              <div className="card-contact-actions grid grid-cols-5 gap-y-4 py-4">
                {card.isActive ? <a aria-label={companyPreview?.labels.call} href={`tel:${phoneHref}`} className="company-brand-hover flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><Phone size={18} /></span>{companyPreview?.labels.call}
                </a> : <span aria-disabled="true" className="flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><Phone size={18} /></span>{companyPreview?.labels.call}
                </span>}
                <button aria-label={companyPreview?.labels.addContact} title={companyPreview?.labels.addContact} type="button" onClick={addToContacts} disabled={!card.isActive} className="company-brand-hover flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><UserPlus size={18} /></span><span className="whitespace-nowrap">{companyPreview?.labels.addContact}</span>
                </button>
                {card.isActive ? <a aria-label={companyPreview?.labels.whatsapp} href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(companyPreview?.whatsappMessage.replace(/\{name\}/gi, card.fullName) || "")}`} target="_blank" rel="noreferrer" className="company-brand-hover flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><MessageCircle size={18} /></span>{companyPreview?.labels.whatsapp}
                </a> : <span aria-disabled="true" className="flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><MessageCircle size={18} /></span>{companyPreview?.labels.whatsapp}
                </span>}
                {card.isActive ? <a aria-label={companyPreview?.labels.email} href={`mailto:${card.email}`} className="company-brand-hover flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><Mail size={18} /></span>{companyPreview?.labels.email}
                </a> : <span aria-disabled="true" className="flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><Mail size={18} /></span>{companyPreview?.labels.email}
                </span>}
                <button aria-label={companyPreview?.labels.share} type="button" disabled={!card.isActive} onClick={() => { setShareOptionsOpen(true); setShareMessage(""); }} className="company-brand-hover flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-[11px] font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
                  <span className="company-brand-text flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><Share2 size={18} /></span>{companyPreview?.labels.share}
                </button>
              </div>
              {card.isActive && contactError && <p role="alert" className="card-action-feedback mb-3 text-center text-sm text-red-600">{contactError}</p>}
              {card.isActive && contactMessage && <p role="status" className="card-action-feedback mb-3 text-center text-sm text-slate-600">{contactMessage}</p>}
            </div>
            {cardEditValues && (
              <div className="relative z-10 mx-5 mt-1 border-t border-slate-200 pt-4">
                {cardEditError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{cardEditError}</p>}
                {Object.values(cardEditErrors).some(Boolean) && (
                  <p role="alert" className="mb-3 text-sm text-red-600">Check the highlighted card details before saving.</p>
                )}
                <form
                  id="card-holder-edit-form"
                  noValidate
                  onSubmit={(event) => { void saveCardHolderDetails(event); }}
                  className="flex items-center justify-end gap-2"
                >
                  <button type="submit" disabled={savingCardDetails} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">
                    {savingCardDetails && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                    {savingCardDetails ? "Saving..." : "Save changes"}
                  </button>
                </form>
              </div>
            )}
          </section>
        ) : (
          <VisitingCardFace {...card} />
        )}

        {!isPublicCardView && <QRCodeDownloads name={card.fullName} value={qrUrl} />}
        {isPublicCardView && companyPreview && (
          <div ref={companyProfileRef}>
            {loadCompanyProfile ? (
              <CompanyProfile
                recipientEmail={card.email}
                preview={companyPreview}
                isActive={card.isActive}
                cardId={card.id}
                canEditPreview={canEditInCurrentView}
                isCustomPreview={isCardPreviewCustom}
                onPreviewSaved={(updatedPreview, isCustom) => {
                  setCompanyPreview(updatedPreview);
                  setIsCardPreviewCustom(isCustom);
                }}
              />
            ) : (
              <div aria-hidden="true" className="mt-8 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="h-4 w-28 rounded bg-slate-200" />
                <div className="mt-4 h-6 w-56 max-w-full rounded bg-slate-200" />
                <div className="mt-3 h-16 rounded bg-slate-100" />
              </div>
            )}
          </div>
        )}

        {card.isActive && shareOptionsOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShareOptionsOpen(false);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="share-dialog-title" className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="share-dialog-title" className="text-lg font-bold text-slate-900">{companyPreview?.labels.shareDialogTitle ?? "Share this contact"}</h2>
                <p className="mt-1 text-sm text-slate-500">{card.fullName}</p>
              </div>
              <button type="button" onClick={() => setShareOptionsOpen(false)} aria-label="Close share options" className="rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100">Close</button>
            </div>
            <div className="grid max-h-[55vh] grid-cols-3 gap-3 overflow-y-auto">
              <a href={`https://wa.me/?text=${encodeURIComponent(`Here's ${card.fullName}'s digital visiting card:\n${qrUrl}`)}`} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 rounded-xl p-3 text-sm text-slate-700 hover:bg-green-50">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white"><MessageCircle size={23} /></span>WhatsApp
              </a>
              <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(qrUrl)}`} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 rounded-xl p-3 text-sm text-slate-700 hover:bg-blue-50">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1877F2] text-white"><Facebook size={23} /></span>Facebook
              </a>
              <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(qrUrl)}&text=${encodeURIComponent(`Contact ${card.fullName}`)}`} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 rounded-xl p-3 text-sm text-slate-700 hover:bg-slate-100">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black text-white"><X size={23} /></span>X
              </a>
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(qrUrl)}`} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-2 rounded-xl p-3 text-sm text-slate-700 hover:bg-blue-50">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0A66C2] text-white"><Linkedin size={23} /></span>LinkedIn
              </a>
              <a href={`mailto:?subject=${encodeURIComponent(`${card.fullName} | Digital Visiting Card`)}&body=${encodeURIComponent(qrUrl)}`} className="flex flex-col items-center gap-2 rounded-xl p-3 text-sm text-slate-700 hover:bg-slate-100">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-700 text-white"><Mail size={23} /></span>Email
              </a>
              <button type="button" onClick={copyCardLink} className="flex flex-col items-center gap-2 rounded-xl p-3 text-sm text-slate-700 hover:bg-slate-100">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-800"><Link2 size={23} /></span>Copy link
              </button>
            </div>
            {shareMessage && <p role="status" className="mt-4 text-center text-sm text-slate-600">{shareMessage}</p>}
            <button type="button" onClick={shareCard} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <Share2 size={17} /> More sharing options
            </button>
          </section>
        </div>}

        {(isPublicCardView ? companyPreview?.labels.footer : "Digital contact card · Powered by Card Reader") && (
          <p className={`${isPublicCardView ? "public-card-page-footer" : ""} mt-5 text-center text-xs text-slate-400`}>{isPublicCardView ? companyPreview?.labels.footer : "Digital contact card · Powered by Card Reader"}</p>
        )}
      </div>
    </main>
  );
}
