import { getCountries, getCountryCallingCode } from "libphonenumber-js";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export const countryCodes = getCountries()
  .map((iso) => ({
    country: countryNames.of(iso) || iso,
    iso,
    code: `+${getCountryCallingCode(iso)}`,
  }))
  .sort((left, right) => left.country.localeCompare(right.country));

export function countryFlag(iso: string) {
  return String.fromCodePoint(...[...iso].map((letter) => letter.charCodeAt(0) + 127397));
}

export function splitInternationalPhoneNumber(value: string, fallbackCountryCode: string) {
  const internationalNumber = value.trim().replace(/[^\d+]/g, "");
  if (!internationalNumber) return { countryCode: fallbackCountryCode, mobile: "" };

  const normalizedNumber = internationalNumber.startsWith("+")
    ? internationalNumber
    : `+${internationalNumber}`;
  const countryCode = [...new Set(countryCodes.map(({ code }) => code))]
    .sort((left, right) => right.length - left.length)
    .find((code) => normalizedNumber.startsWith(code));

  return countryCode
    ? { countryCode, mobile: normalizedNumber.slice(countryCode.length) }
    : { countryCode: fallbackCountryCode, mobile: normalizedNumber.slice(1) };
}
