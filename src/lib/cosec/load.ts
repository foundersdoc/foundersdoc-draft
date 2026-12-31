import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isAdminClientConfigured, supabaseAdmin } from "@/lib/supabase/admin";
import type { CosecCompany, CosecData } from "./types";
import { mergeCompanies } from "./client-view";

/** A row of public.cosec_companies (157) as the page uses it. Row-level
 *  security gives a row only to Founders Doc admins and the company's members. */
type Row = {
  slug: string;
  name: string;
  uen: string | null;
  incorporated: string | null;
  company_type: string | null;
  registered_office: string | null;
  fye: string;
  status: string | null;
  tag: string | null;
  data: CosecData | null;
  updated_at: string | null;
  managed_by?: string | null;
  owner_id?: string | null;
};

const BASE = "slug, name, uen, incorporated, company_type, registered_office, fye, status, tag, data, updated_at";
/* 0375: who keeps the file. Until supabase/159 is run these two columns do not exist, so each read falls back to BASE. */
const COLUMNS = `${BASE}, managed_by, owner_id`;
const noColumn = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42703" || /managed_by|owner_id/.test(e.message ?? ""));

const toCompany = (r: Row): CosecCompany => ({
  slug: r.slug,
  name: r.name,
  uen: r.uen ?? undefined,
  incorporated: r.incorporated ?? undefined,
  companyType: r.company_type ?? undefined,
  registeredOffice: r.registered_office ?? undefined,
  fye: r.fye,
  status: r.status ?? undefined,
  tag: r.tag ?? undefined,
  data: r.data ?? {},
  version: r.updated_at ?? undefined,
  managed: r.managed_by === "self" ? "self" : undefined,
  ownerId: r.managed_by === "self" ? (r.owner_id ?? undefined) : undefined,
});

/** Cached for the request, so the layout and the page share one read. */
export const loadCompany = cache(async (slug: string): Promise<CosecCompany | null> => {
  const db = await createClient();
  const read = (cols: string) => db.from("cosec_companies").select(cols).eq("slug", slug).maybeSingle();
  let res = await read(COLUMNS);
  if (noColumn(res.error)) res = await read(BASE);
  if (!res.error && res.data) return toCompany(res.data as unknown as Row);
  /* 0474: a member's own login (not the team, not the owner) is read here, on the server */
  const mine = await memberRows(await signedInEmail(db), slug);
  return mine[0] ?? null;
});

export async function loadCompanies(): Promise<CosecCompany[]> {
  const db = await createClient();
  const read = (cols: string) => db.from("cosec_companies").select(cols).order("name");
  let res = await read(COLUMNS);
  if (noColumn(res.error)) res = await read(BASE);
  const own = res.error || !res.data ? [] : (res.data as unknown as Row[]).map(toCompany);
  /* 0474: plus the companies the signed-in address is a member of, read on the server */
  return mergeCompanies(own, await memberRows(await signedInEmail(db), null));
}

const signedInEmail = async (db: Awaited<ReturnType<typeof createClient>>) => {
  const { data } = await db.auth.getUser();
  return (data.user?.email ?? "").trim().toLowerCase();
};

/**
 * 0474 (security review, item 7): the company rows a member's login may see, read with the service key. The database
 * no longer hands a member the raw row (supabase/cosec_client_read_v1.sql), because the row also carries the team's parts;
 * the page passes what it reads here through forClientView, so the browser only ever gets the client's parts.
 * The same rule as public.cosec_can: the signed-in address is on public.cosec_members for that company.
 * `slug` null: every company of that address.
 */
async function memberRows(email: string, slug: string | null): Promise<CosecCompany[]> {
  if (!email || !isAdminClientConfigured()) return [];
  const admin = supabaseAdmin();
  const m = await admin.from("cosec_members").select("company_id").eq("email", email);
  const ids = ((m.data ?? []) as Array<{ company_id: string }>).map((x) => x.company_id);
  if (m.error || !ids.length) return [];
  const read = (cols: string) => {
    const q = admin.from("cosec_companies").select(cols).in("id", ids);
    return slug ? q.eq("slug", slug) : q;
  };
  let res = await read(COLUMNS);
  if (noColumn(res.error)) res = await read(BASE);
  if (res.error || !res.data) return [];
  return (res.data as unknown as Row[]).map(toCompany);
}

/** 0447: every company, read with the service key, for jobs that run with nobody signed in (the daily billing reminders). */
export async function loadCompaniesForJobs(): Promise<CosecCompany[]> {
  if (!isAdminClientConfigured()) return [];
  const read = (cols: string) => supabaseAdmin().from("cosec_companies").select(cols).order("name");
  let res = await read(COLUMNS);
  if (noColumn(res.error)) res = await read(BASE);
  if (res.error || !res.data) return [];
  return (res.data as unknown as Row[]).map(toCompany);
}

/** 0375: is public sign-up open? (supabase/159; "no" until that is run, and "no" on any error.) */
export async function signupOpen(): Promise<boolean> {
  const db = await createClient();
  const { data, error } = await db.rpc("cosec_signup_open");
  return !error && data === true;
}
