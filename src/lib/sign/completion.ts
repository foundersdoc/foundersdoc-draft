import type { SignEvent } from "./store";

/**
 * 0481 (Rachel, 30 Dec 2026: "when I approve the envelope there should also be a question for me asking: who is the
 * client & who do I want to give live update permission and who should receive the special email at the end (on top
 * of the normal notification saying all signed)"; 30 Dec: "pretty standard language … So we can auto send to clients
 * next time … dont tailor too much").
 *
 * Founders Doc's approver answers three questions once they have approved. The answers are kept as one
 * "completion_setup" line in the audit trail (the last line wins):
 *   client  who the client is (shown in the completion email)
 *   live    who gets live updates: a status email after each signature (key controllers) and the daily update
 *   to      who gets the completion email at the end, with a private link to the signed copy and its certificate
 * Pure (no server code), so the questions and the email can be tested and previewed on their own.
 */

export type CompletionSetup = { client: string; live: string[]; time: string; to: string[] };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TIME = /^([01]\d|2[0-3]):(00|30)$/;
const list = (v: unknown) => [...new Set((Array.isArray(v) ? v : String(v ?? "").split(/[\s,;]+/)).map((e) => String(e).trim().toLowerCase()).filter(Boolean))];

/** Check the approver's answers. Returns the tidy setup, or what to fix. */
export function cleanSetup(raw: { client?: unknown; live?: unknown; time?: unknown; to?: unknown }): CompletionSetup | string {
  const client = String(raw.client ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  const live = list(raw.live);
  const to = list(raw.to);
  if (!client) return "Who is the client? For example the company's name.";
  if ([...live, ...to].some((e) => !EMAIL.test(e) || e.length > 200)) return "Check the email addresses.";
  if (live.length > 3) return "Up to 3 people can get live updates.";
  if (to.length > 10) return "Up to 10 people can get the completion email.";
  const time = String(raw.time ?? "17:30").trim();
  if (live.length && !TIME.test(time)) return "Choose a time on the hour or half hour, e.g. 17:30.";
  return { client, live, time: TIME.test(time) ? time : "17:30", to };
}

/** The answers now in force. */
export function setupOf(events: Pick<SignEvent, "event" | "detail">[]): CompletionSetup | null {
  const line = events.filter((e) => e.event === "completion_setup").pop();
  if (!line?.detail) return null;
  try {
    const v = cleanSetup(JSON.parse(line.detail));
    return typeof v === "string" ? null : v;
  } catch {
    return null;
  }
}

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "30 December 2026" in Singapore */
export const longDay = (iso: string) => {
  const d = new Date(Date.parse(iso) + 8 * 3_600_000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

export interface CompletionPerson {
  name: string;
  role: string;
  does: "sign" | "approve" | "fill";
  signedAt: string | null;
}

/**
 * The completion email (the approved "Signing complete" design, 30 Dec 2026), in standard wording for any client.
 * `name` is the recipient's name if known ("" = "Dear Sir or Madam"). Approvers are not listed as signatories.
 */
export function completionMail(p: { title: string; client: string; name: string; completedAt: string; people: CompletionPerson[]; link: string; fileName: string }) {
  const A = "font-family:Arial,Helvetica,sans-serif;";
  const INK = "#1a1a1a";
  const TXT = "#3d3d3d";
  const MUTE = "#8a8a8a";
  const LINE = "#ebe9e4";
  const GOLD = "#c9a227";
  const SOFT = "#faf9f6";
  const first = p.name.trim().split(/\s+/)[0] ?? "";
  const dear = first && !/^founders$/i.test(first) ? `Dear ${first},` : "Dear Sir or Madam,";
  const on = longDay(p.completedAt);
  const signers = p.people.filter((x) => x.does !== "approve");
  const title = esc(p.title);
  const client = esc(p.client);
  const para = (t: string, last = false) => `<p style="margin:0 0 ${last ? 0 : 14}px 0;${A}font-size:14px;line-height:22px;color:${TXT};">${t}</p>`;
  const ok = (t: string) =>
    `<span style="display:inline-block;padding:3px 9px;border-radius:10px;background-color:#e6f4ea;${A}font-size:11px;line-height:16px;font-weight:bold;color:#1e6b35;white-space:nowrap;">${t}</span>`;
  const K = `padding:12px 8px 12px 14px;${A}font-size:12px;line-height:20px;color:${MUTE};vertical-align:top;width:26%;font-weight:bold;`;
  const V = `padding:12px 14px 12px 8px;${A}font-size:13px;line-height:20px;color:${TXT};vertical-align:top;width:74%;`;
  const who = signers
    .map((s) => `<b style="color:${INK};">${esc(s.name)}</b>${s.role ? `, ${esc(s.role)}` : ""}<br><span style="color:${MUTE};font-size:12px;">${s.does === "fill" ? "Completed" : "Signed"}${s.signedAt ? ` ${longDay(s.signedAt)}` : ""}</span>`)
    .join("<br>");
  const rows: Array<[string, string]> = [
    ["Document", `<b style="color:${INK};">${title}</b>`],
    ["Client", client],
    ["Signed by", who || "&ndash;"],
    ["Status", ok("Fully signed")],
    ["Record", "Signed electronically on FD Sign. The signed copy includes the signing certificate, the audit trail of each signature."],
  ];
  const table =
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid ${LINE};border-radius:10px;border-collapse:separate;overflow:hidden;table-layout:fixed;">` +
    rows.map(([k, v], i) => `<tr><td width="26%" style="${K}${i ? `border-top:1px solid ${LINE};` : ""}">${k}</td><td width="74%" style="${V}${i ? `border-top:1px solid ${LINE};` : ""}">${v}</td></tr>`).join("") +
    "</table>";
  const file = esc(p.fileName);
  const bar =
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 18px 0;"><tr><td style="border:1px solid ${LINE};border-radius:10px;background-color:${SOFT};padding:14px 16px;">` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle" style="width:40px;"><div style="width:32px;height:40px;border-radius:4px;background-color:#ffffff;border:1px solid ${LINE};${A}font-size:9px;line-height:40px;font-weight:bold;color:#a33a2b;text-align:center;">PDF</div></td>` +
    `<td valign="middle" style="padding-left:12px;${A}"><p style="margin:0;font-size:13px;line-height:19px;font-weight:bold;color:${INK};">Fully signed copy</p><p style="margin:2px 0 0 0;font-size:12px;line-height:18px;color:${MUTE};">${file} (with signing certificate)</p></td></tr></table></td></tr></table>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 6px 0;"><tr><td bgcolor="${INK}" style="background-color:${INK};border-radius:8px;"><a href="${esc(p.link)}" target="_blank" style="display:inline-block;padding:12px 22px;${A}font-size:14px;line-height:18px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px;">Download the signed copy &rarr;</a></td></tr></table>` +
    `<p style="margin:0 0 18px 0;${A}font-size:12px;line-height:18px;color:${MUTE};">Your personal link from FD Sign. Please do not forward it.</p>`;
  const card = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;background-color:#ffffff;border:1px solid ${LINE};border-radius:12px;">
<tr><td height="4" style="height:4px;background-color:${GOLD};border-radius:12px 12px 0 0;font-size:1px;line-height:1px;">&nbsp;</td></tr>
<tr><td style="padding:26px 40px 0 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle"><img src="https://foundersdoc.com/email/hitpay-esop/fd-logo.png" width="130" height="24" alt="Founders Doc" style="display:block;width:130px;height:24px;border:0;"></td>
<td valign="middle" align="right" style="${A}font-size:12px;line-height:16px;color:${MUTE};">FD Legal Team</td></tr></table></td></tr>
<tr><td style="padding:28px 40px 22px 40px;border-bottom:1px solid ${LINE};">
<p style="margin:0 0 8px 0;${A}font-size:11px;line-height:16px;font-weight:bold;letter-spacing:1.6px;color:${GOLD};">SIGNING COMPLETE</p>
<p style="margin:0 0 6px 0;${A}font-size:22px;line-height:28px;font-weight:bold;color:${INK};">${title}<br><span style="color:#1e6b35;">&#10003; Fully Signed</span></p>
<p style="margin:0;${A}font-size:13px;line-height:20px;color:${MUTE};">${client} &middot; Completed on ${on}</p></td></tr>
<tr><td style="padding:26px 40px 0 40px;">${para(esc(dear))}
${para(`We are pleased to confirm that signing is complete: all parties have signed the ${title}.`)}
${para("You can download the fully signed copy, with its signing certificate, using the button below. A summary is set out below.")}${bar}${table}</td></tr>
<tr><td style="padding:24px 40px 0 40px;">${para("We recommend that you keep the signed copy for your own records. If you have any questions, please reply to this email and we will be happy to help.")}
<p style="margin:0;${A}font-size:14px;line-height:22px;color:${TXT};">Kind regards,</p>
<p style="margin:2px 0 0 0;${A}font-size:14px;line-height:22px;font-weight:bold;color:${INK};">FD Legal Team</p>
<p style="margin:0;${A}font-size:13px;line-height:20px;color:${MUTE};">Founders Doc &middot; <a href="https://foundersdoc.com" style="color:${MUTE};text-decoration:underline;">foundersdoc.com</a></p></td></tr>
<tr><td style="padding:24px 40px 30px 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${LINE};padding-top:16px;${A}font-size:10px;line-height:15px;color:#9a9a96;">
<b style="color:#6f6f6b;">Confidentiality notice:</b> This message is intended only for the individual or entity to which it is addressed and may contain privileged and confidential information. If you are not the intended recipient, please notify us by return email, delete this message, and do not disseminate, distribute or copy any information contained herein.</td></tr></table></td></tr></table>`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>Signing complete</title></head><body style="margin:0;padding:0;background-color:#f4f4f2;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#f4f4f2;"><tr><td align="center" style="padding:28px 10px;">${card}</td></tr></table></body></html>`;
  const text = [
    dear,
    "",
    `We are pleased to confirm that signing is complete: all parties have signed the ${p.title}.`,
    "",
    "You can download the fully signed copy, with its signing certificate, using the link below. A summary is set out below.",
    "",
    `Document: ${p.title}`,
    `Client: ${p.client}`,
    `Signed by: ${signers.map((s) => `${s.name}${s.role ? `, ${s.role}` : ""} (${s.does === "fill" ? "completed" : "signed"}${s.signedAt ? ` ${longDay(s.signedAt)}` : ""})`).join("; ") || "-"}`,
    "Status: Fully signed",
    "Record: Signed electronically on FD Sign. The signed copy includes the signing certificate, the audit trail of each signature.",
    "",
    `Download the signed copy: ${p.link}`,
    "",
    "We recommend that you keep the signed copy for your own records. If you have any questions, please reply to this email and we will be happy to help.",
    "",
    "Kind regards,",
    "FD Legal Team",
    "Founders Doc",
  ].join("\n");
  return { subject: `Signing complete: ${p.title}`, html, text };
}
