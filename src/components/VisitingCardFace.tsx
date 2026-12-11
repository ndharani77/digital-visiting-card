import Image from "next/image";
import { Globe, Linkedin, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { VisitingCard } from "@/lib/types";
import { DEFAULT_CARD_ACCENT, DEFAULT_COMPANY_LOGO } from "@/lib/card-defaults";
import type { CompanyLocation } from "@/lib/company-settings";
import { splitInternationalPhoneNumber } from "@/lib/country-calling-codes";

type VisitingCardFaceProps = Pick<
  VisitingCard,
  | "fullName"
  | "designation"
  | "company"
  | "countryCode"
  | "mobile"
  | "whatsappNumber"
  | "email"
  | "address"
  | "website"
  | "linkedin"
  | "linkedinName"
  | "logoData"
  | "accentColor"
> & {
  showPlaceholders?: boolean;
  onFieldChange?: (field: "fullName" | "designation" | "mobile" | "whatsappNumber" | "email" | "address" | "linkedin", value: string) => void;
  showWhatsAppEditor?: boolean;
  locations?: CompanyLocation[];
  selectedLocationId?: string;
  onLocationChange?: (location: CompanyLocation) => void;
};

export default function VisitingCardFace({
  fullName,
  designation,
  company,
  countryCode,
  mobile,
  whatsappNumber,
  email,
  address,
  website,
  linkedin,
  linkedinName,
  logoData,
  accentColor,
  showPlaceholders = false,
  onFieldChange,
  showWhatsAppEditor = true,
  locations = [],
  selectedLocationId = "",
  onLocationChange,
}: VisitingCardFaceProps) {
  const accent = accentColor || DEFAULT_CARD_ACCENT;
  const whatsappPhone = splitInternationalPhoneNumber(whatsappNumber || "", countryCode || "+91");
  const whatsappDisplay = whatsappPhone.mobile
    ? `${whatsappPhone.countryCode} ${whatsappPhone.mobile}`
    : "";
  const rows = [
    {
      field: "mobile" as const,
      Icon: Phone,
      value: mobile,
      displayValue: mobile ? `${countryCode || "+91"} ${mobile}` : (showPlaceholders || onFieldChange ? "Mobile number" : ""),
    },
    ...(onFieldChange && showWhatsAppEditor
      ? [{
          field: "whatsappNumber" as const,
          Icon: MessageCircle,
          value: whatsappNumber?.trim() || "",
          displayValue: whatsappDisplay ? `WhatsApp: ${whatsappDisplay}` : "WhatsApp number",
        }]
      : []),
    { field: "email" as const, Icon: Mail, value: email, displayValue: email || (showPlaceholders || onFieldChange ? "Email address" : "") },
    ...(address || onFieldChange ? [{ field: "address" as const, Icon: MapPin, value: address, displayValue: address || "Office address" }] : []),
    ...(website || showPlaceholders
      ? [{
          field: null,
          Icon: Globe,
          value: "",
          displayValue: website ? website.replace(/^https?:\/\//i, "").replace(/\/$/, "") : "Website (if available)",
        }]
      : []),
    ...(linkedin || onFieldChange
      ? [{ field: "linkedin" as const, Icon: Linkedin, value: linkedin, displayValue: linkedinName?.trim() || fullName || "LinkedIn profile" }]
      : []),
  ].filter((row) => row.displayValue);

  return (
    <article
      className="relative mx-auto w-full overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.10)]"
      style={{ "--card-preview-accent": accent } as React.CSSProperties}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-[100px] w-[56%]"
        viewBox="0 0 240 112"
        preserveAspectRatio="none"
      >
        <path d="M0 0h240v112C184 53 103 10 0 0Z" fill="var(--card-preview-accent)" />
        <path d="M0 0C103 10 184 53 240 112" fill="none" stroke="#d8e6f2" strokeWidth="3" />
        <path d="M86 0C155 17 207 57 240 101" fill="none" stroke="#a9c5df" strokeWidth="2" />
      </svg>

      <header className="relative z-10 px-5 pt-5">
        <Image
          src={logoData || DEFAULT_COMPANY_LOGO}
          alt={`${company || "Company"} logo`}
          width={150}
          height={40}
          unoptimized
          className="h-10 w-[150px] max-w-full object-contain object-left"
        />
      </header>

      <div className="relative z-10 px-5 pb-5 pt-10">
        {onFieldChange ? (
          <>
            <input
              aria-label="Full name"
              value={fullName}
              onChange={(event) => onFieldChange("fullName", event.target.value)}
              placeholder="Your Name"
              className="min-h-9 w-full break-words border-b border-transparent bg-transparent text-base font-bold leading-tight tracking-tight text-slate-950 outline-none focus:border-[var(--card-preview-accent)] sm:text-xl"
            />
            <div className="mt-2 h-[2px] w-full bg-[var(--card-preview-accent)]" />
          </>
        ) : (
          <div className="w-fit max-w-full">
            <h2 className="break-words text-xl font-bold leading-tight tracking-tight text-slate-950">
              {fullName || (showPlaceholders ? "Your Name" : "")}
            </h2>
            <div className="mt-2 h-[2px] w-full bg-[var(--card-preview-accent)]" />
          </div>
        )}
        {onFieldChange ? (
          <input
            aria-label="Designation"
            value={designation}
            onChange={(event) => onFieldChange("designation", event.target.value)}
            placeholder="Your Designation"
            className="mt-1 min-h-9 w-full break-words border-b border-transparent bg-transparent text-base leading-5 text-slate-600 outline-none focus:border-[var(--card-preview-accent)]"
          />
        ) : (
          <p className="mt-2 break-words text-sm leading-5 text-slate-600">
            {designation || (showPlaceholders ? "Your Designation" : "")}
          </p>
        )}

        <div className="mt-6 space-y-3">
          {rows.map(({ field, Icon, value, displayValue }, index) => (
            <div key={`${index}-${field || displayValue}`} className="flex min-w-0 items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--card-preview-accent)] text-white">
                <Icon size={15} aria-hidden="true" />
              </span>
              <span className="mt-0.5 min-h-7 w-px shrink-0 self-stretch bg-slate-300" />
              {onFieldChange && field ? (
                field === "address" ? (
                  <div className="min-w-0 flex-1 space-y-2">
                    {onLocationChange && (
                      <select
                        aria-label="Location"
                        value={selectedLocationId}
                        onChange={(event) => {
                          const location = locations.find((item) => item.id === event.target.value);
                          if (location) onLocationChange(location);
                        }}
                        className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-700 outline-none focus:border-[var(--card-preview-accent)]"
                      >
                        <option value="">Select a location</option>
                        {locations.map((location) => (
                          <option key={location.id} value={location.id}>{location.name}</option>
                        ))}
                      </select>
                    )}
                    <textarea
                      aria-label="Office address"
                      value={value}
                      onChange={(event) => onFieldChange(field, event.target.value)}
                      rows={3}
                      className="min-h-16 w-full resize-y break-words border-b border-transparent bg-transparent pt-0.5 text-base leading-[1.4] text-slate-800 outline-none focus:border-[var(--card-preview-accent)]"
                    />
                  </div>
                ) : (
                  <input
                    aria-label={field === "whatsappNumber" ? "WhatsApp number" : field === "fullName" ? "Full name" : field.charAt(0).toUpperCase() + field.slice(1)}
                    value={
                      field === "mobile"
                        ? (value ? `${countryCode || "+91"} ${value}` : "")
                        : field === "whatsappNumber"
                          ? whatsappDisplay
                          : value
                    }
                    onChange={(event) => onFieldChange(field, event.target.value)}
                    className="min-h-11 min-w-0 flex-1 break-words border-b border-transparent bg-transparent pt-0.5 text-base leading-[1.4] text-slate-800 outline-none focus:border-[var(--card-preview-accent)]"
                  />
                )
              ) : (
                <span className="min-w-0 break-words pt-0.5 text-sm leading-[1.4] text-slate-800">
                  {displayValue}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
