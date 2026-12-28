import CountryLawPage, { countryLawMetadata } from "../CountryLawPage";
import { countryLaw } from "@/lib/products/esign-law-countries";

/** 0444: is e-signature legal in us? (lib/products/esign-law-countries.ts) */

const c = countryLaw("us");
export const metadata = countryLawMetadata(c);

export default function Page() {
  return <CountryLawPage c={c} />;
}
