import CountryLawPage, { countryLawMetadata } from "../CountryLawPage";
import { countryLaw } from "@/lib/products/esign-law-countries";

/** 0475: is e-signature legal in malaysia? (lib/products/esign-law-countries.ts) */

const c = countryLaw("malaysia");
export const metadata = countryLawMetadata(c);

export default function Page() {
  return <CountryLawPage c={c} />;
}
