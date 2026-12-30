/**
 * 0459 (Rachel, 29 Dec 2026: "Pls send everyday 5.30pm until it is signed"): a daily signing update for a
 * request, emailed at a time the sender chooses (Singapore time) to people already on it (a signer, a copy, a
 * key controller), until everyone has signed. Kept as a "daily_update" line on the request (no new table):
 * {"to":["…"],"time":"17:30","title":"…"} or "off". Each send leaves a "daily_update_sent" line with the day,
 * so a person gets at most one a day. The email shows who has approved, opened and signed, never a signing
 * link (links are kept only as fingerprints) or a code. Pure, so it can be tested; the cron does the sending.
 */
import type { Envelope, SignEvent, Signer } from "./store";
import { approvesOnly, type Order } from "./order";

export interface DailyUpdate {
  to: string[];
  /** "HH:MM", Singapore time, on the hour or half hour (the job runs every 30 minutes) */
  time: string;
  /** the name used in the email instead of the file's title, e.g. "Edric Poon's Employment Agreement" */
  title?: string;
  /** 0459b (Lam: "from now on, i want us to be able to do that"): a person's own signing link for a "Review and
   *  sign" button, pasted by the sender from that person's FD Sign email. Checked against the link's fingerprint
   *  before it is kept, and kept only encrypted (AES-256-GCM, SIGN_LINK_KEY); never sent to the browser. */
  links?: Record<string, string>;
  /** 0461 (Lam: a preview "100% the exact format send to jeremy"): set only by the team in SQL, never from the page.
   *  The email to `to` is built exactly as for this person (their name, a "Review and sign" button), with
   *  "[Preview]" in the subject; the button goes to the FD Sign home page, never to anyone's signing link.
   *  Sent once: the setting that was in force before goes back straight after. */
  previewAs?: string;
}

/** The token in a pasted signing link (https://foundersdoc.com/sign/<token>), or null. */
export function tokenFromLink(v: unknown): string | null {
  const m = String(v ?? "").trim().match(/\/sign\/([A-Za-z0-9_-]{20,200})\/?(?:[?#].*)?$/);
  return m ? m[1]! : null;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const DAILY_TIME = /^([01]\d|2[0-3]):(00|30)$/;

/** The setting from what the sender typed, checked against the people on the request. */
export function cleanDaily(raw: { to?: unknown; time?: unknown; title?: unknown }, onRequest: string[]): DailyUpdate | string {
  const allowed = new Set(onRequest.map((e) => e.trim().toLowerCase()));
  const to = [...new Set((Array.isArray(raw.to) ? raw.to : String(raw.to ?? "").split(/[\s,;]+/)).map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
  if (!to.length) return "Choose who gets the daily update.";
  if (to.length > 3) return "Up to 3 people can get the daily update.";
  if (to.some((e) => !EMAIL.test(e))) return "Check the email addresses.";
  if (to.some((e) => !allowed.has(e))) return "The daily update can only go to people already on this request (a signer, a copy or a key controller).";
  const time = String(raw.time ?? "").trim();
  if (!DAILY_TIME.test(time)) return "Choose a time on the hour or half hour, e.g. 17:30.";
  const title = String(raw.title ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return { to, time, ...(title ? { title } : {}) };
}

/** The setting now in force (the last line wins; "off" stops it). */
export function dailyOf(events: Pick<SignEvent, "event" | "detail">[]): DailyUpdate | null {
  const line = events.filter((e) => e.event === "daily_update").pop();
  if (!line?.detail || line.detail === "off") return null;
  try {
    const v = JSON.parse(line.detail) as DailyUpdate;
    return Array.isArray(v.to) && v.to.length && DAILY_TIME.test(v.time) ? v : null;
  } catch {
    return null;
  }
}

const SGT_MS = 8 * 3_600_000;
/** Singapore's date ("2026-12-29") and the half-hour slot ("17:30") for a moment. */
export function sgtSlot(now: number): { day: string; slot: string } {
  const d = new Date(now + SGT_MS);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = d.getUTCMinutes() < 30 ? "00" : "30";
  return { day: d.toISOString().slice(0, 10), slot: `${hh}:${mm}` };
}

/** Due now: the slot matches and it has not gone out today. The job may run a few minutes late. */
export function dueNow(u: DailyUpdate, events: Pick<SignEvent, "event" | "detail">[], now: number): boolean {
  const { day, slot } = sgtSlot(now);
  if (slot !== u.time) return false;
  return !events.some((e) => e.event === "daily_update_sent" && (e.detail ?? "").startsWith(`${day} `));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function when(iso: string): string {
  const d = new Date(Date.parse(iso) + SGT_MS);
  const h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${h % 12 || 12}:${m}${h < 12 ? "am" : "pm"}`;
}
function longDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${LONG[(m ?? 1) - 1]} ${y}`;
}
const timeWords = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${(h ?? 0) % 12 || 12}:${String(m).padStart(2, "0")}${(h ?? 0) < 12 ? "am" : "pm"}`;
};

type Row = { step: number; who: string; role: string; status: string; note: string; done: boolean };

/** One row per person, in signing order: what they are asked to do and where they are. */
export function rowsOf(signers: Signer[], order: Order, events: Pick<SignEvent, "event" | "signer_id">[]): Row[] {
  return [...signers].sort((a, b) => a.position - b.position).map((s, i) => {
    const approver = approvesOnly(order, s.position);
    const fill = (order.fill ?? []).includes(s.position);
    const did = events.some((e) => e.signer_id === s.id && (e.event === "approved" || e.event === "signed" || e.event === "filled"));
    const done = s.status === "signed" || did;
    const role = approver ? "Approves" : fill ? "Fills in (e.g. the date)" : "Signs";
    const status = done ? (approver ? "Approved" : fill ? "Done" : "Signed") : s.status === "invited" ? (s.viewed_at ? "Opened" : "Not opened yet") : "Waiting";
    const note = done && s.signed_at ? when(s.signed_at) : s.status === "invited" ? (s.viewed_at ? when(s.viewed_at) : s.invited_at ? `Email sent ${when(s.invited_at)}` : "") : "Their turn comes later";
    return { step: i + 1, who: s.name, role: s.role && s.role !== "Signer" ? `${role} · ${s.role}` : role, status, note, done };
  });
}

/** The email for one person. */
export function dailyEmail(p: { env: Pick<Envelope, "title">; u: DailyUpdate; rows: Row[]; toName: string; now: number; button?: string | null }): { subject: string; html: string; text: string } {
  const title = p.u.title || p.env.title;
  const { day } = sgtSlot(p.now);
  const asAt = `${longDay(day)}, ${timeWords(p.u.time)}`;
  const done = p.rows.filter((r) => r.done).length;
  const first = p.toName.trim().split(/\s+/)[0] || "there";
  const left = p.rows.filter((r) => !r.done && r.role.startsWith("Signs")).map((r) => r.who);
  const A = "font-family:Arial,Helvetica,sans-serif;";
  const INK = "#1a1a1a", TXT = "#3d3d3d", MUTE = "#8a8a8a", LINE = "#ebe9e4", GOLD = "#c9a227", SOFT = "#faf9f6";
  const pill = (t: string) => {
    const [bg, fg] = t === "Approved" || t === "Signed" || t === "Done" ? ["#e6f4ea", "#1e6b35"] : t === "Opened" ? ["#fdf3d8", "#7a5a10"] : t === "Waiting" ? ["#f1f0ec", "#6b6b6b"] : ["#eef1f6", "#3b4a63"];
    return `<span style="display:inline-block;padding:3px 9px;border-radius:10px;background-color:${bg};${A}font-size:11px;line-height:16px;font-weight:bold;color:${fg};white-space:nowrap;">${esc(t)}</span>`;
  };
  const TH = `padding:10px 12px;background-color:${SOFT};border-bottom:1px solid ${LINE};${A}font-size:11px;line-height:16px;font-weight:bold;letter-spacing:0.6px;color:${MUTE};text-transform:uppercase;`;
  const td = (i: number, extra = "") => `padding:12px;${i ? `border-top:1px solid ${LINE};` : ""}${A}font-size:13px;line-height:20px;color:${TXT};vertical-align:top;${extra}`;
  const table =
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid ${LINE};border-radius:10px;border-collapse:separate;overflow:hidden;">` +
    `<tr><td style="${TH}width:40px;">Step</td><td style="${TH}">Who</td><td style="${TH}width:130px;">Status</td></tr>` +
    p.rows
      .map((r, i) => `<tr><td style="${td(i, `font-weight:bold;color:${INK};`)}">${r.step}</td><td style="${td(i)}"><b style="color:${INK};">${esc(r.who)}</b><br><span style="color:${MUTE};font-size:12px;">${esc(r.role)}</span></td><td style="${td(i)}">${pill(r.status)}${r.note ? `<br><span style="display:block;margin-top:5px;color:${MUTE};font-size:12px;">${esc(r.note)}</span>` : ""}</td></tr>`)
      .join("") +
    `</table>`;
  const pct = Math.max(2, Math.round((done / Math.max(1, p.rows.length)) * 100));
  const bar = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 16px 0;"><tr><td style="${A}font-size:13px;line-height:18px;color:${INK};font-weight:bold;padding-bottom:6px;">${done} of ${p.rows.length} steps done</td></tr><tr><td style="background-color:${LINE};border-radius:4px;height:8px;font-size:1px;line-height:1px;"><table role="presentation" width="${pct}%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:${GOLD};border-radius:4px;height:8px;font-size:1px;line-height:1px;">&nbsp;</td></tr></table></td></tr></table>`;
  const next = left.length
    ? `Still to sign: <b style="color:${INK};">${esc(left.join(" and "))}</b>. Each signer can sign from their own signing email from FD Sign (subject &ldquo;Founders Doc sent you a document to sign&rdquo;). Before signing, FD Sign emails a 6-digit verification code. Once everyone has signed, everyone receives the signed copy.`
    : `Everyone has signed. The last steps are being completed, and everyone will receive the signed copy.`;
  const p1 = (t: string, last = false) => `<p style="margin:0 0 ${last ? 0 : 14}px 0;${A}font-size:14px;line-height:22px;color:${TXT};">${t}</p>`;
  const card = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;background-color:#ffffff;border:1px solid ${LINE};border-radius:12px;">
<tr><td height="4" style="height:4px;background-color:${GOLD};border-radius:12px 12px 0 0;font-size:1px;line-height:1px;">&nbsp;</td></tr>
<tr><td style="padding:26px 40px 0 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle"><img src="https://foundersdoc.com/email/hitpay-esop/fd-logo.png" width="130" height="24" alt="Founders Doc" style="display:block;width:130px;height:24px;border:0;"></td><td valign="middle" align="right" style="${A}font-size:12px;line-height:16px;color:${MUTE};">FD Legal Team</td></tr></table></td></tr>
<tr><td style="padding:28px 40px 22px 40px;border-bottom:1px solid ${LINE};"><p style="margin:0 0 8px 0;${A}font-size:11px;line-height:16px;font-weight:bold;letter-spacing:1.6px;color:${GOLD};">SIGNING UPDATE</p><p style="margin:0 0 6px 0;${A}font-size:22px;line-height:28px;font-weight:bold;color:${INK};">${esc(title)}: where signing stands</p><p style="margin:0;${A}font-size:13px;line-height:20px;color:${MUTE};">As at ${esc(asAt)} (Singapore time)</p></td></tr>
<tr><td style="padding:26px 40px 0 40px;">${p1(`Hi ${esc(first)},`)}${p1(`Here is today&rsquo;s update on the signing of ${esc(title)} on FD Sign.`)}${bar}${table}</td></tr>
<tr><td style="padding:22px 40px 0 40px;"><p style="margin:0 0 10px 0;${A}font-size:15px;line-height:20px;font-weight:bold;color:${INK};">Next step</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;"><tr><td style="border-left:3px solid ${GOLD};background-color:${SOFT};border-radius:0 8px 8px 0;padding:16px;${A}font-size:14px;line-height:22px;color:${TXT};">${next}</td></tr></table></td></tr>
${p.button ? `<tr><td style="padding:18px 40px 0 40px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:${INK};border-radius:8px;"><a href="${esc(p.button)}" style="display:inline-block;padding:13px 26px;${A}font-size:14px;line-height:18px;font-weight:bold;color:#ffffff;text-decoration:none;">Review and sign &rarr;</a></td></tr></table><p style="margin:8px 0 0 0;${A}font-size:12px;line-height:18px;color:${MUTE};">This is your personal signing link. Please do not forward this email.</p></td></tr>` : ""}
<tr><td style="padding:24px 40px 0 40px;">${p1(`We will send you this update at ${timeWords(p.u.time)} (Singapore time) each day until everyone has signed. Please reply to this email if you have any questions.`)}<p style="margin:0;${A}font-size:14px;line-height:22px;color:${TXT};">Warm regards,</p><p style="margin:2px 0 0 0;${A}font-size:14px;line-height:22px;font-weight:bold;color:${INK};">FD Legal Team</p><p style="margin:0;${A}font-size:13px;line-height:20px;color:${MUTE};">Founders Doc &middot; <a href="https://foundersdoc.com" style="color:${MUTE};text-decoration:underline;">foundersdoc.com</a></p></td></tr>
<tr><td style="padding:24px 40px 30px 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${LINE};padding-top:16px;${A}font-size:10px;line-height:15px;color:#9a9a96;"><b style="color:#6f6f6b;">Confidentiality notice:</b> This message is intended only for the individual or entity to which it is addressed and may contain privileged and confidential information. If you are not the intended recipient, please notify us by return email, delete this message, and do not disseminate, distribute or copy any information contained herein.</td></tr></table></td></tr></table>`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Signing update</title></head><body style="margin:0;padding:0;background-color:#f4f4f2;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#f4f4f2;"><tr><td align="center" style="padding:28px 10px;">${card}</td></tr></table></body></html>`;
  const text = [
    `Hi ${first},`, "", `Here is today's update on the signing of ${title} on FD Sign (as at ${asAt}, Singapore time).`, "", `${done} of ${p.rows.length} steps done`,
    ...p.rows.map((r) => `${r.step}. ${r.who} (${r.role}): ${r.status}${r.note ? ` - ${r.note}` : ""}`), "",
    left.length ? `Still to sign: ${left.join(" and ")}. Each signer can sign from their own signing email from FD Sign.` : "Everyone has signed.", "",
    ...(p.button ? [`Review and sign: ${p.button}`, "This is your personal signing link. Please do not forward this email.", ""] : []),
    `We will send you this update at ${timeWords(p.u.time)} (Singapore time) each day until everyone has signed.`, "", "Warm regards,", "FD Legal Team", "Founders Doc",
  ].join("\n");
  return { subject: `Signing update: ${title}, ${longDay(day)}`, html, text };
}
