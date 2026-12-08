"use client";

import { useEffect, useRef, useState } from "react";
import { countryCodes, countryFlag } from "@/lib/country-calling-codes";

export default function CountryCallingCodePicker({
  value,
  onChange,
  label,
  variant = "form",
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  variant?: "form" | "inline";
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pickerRef = useRef<HTMLDivElement>(null);
  const selectedCountry = countryCodes.find((country) => country.code === value);
  const filteredCountries = countryCodes.filter(({ country, iso, code }) =>
    `${country} ${iso} ${code}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (!open) return;

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !pickerRef.current?.contains(event.target)) {
        setOpen(false);
        setSearch("");
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setSearch("");
      }
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={pickerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={`Choose ${label} country calling code`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current);
          setSearch("");
        }}
        className={variant === "form"
          ? "flex h-11 min-w-[96px] items-center justify-center gap-1.5 rounded-l-xl border-r border-slate-200 bg-transparent px-2 text-sm outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-600"
          : "inline-flex h-8 min-w-[4.5rem] items-center justify-start gap-1 rounded-md border-b border-transparent px-0 text-xs text-slate-800 hover:text-blue-800 focus-visible:border-blue-600 focus-visible:outline-none"}
      >
        <span aria-hidden="true">{selectedCountry ? countryFlag(selectedCountry.iso) : "🌐"}</span>
        <span>{selectedCountry?.code || "Other"}</span>
        <span aria-hidden="true" className="text-[10px] text-slate-500">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-[60] mt-1 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xl">
          <input
            autoFocus
            aria-label={`Search ${label} countries`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search country or code"
            className="h-10 w-full border-0 border-b border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-0"
          />
          <div role="listbox" aria-label={`${label} country calling codes`} className="max-h-52 overflow-y-auto p-1">
            {filteredCountries.map(({ country, iso, code }) => (
              <button
                key={`${iso}-${code}`}
                type="button"
                role="option"
                aria-selected={code === value}
                onClick={() => {
                  onChange(code);
                  setOpen(false);
                  setSearch("");
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100"
              >
                <span aria-hidden="true">{countryFlag(iso)}</span>
                <span className="min-w-0 flex-1 truncate">{country}</span>
                <span className="text-slate-500">{code}</span>
              </button>
            ))}
            {filteredCountries.length === 0 && <p className="px-3 py-4 text-sm text-slate-500">No matching countries.</p>}
            <button
              type="button"
              role="option"
              aria-selected={!selectedCountry}
              onClick={() => {
                onChange("");
                setOpen(false);
                setSearch("");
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
  );
}
