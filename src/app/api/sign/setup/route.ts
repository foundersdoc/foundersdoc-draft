import { NextRequest, NextResponse } from "next/server";
import { signStore } from "@/lib/sign/store";
import { SignError, saveSetup } from "@/lib/sign/service";
import { who } from "@/lib/sign/http";

/**
 * 0481: POST /api/sign/setup — Founders Doc's approver, once approved, says who the client is, who gets live updates
 * and who gets the completion email (public route: the approver's own private link is the key, checked in saveSetup).
 * { token, client, live: [emails], time: "17:30", to: [emails] }
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const store = signStore();
  if (store === "no-secret-key") return NextResponse.json({ error: "Not available right now." }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 20_000) return NextResponse.json({ error: "Too long." }, { status: 413 });
  let b: { token?: unknown; client?: unknown; live?: unknown; time?: unknown; to?: unknown };
  try {
    b = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  try {
    const setup = await saveSetup(store, String(b.token ?? ""), { client: b.client, live: b.live, time: b.time, to: b.to }, who(req));
    return NextResponse.json({ ok: true, setup });
  } catch (e) {
    if (e instanceof SignError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[sign] setup failed:", e);
    return NextResponse.json({ error: "Could not save that. Please try again." }, { status: 500 });
  }
}
