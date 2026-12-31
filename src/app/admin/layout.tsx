import type { ReactNode } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getUser, isAdmin } from "@/lib/supabase/server";

/**
 * 0471 (2FA plan, 30 Dec 2026: "the next time they sign in, they will see a notice with the steps to set up 2FA… and
 * will be notified until it is turned on"): every admin page shows a short notice to an administrator who has not
 * turned on two-step verification yet, with a link to set it up. Nothing changes for anyone else, and nothing is
 * blocked: the pages work as before.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  let show = false;
  if (isSupabaseConfigured()) {
    const user = await getUser().catch(() => null);
    if (user && !(user.factors ?? []).some((f) => f.status === "verified")) show = await isAdmin().catch(() => false);
  }
  return (
    <>
      {show && (
        <div role="status" style={{ background: "#fdf3d8", borderBottom: "1px solid #ecd9a0", padding: "10px 20px", fontFamily: "Arial, Helvetica, sans-serif", fontSize: 14, lineHeight: "20px", color: "#3d3d3d", display: "flex", gap: 12, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
          <span>
            <b style={{ color: "#1a1a1a" }}>Protect your admin account:</b> turn on two-step verification with an authenticator app. It takes about 2 minutes.
          </span>
          <a href="/account/2fa?next=/admin" style={{ background: "#1a1a1a", color: "#fff", padding: "6px 14px", borderRadius: 6, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>
            Set up now
          </a>
        </div>
      )}
      {children}
    </>
  );
}
