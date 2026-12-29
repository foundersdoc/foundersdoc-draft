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
    for (const to of u.to) {
      const mail = dailyEmail({ env, u, rows, toName: names.get(to) ?? "", now, button: buttonFor(u.links?.[to], to, signers) });
      if (dry) { sent.push(to); continue; }
      const ok = await sendEmail({ kind: "daily_update", to, name: names.get(to) ?? to.split("@")[0]!, subject: mail.subject, html: mail.html, text: mail.text, link: "" }).catch(() => false);
      if (ok) sent.push(to);
    }
    if (sent.length && !dry) await store.addEvent({ envelope_id: id, signer_id: null, event: "daily_update_sent", ip: null, user_agent: null, detail: `${sgtSlot(now).day} ${sent.join(", ")}` });
    out.push(...sent.map((t) => `${env.title} → ${t}`));
  }
  return out;
}
