import PublicCardClient from "./PublicCardClient";
import { getPublicCard } from "@/lib/platform-store";
import { isCompanyPreviewSettings, type CompanyPreviewSettings } from "@/lib/company-content";
import type { CompanyTheme } from "@/lib/company-theme";
import type { VisitingCard } from "@/lib/types";

export const dynamic = "force-dynamic";

type PublicCardPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ source?: string }>;
};

type InitialCompany = {
  companyName: string;
  logoData: string;
  locations: { id: string; name: string; officeLocation: string }[];
  preview: CompanyPreviewSettings;
  theme: CompanyTheme;
};

function isCompanyLocationList(value: unknown): value is InitialCompany["locations"] {
  return Array.isArray(value) && value.every((location) =>
    Boolean(
      location &&
      typeof location === "object" &&
      "id" in location &&
      typeof location.id === "string" &&
      "name" in location &&
      typeof location.name === "string" &&
      "officeLocation" in location &&
      typeof location.officeLocation === "string"
    )
  );
}

export default async function PublicCardPage({ params, searchParams }: PublicCardPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  let initialCard: VisitingCard | null = null;
  let initialCompany: InitialCompany | null = null;
  let initialError = "";

  try {
    const result = await getPublicCard(id);
    if (!result) {
      initialError = "Card not found.";
    } else if (
      typeof result.company.companyName !== "string" ||
      typeof result.company.logoData !== "string" ||
      !isCompanyLocationList(result.company.locations) ||
      !isCompanyPreviewSettings(result.company.preview) ||
      (result.card.preview !== undefined && !isCompanyPreviewSettings(result.card.preview))
    ) {
      initialError = "Company branding details are invalid.";
    } else {
      initialCard = result.card;
      initialCompany = {
        companyName: result.company.companyName,
        logoData: result.company.logoData,
        locations: result.company.locations,
        preview: result.company.preview,
        theme: result.company.theme,
      };
    }
  } catch (error) {
    console.error("Unable to load public visiting card:", error);
    initialError = "Unable to load card.";
  }

  return (
    <PublicCardClient
      initialCard={initialCard}
      initialCompany={initialCompany}
      initialError={initialError}
      initialIsQrVisit={query.source === "qr"}
      initialIsViewOnly={query.source === "preview"}
    />
  );
}
