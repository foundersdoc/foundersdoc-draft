import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getUser, isAdmin } from "@/lib/supabase/server";
import { billingReminders } from "@/lib/cosec/billing";
import { loadCompaniesForJobs } from "@/lib/cosec/load";
import { cosecChannel, cosecNotice } from "@/lib/cosec/access";

/**
 * GET /api/cosec/billing-reminders (0447; Rachel, 28 Dec 2026: "Make sure there is an automation sent 1 month in advance
 * for billing"). Daily (Vercel Cron, Authorization: Bearer <CRON_SECRET>): posts a 💳 line in COSEC_SLACK_CHANNEL for each
 * client whose annual retainer is due to be billed in 30 days, in 7 days, today, or every 7 days while it is late and not
 * invoiced. Nothing is stored: each reminder falls on one day only.
 * Opened by a signed-in Founders Doc admin, it shows today's reminders without posting them (a preview).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const todaySg = () => new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);

function fromCron(req: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim() ?? "";
  const supplied = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  return !!expected && expected.length === supplied.length && timingSafeEqual(Buffer.from(expected), Buffer.from(supplied));
}

export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const cron = fromCron(req);
  if (!cron && !((await getUser()) && (await isAdmin()))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const today = todaySg();
  const due = billingReminders(await loadCompaniesForJobs(), today);
  if (!cron) return NextResponse.json({ preview: true, today, channelSet: !!cosecChannel(), reminders: due.map((d) => d.line) }, { headers: { "cache-control": "no-store" } });
  let sent = 0;
  for (const d of due) if (await cosecNotice(d.line).catch(() => false)) sent++;
  return NextResponse.json({ ok: true, today, due: due.length, sent });
}
