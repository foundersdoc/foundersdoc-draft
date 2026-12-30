/**
 * 0469 (Lam, 30 Dec 2026, comparing with Dropbox Sign's: "can we improve our audit trail design… they are so nice"):
 * what the certificate's "Document history" says, one plain sentence per step, in the order it happened. Setup lines
 * (signing order, key controllers, Slack and daily-update settings) and code-sent lines are left out; what a court or
 * a client needs stays in: sent, emailed, viewed, identity confirmed, signed / approved / filled in, copies, completed.
 * The request being sent is shown under the sender's name (0467), never a login email. Pure, so it can be tested.
 */
import type { SignEvent, Signer } from "./store";

export type HistoryKind = "sent" | "emailed" | "viewed" | "verified" | "locked" | "signed" | "approved" | "filled" | "added" | "copy" | "completed" | "cancelled";

export interface HistoryRow {
  kind: HistoryKind;
  /** the small capitals under the icon, e.g. "VIEWED" */
  label: string;
  at: string;
  text: string;
  /** "IP 172.59.212.4 · Safari on iPhone", or "" */
  meta: string;
}

const LABEL: Record<HistoryKind, string> = {
  sent: "SENT", emailed: "EMAILED", viewed: "VIEWED", verified: "VERIFIED", locked: "LOCKED", signed: "SIGNED",
  approved: "APPROVED", filled: "FILLED IN", added: "ADDED", copy: "COPY SENT", completed: "COMPLETED", cancelled: "CANCELLED",
};

/** "Chrome on Windows", "Safari on iPhone": enough to recognise a device, without the full browser string */
export function deviceOf(ua: string | null | undefined): string {
  const u = ua ?? "";
  if (!u) return "";
  const os = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac OS X|Macintosh/.test(u) ? "Mac" : /Linux|X11/.test(u) ? "Linux" : "";
  const br = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /CriOS|Chrome\//.test(u) ? "Chrome" : /FxiOS|Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "";
  return br && os ? `${br} on ${os}` : br || os;
}

const person = (s: Signer | undefined) => (s ? `${s.name}${s.email ? ` (${s.email})` : ""}` : "a signer");

export function historyOf(events: Pick<SignEvent, "event" | "at" | "ip" | "user_agent" | "detail" | "signer_id">[], signers: Signer[], senderName: string | null | undefined): HistoryRow[] {
  const byId = new Map(signers.map((s) => [s.id, s]));
  const sender = (senderName ?? "").trim() || "Founders Doc";
  const rows: HistoryRow[] = [];
  for (const e of events) {
    const s = e.signer_id ? byId.get(e.signer_id) : undefined;
    let kind: HistoryKind | null = null;
    let text = "";
    switch (e.event) {
      case "created": kind = "sent"; text = `Sent for signature by ${sender}`; break;
      case "invited": kind = "emailed"; text = `Signing link emailed to ${person(s)}`; break;
      case "link": kind = "emailed"; text = `New signing link issued to ${person(s)}`; break;
      case "reminded": kind = "emailed"; text = `Reminder emailed to ${person(s)}`; break;
      case "viewed": kind = "viewed"; text = `Viewed by ${person(s)}`; break;
      case "code_verified": kind = "verified"; text = `Identity confirmed by ${s?.name ?? "the signer"} with a one-time code sent to their email`; break;
      case "code_locked": kind = "locked"; text = `Signing link locked after 5 wrong codes (${s?.name ?? "signer"})`; break;
      case "approved": kind = "approved"; text = `Approved by ${person(s)}`; break;
      case "signed": kind = "signed"; text = `Signed by ${person(s)}`; break;
      case "filled": kind = "filled"; text = `Filled in by ${person(s)} (no signature needed)`; break;
      case "fd_signed": kind = "signed"; text = `Signed by ${sender} once, when the signing link was set up`; break;
      case "presigned": kind = "signed"; text = `Already signed by ${sender} on the uploaded document`; break;
      case "supplement": kind = "added"; text = `Document added to the request${e.detail ? `: ${e.detail}` : ""}`; break;
      case "copy_sent": kind = "copy"; text = `Signed copy sent to ${e.detail ?? "a copy recipient"}`; break;
      case "completed": kind = "completed"; text = "The document was completed: all parties have signed"; break;
      case "voided": kind = "cancelled"; text = "The request was cancelled"; break;
      default: kind = null;
    }
    if (!kind) continue;
    const meta = [e.ip ? `IP ${e.ip}` : "", deviceOf(e.user_agent)].filter(Boolean).join("  ·  ");
    rows.push({ kind, label: LABEL[kind], at: e.at, text, meta });
  }
  return rows;
}

/** "30 Dec 2026" and "11:38:27 SGT" for a moment, in Singapore */
export function dateTimeSgt(iso: string): { date: string; time: string } {
  const d = new Date(Date.parse(iso) + 8 * 3_600_000);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`, time: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} SGT` };
}
