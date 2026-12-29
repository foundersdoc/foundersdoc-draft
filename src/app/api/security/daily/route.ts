import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminClientConfigured, supabaseAdmin } from "@/lib/supabase/admin";
import { isMondaySgt, securityLines, type Snapshot, type State } from "@/lib/security/alerts";
import { teamNotice } from "@/lib/sign/slack";

/**
 * GET /api/security/daily, once a day (vercel.json, 01:15 UTC = 9:15am Singapore), with
 * `Authorization: Bearer <CRON_SECRET>`. 0464: posts security alerts (and a Monday summary) to the team's private
 * Slack channel SECURITY_SLACK_CHANNEL (a channel ID). Without the SQL (security_alerts) or the channel it does
 * nothing. ?dry=1 returns the lines without posting or saving.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function authorised(req: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  const supplied = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isAdminClientConfigured()) return NextResponse.json({ error: "Not available." }, { status: 503 });
  const db = supabaseAdmin();
  const snap = await db.rpc("security_snapshot");
  if (snap.error) return NextResponse.json({ error: "security_snapshot is not set up (run security_alerts SQL)." }, { status: 503 });
  const prev = await db.from("security_state").select("value").eq("key", "admins").maybeSingle();
  const before = ((prev.data as { value?: State } | null)?.value ?? null) as State | null;
  const s = snap.data as Snapshot;
  const lines = securityLines(s, before, isMondaySgt(Date.now()));
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const channel = process.env.SECURITY_SLACK_CHANNEL?.trim() ?? "";
  let posted = 0;
  if (!dry) {
    if (channel) for (const l of lines) if (await teamNotice(l, channel).catch(() => false)) posted++;
    await db.from("security_state").upsert({ key: "admins", value: { admin_ids: s.admins.map((a) => a.id) }, updated_at: new Date().toISOString() });
  }
  return NextResponse.json({ ok: true, lines: dry ? lines : lines.length, posted, channel: channel ? "set" : "not set" });
}
