import CountryAltPage, { countryAltMetadata } from "../CountryAltPage";
import { countryAlt } from "@/lib/products/compare-countries";

/** 0476: DocuSign alternative malaysia (lib/products/compare-countries.ts) */

const c = countryAlt("malaysia");
export const metadata = countryAltMetadata(c);

export default function Page() {
  return <CountryAltPage c={c} />;
}
