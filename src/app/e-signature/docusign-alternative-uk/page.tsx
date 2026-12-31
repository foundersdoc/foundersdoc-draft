import CountryAltPage, { countryAltMetadata } from "../CountryAltPage";
import { countryAlt } from "@/lib/products/compare-countries";

/** 0476: DocuSign alternative uk (lib/products/compare-countries.ts) */

const c = countryAlt("uk");
export const metadata = countryAltMetadata(c);

export default function Page() {
  return <CountryAltPage c={c} />;
}
