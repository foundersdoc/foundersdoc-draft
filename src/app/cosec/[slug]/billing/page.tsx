import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/config";
import Billing from "../sections/Billing";

export const metadata = { title: "Billing · Cosec dashboard", robots: { index: false, follow: false } };

/** 0449: the storage keys let the team upload an invoice's PDF from its row (the database lets only FD admins upload). */
export default function Page() {
  const url = supabaseUrl();
  const key = supabasePublishableKey();
  return <Billing storage={url && key ? { url, key } : null} />;
}
