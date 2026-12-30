import { daysUntil } from "./deadlines";
import type { CosecCompany } from "./types";

/**
 * 0411 (Rachel, 17 Dec 2026: "One thing I would like to implement for us is knowing when to bill them"):
 * what Founders Doc should invoice a client, and when. Pure.
 *  - The annual retainer: from 30 days before its next billing date until an invoice for it is issued.
 *  - A request with a fee that is completed but not yet invoiced.
 * Only Founders Doc's own fees. What the secretary charges Founders Doc is never kept here.
 */

export const BILL_AHEAD_DAYS = 30;

export type ToBill = {
  kind: "retainer" | "request";
  label: string;
  /** S$, when known (no GST shown) */
  amount?: number;
  /** the retainer's billing date, or the day the request was completed */
  date: string;
  /** late: the retainer's date has passed; soon: within 30 days; now: work done, bill it */
  state: "late" | "soon" | "now";
  requestId?: string;
};

const minusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
export const plusYear = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y + 1, m - 1, d));
  /* 29 Feb → 28 Feb */
  if (t.getUTCMonth() !== m - 1) t.setUTCDate(0);
  return t.toISOString().slice(0, 10);
};

/** the invoice issued for this retainer round, if any: from 45 days before its billing date, described as a retainer or renewal */
export function retainerInvoice(c: CosecCompany, nextBilling: string): string | undefined {
  const from = minusDays(nextBilling, 45);
  return (c.data.invoices ?? []).find((i) => i.issued >= from && /retainer|renew/i.test(i.description))?.number;
}

/** an invoice issued for this retainer round */
export function retainerBilled(c: CosecCompany, nextBilling: string): boolean {
  return retainerInvoice(c, nextBilling) !== undefined;
}

export function toBill(c: CosecCompany, today: string): ToBill[] {
  const out: ToBill[] = [];
  const r = c.data.retainer;
  if (r?.nextBilling && daysUntil(r.nextBilling, today) <= BILL_AHEAD_DAYS && !retainerBilled(c, r.nextBilling)) {
    out.push({ kind: "retainer", label: `Annual retainer${r.period ? ` (${r.period})` : ""}`, amount: r.fee, date: r.nextBilling, state: r.nextBilling < today ? "late" : "soon" });
  }
  for (const q of c.data.requests ?? []) {
    if (q.status === "filed" && q.fee && q.fee > 0 && !q.invoice) out.push({ kind: "request", label: q.title, amount: q.fee, date: q.closed ?? q.updated ?? q.opened, state: "now", requestId: q.id });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 0447 (Rachel, 15 Dec 2026: "An overall dashboard to see upcoming billing"; 28 Dec 2026: the retainer renewal on our
 * internal dashboard, and "an automation sent 1 month in advance for billing"): where a client's annual retainer stands.
 *  - none: no billing date on file (a gap to fill)   - billed: invoiced for this round
 *  - late: the billing date has passed, not invoiced  - soon: within 30 days   - later: further off
 */
export type RetainerState = "none" | "billed" | "late" | "soon" | "later";
export type RetainerView = {
  state: RetainerState;
  nextBilling?: string;
  /** days to the billing date (negative: passed) */
  days?: number;
  fee?: number;
  period?: string;
  renews?: string;
  lastBilled?: string;
  /** the invoice issued for this round, when billed */
  invoice?: string;
};

export function retainerView(c: CosecCompany, today: string): RetainerView {
  const r = c.data.retainer;
  const base = { fee: r?.fee, period: r?.period, renews: r?.renews, lastBilled: r?.lastBilled };
  if (!r?.nextBilling) return { state: "none", ...base };
  const days = daysUntil(r.nextBilling, today);
  const invoice = retainerInvoice(c, r.nextBilling);
  const state: RetainerState = invoice ? "billed" : days < 0 ? "late" : days <= BILL_AHEAD_DAYS ? "soon" : "later";
  return { state, nextBilling: r.nextBilling, days, invoice, ...base };
}

/** When the team is reminded in Slack. 0466 (Rachel, 30 Dec 2026: "1 month before notification to issue then we get weekly
 *  reminder or daily reminder until someone confirms it has been issued"): 30 days before, then weekly (23, 16 and 9 days
 *  before), then EVERY DAY from 7 days before, on the day and after it, until the invoice is on the client's Billing page. */
export const REMIND_FIRST = 30;
export const REMIND_DAILY_FROM = 7;
export const remindToday = (v: RetainerView) =>
  (v.state === "soon" || v.state === "late") && v.days !== undefined && (v.days <= REMIND_DAILY_FROM || (v.days <= REMIND_FIRST && (REMIND_FIRST - v.days) % 7 === 0));

const longDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const sgd = (n: number) => `S$${n.toLocaleString("en-SG", { maximumFractionDigits: 2 })}`;

/** The Slack line for a retainer reminder. Founders Doc's own fee only. */
export function reminderLine(c: Pick<CosecCompany, "slug" | "name">, v: RetainerView, origin = "https://foundersdoc.com"): string {
  const what = `${c.name}'s annual retainer${v.fee ? ` (${sgd(v.fee)})` : ""}`;
  const when = !v.nextBilling || v.days === undefined ? "" : v.days > 0
    ? `is due to be billed on ${longDay(v.nextBilling)} (in ${v.days} day${v.days === 1 ? "" : "s"})`
    : v.days === 0 ? `is due to be billed today (${longDay(v.nextBilling)})`
    : `was due to be billed on ${longDay(v.nextBilling)} (${-v.days} days ago) and no invoice for it is on file yet`;
  const until = v.days !== undefined && v.days <= REMIND_DAILY_FROM ? " Daily reminder until the invoice is added on the Billing page." : "";
  return `💳 Billing reminder: ${what} ${when}.${until} Billing page: ${origin}/cosec/${c.slug}/billing`;
}

/** Today's reminders across the clients Founders Doc is secretary for (not archived, not self sign-ups). Pure. */
export function billingReminders(companies: CosecCompany[], today: string): { slug: string; line: string; view: RetainerView }[] {
  return companies
    .filter((c) => c.managed !== "self" && !/archiv/i.test(c.status ?? ""))
    .map((c) => ({ c, view: retainerView(c, today) }))
    .filter(({ view }) => remindToday(view))
    .map(({ c, view }) => ({ slug: c.slug, line: reminderLine(c, view), view }));
}

/**
 * 0450 (Rachel, 28 Dec 2026, on the Billing page's retainer card: "Can reflect in the way you put above. This way a bit
 * hard to understand"): the retainer laid out as it was put in Slack (fee, period, last billed with its invoice, next
 * renewal billing), with how far through the billing year it is. Only what is on file; nothing made up. Pure.
 */
export type RetainerCycle = {
  fee?: number;
  period?: string;
  covers: string[];
  lastBilled?: string;
  /** the invoice of the last billing, when that invoice is on the dashboard */
  lastInvoice?: string;
  nextBilling?: string;
  renews?: string;
  days?: number;
  /** 0 to 1: how far from the last billing to the next one (only with both dates) */
  progress?: number;
  state: RetainerState;
};

export function retainerCycle(c: CosecCompany, today: string): RetainerCycle | null {
  const r = c.data.retainer;
  if (!r) return null;
  const v = retainerView(c, today);
  const lastInvoice = r.lastBilled ? (c.data.invoices ?? []).find((i) => i.issued === r.lastBilled && /retainer|renew/i.test(i.description))?.number : undefined;
  let progress: number | undefined;
  if (r.lastBilled && r.nextBilling && r.nextBilling > r.lastBilled) {
    const span = Date.parse(`${r.nextBilling}T00:00:00Z`) - Date.parse(`${r.lastBilled}T00:00:00Z`);
    progress = Math.min(1, Math.max(0, (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${r.lastBilled}T00:00:00Z`)) / span));
  }
  return { fee: r.fee ?? undefined, period: r.period || undefined, covers: r.covers ?? [], lastBilled: r.lastBilled, lastInvoice, nextBilling: r.nextBilling, renews: r.renews, days: v.days, progress, state: v.state };
}
