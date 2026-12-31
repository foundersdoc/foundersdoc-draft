import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isAdminClientConfigured, supabaseAdmin } from "@/lib/supabase/admin";
import { demoBlocked, demoEmails } from "./demo-store";
import type { CosecEmail, EmailAttachment, Party } from "./emails";

/**
 * Reading a client's emails for the dashboard (0374). The database gives a
 * Founders Doc admin every row and a client member only the rows marked for
 * the client (supabase/158). With no database (local preview) they are kept
 * in memory.
 */

type Row = {
  id: string;
  message_id: string;
  sent_at: string;
  subject: string;
  from_name: string | null;
  from_email: string;
  to_list: Party[] | null;
  cc_list: Party[] | null;
  body: string;
  attachments: EmailAttachment[] | null;
  visibility: "client" | "team";
  locked: boolean;
  reason: string | null;
};
const COLS = "id, message_id, sent_at, subject, from_name, from_email, to_list, cc_list, body, attachments, visibility, locked, reason";

export const toEmail = (r: Row): CosecEmail => ({
  id: r.id,
  messageId: r.message_id,
  sentAt: r.sent_at,
  subject: r.subject,
  from: { name: r.from_name ?? undefined, email: r.from_email },
  to: r.to_list ?? [],
  cc: r.cc_list ?? [],
  body: r.body,
  attachments: r.attachments ?? [],
  visibility: r.visibility,
  locked: r.locked || undefined,
  reason: r.reason ?? undefined,
});

export async function emailsFor(slug: string): Promise<CosecEmail[]> {
  if (!isSupabaseConfigured()) return demoEmails().filter((e) => (e as CosecEmail & { slug?: string }).slug === slug);
  const db = await createClient();
  /* 0474: by the company's id, not a join on cosec_companies, which a member's login can no longer read directly.
     public.cosec_emails' own rules (supabase/158) still decide which emails this login gets. */
  const id = await companyIdOf(slug);
  const { data, error } = id
    ? await db.from("cosec_emails").select(COLS).eq("company_id", id).order("sent_at", { ascending: false }).limit(2000)
    : await db.from("cosec_emails").select(`${COLS}, cosec_companies!inner(slug)`).eq("cosec_companies.slug", slug).order("sent_at", { ascending: false }).limit(2000);
  if (error || !data) return [];
  return (data as unknown as Row[]).map(toEmail);
}

/** The names, addresses and domains whose emails never go on the dashboard. Admins only. */
export async function blockedList(): Promise<string[]> {
  if (!isSupabaseConfigured()) return demoBlocked();
  const db = await createClient();
  const { data } = await db.from("cosec_blocked").select("pattern");
  return ((data ?? []) as { pattern: string }[]).map((x) => x.pattern);
}

export const EMAIL_COLUMNS = COLS;
export type EmailRow = Row;

/** 0474: a company's id from its slug, read with the service key (the slug is already checked by the page). null without the key. */
export async function companyIdOf(slug: string): Promise<string | null> {
  if (!isAdminClientConfigured()) return null;
  const r = await supabaseAdmin().from("cosec_companies").select("id").eq("slug", slug).maybeSingle();
  return (r.data as { id: string } | null)?.id ?? null;
}
