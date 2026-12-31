import { NextRequest, NextResponse } from "next/server";
import { discardDraft, remind, sendDraft, voidEnvelope } from "@/lib/sign/service";
import { allowance, blockReason } from "@/lib/sign/allowance";
import { docEvents, docRow } from "@/lib/sign/mine";
import { parseOrder } from "@/lib/sign/order";
import { cleanController } from "@/lib/sign/controller";
import { who } from "@/lib/sign/http";
import { ctx, fail, UUID } from "../common";
import { cleanChannel, setWatchChannel, watchChannel } from "@/lib/sign/watch";
import { cleanDaily, dailyOf, tokenFromLink, type DailyUpdate } from "@/lib/sign/daily-update";
import { hashToken } from "@/lib/sign/service";
import { okSecret, seal } from "@/lib/onpoint/seal";

/** 0459b: what the page may see of the daily update: never the links, only who has a button */
const dailyView = (u: DailyUpdate | null) => (u ? { to: u.to, time: u.time, title: u.title, buttons: Object.keys(u.links ?? {}).filter((e) => u.to.includes(e)) } : null);

/**
 * GET  /api/fd-sign/<id> — one of my requests: people, progress, activity.
 * POST /api/fd-sign/<id> { action: "remind" | "cancel" | "move" | "send" | "discard" | "slack" | "daily", folderId?, channel?, to?, time?, title? }
 *   (0459: "daily" sets or stops the daily signing update email: to = people on the request, time = "17:30" Singapore time)
 *   (0305: "send" sends a saved draft, "discard" throws one away; 0321: "slack" sets or clears the Slack channel for updates)
 * Only the account that sent it; anything else answers "Not found".
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function own(id: string) {
  const c = await ctx();
  if (c instanceof NextResponse) return c;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const o = await c.store.ownerOf(id);
  if (!o || o.owner_id !== c.me.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return { ...c, folderId: o.folder_id };
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const c = await own(id);
  if (c instanceof NextResponse) return c;
  try {
    const env = (await c.store.envelope(id))!;
    const signers = await c.store.signers(id);
    const [events, viewers, folders, slackChannel, raw, controllers] = await Promise.all([docEvents(c.store, id, signers), c.store.viewers(id), c.store.folders(c.me.id), watchChannel(c.store, id), c.store.events(id), c.store.controllers(id).catch(() => [] as string[])]);
    return NextResponse.json({
      doc: {
        /* 0480: the signing order, so approvers and fillers show "Approved" / "Filled in", not "Signed" */
        ...docRow({ ...env, folder_id: c.folderId, signers }, c.me.email, parseOrder(raw.filter((e) => e.event === "order").pop()?.detail, signers.length)),
        message: env.message, sha256: env.original_sha256 },
      copies: viewers.map((v) => ({ email: v.email, sentAt: v.sent_at })),
      /* 0480: key controllers (a status email after each signature); more can be added while it is being signed */
      controllers,
      events,
      folders,
      slackChannel,
      /* 0459 */
      dailyUpdate: dailyView(dailyOf(raw)),
    });
  } catch (e) {
    return fail(e, "detail");
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const c = await own(id);
  if (c instanceof NextResponse) return c;
  const body = (await req.json().catch(() => ({}))) as { action?: unknown; email?: unknown; folderId?: unknown; channel?: unknown; to?: unknown; time?: unknown; title?: unknown; off?: unknown; links?: unknown; dropLinks?: unknown };
  try {
    if (body.action === "remind") {
      const r = await remind(c.store, c.me.id, id, req.nextUrl.origin, who(req));
      return NextResponse.json({ ok: true, to: r.name, emailed: r.emailed });
    }
    if (body.action === "send") {
      const allow = await allowance(c.me, c.store);
      const blocked = blockReason(allow);
      if (blocked) return NextResponse.json({ error: blocked, upgrade: true, buy: allow.per === "free" || allow.per === "envelopes" }, { status: 429 });
      const links = await sendDraft(c.store, c.me.id, id, req.nextUrl.origin, who(req));
      return NextResponse.json({ ok: true, to: links.map((l) => l.name).join(", "), emailed: links.every((l) => l.emailed) });
    }
    if (body.action === "discard") {
      await discardDraft(c.store, c.me.id, id, who(req));
      return NextResponse.json({ ok: true });
    }
    if (body.action === "cancel") {
      const ok = await voidEnvelope(c.store, id, who(req), c.me.email);
      if (!ok) return NextResponse.json({ error: "Only an open request can be cancelled." }, { status: 409 });
      return NextResponse.json({ ok: true });
    }
    if (body.action === "slack") {
      const ch = cleanChannel(body.channel);
      if (ch === "bad") return NextResponse.json({ error: "Paste the Slack channel ID (it starts with C, e.g. C0123ABCD45)." }, { status: 400 });
      await setWatchChannel(c.store, id, ch);
      return NextResponse.json({ ok: true, channel: ch });
    }
    /* 0480: add a key controller to a request still being signed (status emails from the next signature on) */
    if (body.action === "controller") {
      const env = await c.store.envelope(id);
      if (!env || env.status !== "sent") return NextResponse.json({ error: "Only a request still being signed can get a new key controller." }, { status: 409 });
      const already = await c.store.controllers(id).catch(() => [] as string[]);
      const r = cleanController(body.email, already, (await c.store.signers(id)).map((s) => s.email));
      if (typeof r === "string") return NextResponse.json({ error: r }, { status: 400 });
      await c.store.addControllers(id, [r.email]);
      await c.store.addEvent({ envelope_id: id, signer_id: null, event: "controller_added", ip: null, user_agent: null, detail: r.email });
      return NextResponse.json({ ok: true, controllers: [...already, r.email] });
    }
    /* 0459: the daily signing update (to people already on the request only) */
    if (body.action === "daily") {
      if (body.off === true) {
        await c.store.addEvent({ envelope_id: id, signer_id: null, event: "daily_update", ip: null, user_agent: null, detail: "off" });
        return NextResponse.json({ ok: true, dailyUpdate: null });
      }
      const env = await c.store.envelope(id);
      if (!env || env.status !== "sent") return NextResponse.json({ error: "Only a request still being signed can send daily updates." }, { status: 409 });
      const signers = await c.store.signers(id);
      const people = [...signers.map((s) => s.email), ...(await c.store.viewers(id)).map((v) => v.email), ...(await c.store.controllers(id).catch(() => [] as string[]))];
      const u = cleanDaily({ to: body.to, time: body.time, title: body.title }, people);
      if (typeof u === "string") return NextResponse.json({ error: u }, { status: 400 });
      /* 0459b: keep the buttons already set for people still on the list, unless asked to drop them */
      const before = dailyOf(await c.store.events(id));
      const drop = new Set(Array.isArray(body.dropLinks) ? body.dropLinks.map((e) => String(e).toLowerCase()) : []);
      const links: Record<string, string> = {};
      for (const [e, v] of Object.entries(before?.links ?? {})) if (u.to.includes(e) && !drop.has(e)) links[e] = v;
      /* a pasted link must be that signer's current link (its fingerprint must match); it is kept only encrypted */
      const pasted = body.links && typeof body.links === "object" ? Object.entries(body.links as Record<string, unknown>) : [];
      for (const [rawEmail, link] of pasted) {
        if (!String(link ?? "").trim()) continue;
        const email = rawEmail.toLowerCase();
        const key = process.env.SIGN_LINK_KEY;
        if (!okSecret(key)) return NextResponse.json({ error: "The signing button is not set up yet (SIGN_LINK_KEY). Save without a link, or ask the team." }, { status: 503 });
        const token = tokenFromLink(link);
        const signer = token ? signers.find((s) => s.email.toLowerCase() === email && s.token_hash === hashToken(token)) : undefined;
        if (!token || !signer || !u.to.includes(email)) return NextResponse.json({ error: `That is not ${signer?.name ?? email}'s current signing link. Copy it again from their FD Sign email.` }, { status: 400 });
        if (signer.status === "signed") return NextResponse.json({ error: `${signer.name} has already signed.` }, { status: 400 });
        links[email] = seal(token, `sign-link:${key}`);
      }
      if (Object.keys(links).length) u.links = links;
      await c.store.addEvent({ envelope_id: id, signer_id: null, event: "daily_update", ip: null, user_agent: null, detail: JSON.stringify(u) });
      return NextResponse.json({ ok: true, dailyUpdate: dailyView(u) });
    }
    if (body.action === "move") {
      const folderId = body.folderId === null || body.folderId === "" ? null : String(body.folderId ?? "");
      if (folderId && !UUID.test(folderId)) return NextResponse.json({ error: "Bad folder." }, { status: 400 });
      await c.store.setFolder(c.me.id, id, folderId);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    if (e instanceof Error && e.message === "no folder") return NextResponse.json({ error: "That folder doesn't exist." }, { status: 400 });
    return fail(e, "action");
  }
}
