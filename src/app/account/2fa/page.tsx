import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { isAdminClientConfigured, supabaseAdmin } from "@/lib/supabase/admin";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/config";
import TwoFactor from "./TwoFactor";

export const metadata = { title: "Two-step verification — Founders Doc", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * 0463 (Rachel: "where possible always introduce 2FAs"): two-step verification for Founders Doc administrators.
 * An administrator turns it on here with an authenticator app (Google Authenticator, Microsoft Authenticator,
 * 1Password …). From then on, after signing in, they are sent here for the 6-digit code before anything else,
 * and the database treats them as an administrator only once the code is entered (supabase/2fa_admin SQL).
 * Clients and other users never see this page and nothing changes for them.
 */
export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const url = supabaseUrl();
  const key = supabasePublishableKey();
  const user = await getUser();
  if (!url || !key || !user) redirect("/login?next=/account/2fa");
  const raw = (await searchParams).next ?? "";
  /* a path on this site only (no open redirect) */
  const next = /^\/(?!\/)[^\s\\]*$/.test(raw) && !raw.startsWith("/account/2fa") ? raw : "/admin";
  const verified = (user.factors ?? []).some((f) => f.status === "verified");
  let admin = false;
  if (isAdminClientConfigured()) {
    const r = await supabaseAdmin().from("profiles").select("role").eq("id", user.id).maybeSingle();
    admin = (r.data as { role?: string } | null)?.role === "admin";
  }
  return <TwoFactor supabaseUrl={url} supabaseKey={key} next={next} mode={verified ? "verify" : admin ? "enrol" : "none"} />;
}
