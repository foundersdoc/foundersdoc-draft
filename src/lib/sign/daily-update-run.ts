import "server-only";
import type { SignStore, Signer } from "./store";
import { orderOf } from "./service";
import { dailyEmail, dailyOf, dueNow, rowsOf, sgtSlot } from "./daily-update";
import { sendEmail } from "./notify";
import { hashToken } from "./service";
import { okSecret, unseal } from "@/lib/onpoint/seal";
import { SITE } from "@/lib/seo";

/** 0459b: the person's button link, only if it is still their current link and they have not signed */
function buttonFor(sealed: string | undefined, email: string, signers: Signer[]): string | null {
  const key = process.env.SIGN_LINK_KEY;
  if (!sealed || !okSecret(key)) return null;
  const token = unseal(sealed, `sign-link:${key}`);
  if (!token) return null;
  const h = hashToken(token);
  const s = signers.find((x) => x.email.toLowerCase() === email && x.token_hash === h);
  return s && s.status !== "signed" ? `${SITE}/sign/${token}` : null;
}

/**
 * 0459: the daily signing updates due now, for the requests given (those with a "daily_update" line). Only open
 * requests; each person at most once a day; a completed or cancelled request sends nothing more. Returns who got one.
 */
export async function runDailyUpdates(store: SignStore, envelopeIds: string[], now: number, dry = false): Promise<string[]> {
  const out: string[] = [];
  for (const id of envelopeIds) {
    const env = await store.envelope(id);
    if (!env || env.status !== "sent") continue;
    const events = await store.events(id);
    const u = dailyOf(events);
    if (!u || !dueNow(u, events, now)) continue;
    const signers = await store.signers(id);
    const order = await orderOf(store, id, signers.length);
    const rows = rowsOf(signers, order, events);
    /* everyone who signs or approves has done so (only our own fill-in, e.g. the date, is left): stop */
    if (rows.every((r) => r.done || r.role.startsWith("Fills in"))) continue;
    const names = new Map(signers.map((s) => [s.email.toLowerCase(), s.name]));
    const sent: string[] = [];
    /* 0461: a preview built exactly as for that person, but with no real signing link */
    const as = u.previewAs?.trim().toLowerCase() || null;
    if (as && !signers.some((x) => x.email.toLowerCase() === as)) continue;
    for (const to of u.to) {
      const mail = as
        ? dailyEmail({ env, u, rows, toName: names.get(as) ?? "", now, button: `${SITE}/fd-sign` })
        : dailyEmail({ env, u, rows, toName: names.get(to) ?? "", now, button: buttonFor(u.links?.[to], to, signers) });
      const subject = as ? `[Preview] ${mail.subject}` : mail.subject;
      if (dry) { sent.push(to); continue; }
      const ok = await sendEmail({ kind: "daily_update", to, name: names.get(to) ?? to.split("@")[0]!, subject, html: mail.html, text: mail.text, link: "" }).catch(() => false);
      if (ok) sent.push(to);
    }
    if (as && !dry) {
      /* a preview goes once: put back the setting that was in force before it (or off), and count no real send */
      /* the last real setting before this preview (earlier previews are skipped, so they never come back) */
      const lines = events.filter((e) => e.event === "daily_update" && !/"previewAs"\s*:/.test(e.detail ?? ""));
      await store.addEvent({ envelope_id: id, signer_id: null, event: "daily_update_preview_sent", ip: null, user_agent: null, detail: `${sgtSlot(now).day} ${sent.join(", ")}` });
      await store.addEvent({ envelope_id: id, signer_id: null, event: "daily_update", ip: null, user_agent: null, detail: lines.length ? lines[lines.length - 1]!.detail : "off" });
      out.push(...sent.map((t) => `PREVIEW ${env.title} → ${t}`));
      continue;
    }
    if (sent.length && !dry) await store.addEvent({ envelope_id: id, signer_id: null, event: "daily_update_sent", ip: null, user_agent: null, detail: `${sgtSlot(now).day} ${sent.join(", ")}` });
    out.push(...sent.map((t) => `${env.title} → ${t}`));
  }
  return out;
}
