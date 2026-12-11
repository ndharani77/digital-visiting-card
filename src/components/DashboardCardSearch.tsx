"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Clock3, CreditCard, MapPin, Search } from "lucide-react";
import CardPreviewDrawer from "@/components/CardPreviewDrawer";
import CardPreviewTile from "@/components/CardPreviewTile";
import CreateCardDrawerButton from "@/components/CreateCardDrawerButton";
import type { VisitingCard } from "@/lib/types";
import type { UserRole } from "@/lib/types";
import type { CompanyLocation } from "@/lib/company-settings";

export default function DashboardCardSearch({
  cards,
  role,
  canCreateCard,
  scopeLabel,
  hasCompanySelected,
  locations = [],
}: {
  cards: VisitingCard[];
  role: UserRole;
  canCreateCard: boolean;
  scopeLabel: string;
  hasCompanySelected: boolean;
  locations?: CompanyLocation[];
}) {
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [selectedCard, setSelectedCard] = useState<VisitingCard | null>(null);

  useEffect(() => {
    function restorePreviewFromHistory() {
      const state = window.history.state;
      const cardId = state && typeof state === "object" && "cardPreviewDrawer" in state &&
        typeof state.cardPreviewDrawer === "string"
        ? state.cardPreviewDrawer
        : null;
      setSelectedCard(cardId ? cards.find((card) => card.id === cardId) ?? null : null);
    }

    window.addEventListener("popstate", restorePreviewFromHistory);
    return () => window.removeEventListener("popstate", restorePreviewFromHistory);
  }, [cards]);

  const normalizedQuery = query.trim().toLowerCase();
  const locationOptions = [...locations];
  const knownAddresses = new Set(locationOptions.map(({ officeLocation }) => officeLocation.trim().toLowerCase()));
  for (const card of cards) {
    const address = card.address.trim();
    const normalizedAddress = address.toLowerCase();
    if (address && !knownAddresses.has(normalizedAddress)) {
      locationOptions.push({
        id: `card-location-${locationOptions.length}`,
        name: card.branchName || address,
        officeLocation: address,
      });
      knownAddresses.add(normalizedAddress);
    }
  }
  const locationCards = locationFilter === "all"
    ? cards
    : cards.filter((card) => card.address.trim().toLowerCase() === locationFilter);
  const sourceCards = normalizedQuery ? locationCards : locationCards.slice(0, 6);
  const matchingCards = normalizedQuery
    ? sourceCards.filter((card) =>
        [card.fullName, card.designation, card.company, card.email, card.mobile, card.address]
          .some((value) => value.toLowerCase().includes(normalizedQuery))
      )
    : sourceCards;
  const sectionTitle = normalizedQuery
    ? "Search results"
    : locationFilter !== "all"
      ? "Cards at selected location"
    : role === "EMPLOYEE"
      ? "My card"
      : role === "COMPANY_ADMIN"
        ? "Company cards"
        : scopeLabel === "All companies"
          ? "Cards across companies"
          : `${scopeLabel} cards`;
  const countNoun = matchingCards.length === 1 ? "card" : "cards";
  const emptyTitle = role === "EMPLOYEE"
    ? "No card assigned yet"
    : role === "SUPER_ADMIN" && !hasCompanySelected
          ? "No cards to display"
          : role === "COMPANY_ADMIN"
            ? "No company cards yet"
            : "No cards in this workspace";
  const emptyDescription = role === "EMPLOYEE"
    ? "Ask your company administrator to create or assign your digital card."
    : role === "SUPER_ADMIN" && !hasCompanySelected
          ? "Select a company from the sidebar, or create a company workspace to get started."
          : "Create a digital card to represent a team member and generate a shareable QR code.";
  const emptyActionHref = role === "SUPER_ADMIN" && !hasCompanySelected ? "/companies" : "/create-card";
  const emptyActionLabel = role === "SUPER_ADMIN" && !hasCompanySelected ? "Manage companies" : "Create card";
  const showEmptyAction = canCreateCard || (role === "SUPER_ADMIN" && !hasCompanySelected);
  const noMatchingCardsMessage = normalizedQuery
    ? `No cards match “${query}”.`
    : locationFilter !== "all"
      ? "There are no cards at this location."
      : "There are no cards to display.";
  const searchPlaceholder = role === "EMPLOYEE"
    ? "Search your card by name or contact details"
    : "Search by name, designation, company, email, or phone";
  const searchStatus = normalizedQuery
    ? "Matching cards"
    : locationFilter !== "all"
      ? "Filtered cards"
      : "Recents";
  const SearchStatusIcon = normalizedQuery ? Search : locationFilter !== "all" ? MapPin : Clock3;
  return (
    <>
      <div className="dashboard-card-search mb-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.04]">
        <div className={`grid items-end gap-3 ${locationOptions.length > 0 ? "md:grid-cols-[minmax(0,1.8fr)_minmax(145px,0.65fr)_minmax(120px,0.4fr)]" : "md:grid-cols-[minmax(0,1fr)_minmax(128px,0.25fr)]"}`}>
          <label htmlFor="card-search" className="block min-w-0">
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-600">Search cards</span>
            <div className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 shadow-sm transition-colors focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10">
              <Search size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
              <input
                id="card-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
          </label>
          {locationOptions.length > 0 && (
            <label className="block min-w-0 text-sm font-medium text-slate-700">
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-600">Location</span>
              <span className="relative block">
                <select
                  aria-label="Filter by location"
                  value={locationFilter}
                  onChange={(event) => setLocationFilter(event.target.value)}
                  className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm font-medium text-slate-700 outline-none shadow-sm transition-colors hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                >
                  <option value="all">All locations</option>
                  {locationOptions.map((location) => (
                    <option key={`${location.id}-${location.officeLocation}`} value={location.officeLocation.trim().toLowerCase()}>
                      {location.name}
                    </option>
                  ))}
                </select>
                <MapPin size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              </span>
            </label>
          )}
          <div className="block min-w-0">
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-600">Results</span>
            <div role="status" aria-label={`${searchStatus}: ${matchingCards.length}`} className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-blue-700 shadow-sm">
                <SearchStatusIcon size={14} aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <span className="truncate whitespace-nowrap text-xs font-semibold text-slate-700">{searchStatus}</span>
                <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 px-1.5 text-xs font-semibold tabular-nums text-blue-700">
                  {matchingCards.length}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950">{sectionTitle}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {normalizedQuery
                ? `${matchingCards.length} matching ${countNoun}`
                : role === "EMPLOYEE"
                  ? "The card assigned to your account."
                  : role === "COMPANY_ADMIN"
                    ? `Cards managed by ${scopeLabel}.`
                    : `Cards in ${scopeLabel}.`}
            </p>
          </div>
          {role !== "EMPLOYEE" && (
            <Link href={role === "SUPER_ADMIN" ? "/all-cards" : "/my-cards"} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600">View all cards<ArrowRight size={16} /></Link>
          )}
        </div>
        {cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><CreditCard size={28} /></div>
            <h3 className="font-semibold">{emptyTitle}</h3>
            <p className="mt-1 text-sm text-slate-500">{emptyDescription}</p>
            {showEmptyAction && (
              role === "SUPER_ADMIN" && !hasCompanySelected ? (
                <Link href={emptyActionHref} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  {emptyActionLabel}<ArrowRight size={16} />
                </Link>
              ) : (
                <CreateCardDrawerButton className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  {emptyActionLabel}<ArrowRight size={16} />
                </CreateCardDrawerButton>
              )
            )}
          </div>
        ) : matchingCards.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
            {noMatchingCardsMessage}
          </p>
        ) : (
          <div className="dashboard-card-grid grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {matchingCards.map((card) => (
              <CardPreviewTile key={card.id} card={card} onSelect={setSelectedCard} role={role} />
            ))}
          </div>
        )}
      </section>
      {selectedCard && (
        <CardPreviewDrawer card={selectedCard} role={role} onClose={() => setSelectedCard(null)} />
      )}
    </>
  );
}
