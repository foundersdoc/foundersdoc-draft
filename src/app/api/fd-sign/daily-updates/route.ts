import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminClientConfigured, supabaseAdmin } from "@/lib/supabase/admin";
import { signStore } from "@/lib/sign/store";
import { runDailyUpdates } from "@/lib/sign/daily-update-run";

/**
 * GET /api/fd-sign/daily-updates, every 30 minutes (vercel.json), with `Authorization: Bearer <CRON_SECRET>`.
 * 0459: sends the daily signing updates due in this half hour (lib/sign/daily-update.ts). ?dry=1 lists without sending.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  if (!isAdminClientConfigured()) return NextResponse.json({ error: "SUPABASE_SECRET_KEY is not set." }, { status: 503 });
  const store = signStore();
  if (store === "no-secret-key") return NextResponse.json({ error: "Not available." }, { status: 503 });
  const r = await supabaseAdmin().from("sign_events").select("envelope_id").eq("event", "daily_update").limit(2000);
  if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  const ids = [...new Set(((r.data ?? []) as Array<{ envelope_id: string }>).map((x) => x.envelope_id))];
  try {
    const sent = await runDailyUpdates(store, ids, Date.now(), req.nextUrl.searchParams.get("dry") === "1");
    return NextResponse.json({ ok: true, checked: ids.length, sent });
  } catch (e) {
    console.error("[fd-sign/daily-updates]", e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
