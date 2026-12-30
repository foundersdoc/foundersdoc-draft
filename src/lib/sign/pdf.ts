import "server-only";
import { createHash } from "node:crypto";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Envelope, SignEvent, SignField, Signer } from "./store";
import { dateTimeSgt, historyOf, type HistoryKind } from "./audit-view";

/**
 * The signed PDF: the original pages with each signature stamped into its
 * box ON THE LINE (113: boxes placed by Founders Doc, drag-and-resize), then
 *   - an AUDIT TRAIL page: every event (sent, viewed, signed, completed) with
 *     time, IP and browser, and the SHA-256 fingerprint of the original.
 * Built on request from what is stored, so the signed copy can always be
 * re-made and checked against the original's fingerprint.
 *
 * Standard PDF fonts cover Western European letters only, so other accents
 * are written without them (Hà Văn Thao -> Ha Van Thao) on these two pages.
 */

export const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

export async function pageCount(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

/** Text the standard fonts can draw. */
export function pdfText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, (c) => (c === "đ" ? "d" : "D"))
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
}

const SGT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
export const sgt = (iso: string | null) => (iso ? `${SGT.format(new Date(iso))} SGT` : "-");

/**
 * 0467 (Rachel, 30 Dec 2026, on the certificate): who did a step that is not a signer's. The request being sent is shown
 * under the sender's name as typed when sending (e.g. "Founders Doc"), never the email of the account that was logged
 * in; other steps keep what they record (e.g. who a copy went to), or "Founders Doc".
 */
export function byLine(e: { event: string; detail: string | null }, senderName: string | null | undefined): string {
  if (e.event === "created" || e.event === "drafted") return (senderName ?? "").trim() || "Founders Doc";
  return e.detail ?? "Founders Doc";
}


function wrap(text: string, font: PDFFont, size: number, width: number, t: (s: string) => string = pdfText): string[] {
  const out: string[] = [];
  /* split before cleaning: the standard-font clean-up turns a line break into "?" */
  for (const para of text.split("\n").map(t)) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

export async function buildSignedPdf(input: {
  original: Uint8Array;
  envelope: Envelope;
  signers: Signer[];
  pngs: Map<string, Uint8Array>;
  events: SignEvent[];
  fields?: SignField[];
  /** false = the signed document only (e.g. the certificate), without the audit trail page */
  audit?: boolean;
  /** fonts with full accents (Liberation Sans / Serif Italic); without them, the standard fonts drop accents */
  fontBytes?: { regular: Uint8Array; bold: Uint8Array; script: Uint8Array } | null;
  /** 0467: the sender's name as typed when sending (shown on the certificate in place of a login email) */
  senderName?: string | null;
}): Promise<Uint8Array> {
  const { envelope, signers, pngs, events } = input;
  const fields = input.fields ?? [];
  const doc = await PDFDocument.load(input.original, { ignoreEncryption: true });
  const fb = input.fontBytes;
  if (fb) doc.registerFontkit(fontkit);
  const font = fb ? await doc.embedFont(fb.regular, { subset: true }) : await doc.embedFont(StandardFonts.Helvetica);
  const bold = fb ? await doc.embedFont(fb.bold, { subset: true }) : await doc.embedFont(StandardFonts.HelveticaBold);
  const script = fb ? await doc.embedFont(fb.script, { subset: true }) : await doc.embedFont(StandardFonts.TimesRomanItalic);
  /* with full fonts keep accents (e.g. Vietnamese names); otherwise reduce to what the standard fonts can draw */
  const T = fb ? (v: string) => v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "") : pdfText;
  const first = doc.getPage(0);
  const { width: W, height: H } = first.getSize();
  const M = 56;
  const ink = rgb(0.06, 0.06, 0.06);
  const grey = rgb(0.4, 0.4, 0.4);
  const line = rgb(0.84, 0.84, 0.82);
  const gold = rgb(0.95, 0.75, 0.29);



  const images = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>();
  for (const s of signers) {
    const png = pngs.get(s.id);
    if (s.status === "signed" && s.signature_kind === "draw" && png) images.set(s.id, await doc.embedPng(png));
  }
  const blue = rgb(0.05, 0.1, 0.35);
  const pageCount = doc.getPageCount();

  /* A signature fitted into a rectangle (PDF points, bottom-left origin). */
  const drawSignature = (p: PDFPage, s: Signer, x: number, y: number, w: number, h: number) => {
    const img = images.get(s.id);
    if (img) {
      const scale = Math.min(w / img.width, h / img.height);
      const iw = img.width * scale;
      const ih = img.height * scale;
      p.drawImage(img, { x: x + (w - iw) / 2, y: y + (h - ih) / 2, width: iw, height: ih });
    } else {
      const text = T(s.typed_name || s.name);
      let size = Math.min(h * 0.72, 30);
      while (size > 6 && script.widthOfTextAtSize(text, size) > w) size -= 0.5;
      p.drawText(text, { x: x + (w - script.widthOfTextAtSize(text, size)) / 2, y: y + (h - size) / 2 + size * 0.22, size, font: script, color: blue });
    }
  };
  const drawLineText = (p: PDFPage, text: string, x: number, y: number, w: number, h: number) => {
    const t = T(text);
    let size = Math.min(h * 0.6, 11);
    while (size > 5 && font.widthOfTextAtSize(t, size) > w) size -= 0.5;
    p.drawText(t, { x, y: y + (h - size) / 2 + size * 0.2, size, font, color: ink });
  };

  /* What the signer typed in a text box (Rachel, 11 Nov: "the text is longer than the box"). It wraps onto
     as many lines as the box holds and shrinks to fit, down to 4pt. It never spills outside the box, so it
     can't cover any of the document's own words. The signing page shows the same, as they type. */
  const drawBoxText = (p: PDFPage, text: string, x: number, y: number, w: number, h: number) => {
    const pad = Math.min(2, w * 0.05);
    const width = Math.max(4, w - pad * 2);
    const fits = (size: number) => {
      const lines = wrap(text, font, size, width, T);
      return { lines, ok: lines.length * size * 1.15 <= h && lines.every((l) => font.widthOfTextAtSize(l, size) <= width + 0.01) };
    };
    let size = Math.min(h * 0.6, 11);
    let r = fits(size);
    while (!r.ok && size > 4) r = fits((size = Math.max(4, size - 0.25)));
    if (r.lines.length === 1) {
      p.drawText(r.lines[0], { x: x + pad, y: y + (h - size) / 2 + size * 0.2, size, font, color: ink });
      return;
    }
    const lead = size * 1.15;
    const top = y + h - (h - r.lines.length * lead) / 2; // the block centred in the box
    r.lines.forEach((l, i) => p.drawText(l, { x: x + pad, y: top - (i + 1) * lead + size * 0.25, size, font, color: ink }));
  };

  /* ── stamp each signed box on its page ──────────────────────────────── */
  const placed = new Set<number>();
  for (const f of fields) {
    const s = signers.find((x) => x.position === f.position);
    if (!s || s.status !== "signed" || f.page < 1 || f.page > pageCount) continue;
    const p = doc.getPage(f.page - 1);
    const { width: pw, height: ph } = p.getSize();
    const x = f.x * pw;
    const w = f.w * pw;
    const h = f.h * ph;
    const y = ph - (f.y + f.h) * ph;
    if (f.kind === "signature") {
      drawSignature(p, s, x, y, w, h);
      placed.add(s.position);
    } else if (f.kind === "date") {
      drawLineText(p, sgt(s.signed_at).replace(/, \d\d:\d\d:\d\d SGT$/, ""), x, y, w, h);
    } else if (f.kind === "initials") {
      /* initials from the name they signed with, in the signature style */
      const ini = T(s.typed_name || s.name)
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0]!.toUpperCase())
        .join("")
        .slice(0, 4);
      let size = Math.min(h * 0.72, 24);
      while (size > 6 && script.widthOfTextAtSize(ini, size) > w) size -= 0.5;
      p.drawText(ini, { x: x + (w - script.widthOfTextAtSize(ini, size)) / 2, y: y + (h - size) / 2 + size * 0.22, size, font: script, color: blue });
    } else if (f.kind === "text") {
      if (f.value) drawBoxText(p, f.value, x, y, w, h);
    } else if (f.kind === "checkbox") {
      const sq = Math.min(w, h);
      const bx = x + (w - sq) / 2, by = y + (h - sq) / 2;
      p.drawRectangle({ x: bx, y: by, width: sq, height: sq, borderColor: grey, borderWidth: 0.6 });
      if (f.value === "yes") {
        const t = Math.max(0.9, sq * 0.12);
        p.drawLine({ start: { x: bx + sq * 0.2, y: by + sq * 0.52 }, end: { x: bx + sq * 0.42, y: by + sq * 0.26 }, thickness: t, color: blue });
        p.drawLine({ start: { x: bx + sq * 0.42, y: by + sq * 0.26 }, end: { x: bx + sq * 0.82, y: by + sq * 0.8 }, thickness: t, color: blue });
      }
    } else {
      drawLineText(p, s.name, x, y, w, h);
    }
  }

  if (input.audit === false) return doc.save();

  /* ── signing certificate (0469): a cover with a completion seal, the signers at a glance, the technical record, then
     the document's history as a timeline. FD's own look (gold accents), clean and easy to read. ── */
  const dark = rgb(0.09, 0.09, 0.09);
  const soft = rgb(0.98, 0.976, 0.965);
  const goldSoft = rgb(0.965, 0.937, 0.843);
  const goldInk = rgb(0.54, 0.43, 0.07);
  const green = rgb(0.12, 0.42, 0.21);
  const greenSoft = rgb(0.9, 0.96, 0.92);
  const done = envelope.status === "completed";
  /* a rounded box (pdf-lib draws square ones): x, y = bottom-left */
  const box = (p: PDFPage, x: number, yb: number, w: number, h: number, fill = soft, border = line, r = 6) =>
    p.drawSvgPath(`M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`, { x, y: yb + h, color: fill, borderColor: border, borderWidth: 0.6 });
  const caps = (p: PDFPage, t: string, x: number, yy: number, c = grey, size = 6.8) => p.drawText(t.toUpperCase(), { x, y: yy, size, font: bold, color: c });
  const head = (p: PDFPage, cont = false) => {
    p.drawRectangle({ x: 0, y: H - 5, width: W, height: 5, color: gold });
    p.drawRectangle({ x: M, y: H - M - 4, width: 46, height: 18, color: dark });
    p.drawText("FD SIGN", { x: M + 6, y: H - M + 1, size: 7.5, font: bold, color: rgb(1, 1, 1) });
    const t = cont ? "SIGNING CERTIFICATE (CONTINUED)" : "SIGNING CERTIFICATE · AUDIT TRAIL";
    caps(p, t, W - M - bold.widthOfTextAtSize(t, 6.8), H - M + 2);
    return H - M - 30;
  };
  const foot = (p: PDFPage) => {
    p.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: line });
    p.drawText(T(`FD Sign by Founders Doc  ·  Signing certificate  ·  Document ID ${envelope.id.toUpperCase()}`), { x: M, y: 26, size: 7, font, color: grey });
  };
  let page = doc.addPage([W, H]);
  let y = head(page);

  /* title and the completion seal */
  page.drawText("Signing certificate", { x: M, y: y - 8, size: 21, font: bold, color: ink });
  const tl = wrap(envelope.title, bold, 11, W - 2 * M - 100, T);
  tl.forEach((l, i) => page.drawText(l, { x: M, y: y - 30 - i * 14, size: 11, font: bold, color: ink }));
  page.drawText(T(envelope.file_name), { x: M, y: y - 30 - tl.length * 14, size: 8.5, font, color: grey });
  const sx = W - M - 36, sy = y - 22;
  const sealC = done ? green : goldInk;
  page.drawCircle({ x: sx, y: sy, size: 33, color: done ? greenSoft : goldSoft, borderColor: sealC, borderWidth: 1.2 });
  page.drawCircle({ x: sx, y: sy, size: 28, borderColor: sealC, borderWidth: 0.4 });
  page.drawSvgPath(done ? "M -6 0.5 L -1.8 4.6 L 6.4 -4.4" : "M 0 -5 L 0 1 M 0 4 L 0 4.6", { x: sx, y: sy + 9, borderColor: sealC, borderWidth: 1.8 });
  const sealT = done ? "COMPLETED" : "IN PROGRESS";
  page.drawText(sealT, { x: sx - bold.widthOfTextAtSize(sealT, 6.8) / 2, y: sy - 9, size: 6.8, font: bold, color: sealC });
  const sealD = done && envelope.completed_at ? dateTimeSgt(envelope.completed_at).date.toUpperCase() : "";
  if (sealD) page.drawText(sealD, { x: sx - font.widthOfTextAtSize(sealD, 6) / 2, y: sy - 18, size: 6, font, color: sealC });
  y -= 62 + tl.length * 14;

  /* three facts at a glance */
  const cw = (W - 2 * M - 20) / 3;
  const sent = dateTimeSgt(envelope.created_at);
  const fin = envelope.completed_at ? dateTimeSgt(envelope.completed_at) : null;
  const cards: Array<[string, string, string]> = [
    ["Sent", sent.date, sent.time],
    ["Completed", fin ? fin.date : "Not yet", fin ? fin.time : "Waiting for signatures"],
    ["People", `${signers.length} ${signers.length === 1 ? "person" : "people"}`, `${signers.filter((x) => x.status === "signed").length} of ${signers.length} done`],
  ];
  cards.forEach(([k, v, sub], i) => {
    const x = M + i * (cw + 10);
    box(page, x, y - 50, cw, 50);
    caps(page, k, x + 12, y - 16);
    page.drawText(T(v), { x: x + 12, y: y - 31, size: 10.5, font: bold, color: ink });
    page.drawText(T(sub), { x: x + 12, y: y - 43, size: 7.5, font, color: grey });
  });
  y -= 74;

  /* the people, two to a row */
  page.drawText("Signers", { x: M, y, size: 11, font: bold, color: ink });
  y -= 12;
  const did = (id: string) => (events.some((e) => e.signer_id === id && e.event === "approved") ? "Approved" : events.some((e) => e.signer_id === id && e.event === "filled") ? "Filled in" : "Signed");
  const pw = (W - 2 * M - 12) / 2;
  const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  signers.slice().sort((a, b) => a.position - b.position).forEach((s, i) => {
    const col = i % 2;
    if (col === 0 && i > 0) y -= 74;
    if (col === 0 && y - 68 < 70) {
      foot(page);
      page = doc.addPage([W, H]);
      y = head(page, true);
    }
    const x = M + col * (pw + 12);
    box(page, x, y - 68, pw, 68, rgb(1, 1, 1));
    page.drawCircle({ x: x + 22, y: y - 22, size: 12, color: goldSoft });
    const it = T(ini(s.name));
    page.drawText(it, { x: x + 22 - bold.widthOfTextAtSize(it, 8) / 2, y: y - 25, size: 8, font: bold, color: goldInk });
    page.drawText(T(s.name).slice(0, 40), { x: x + 42, y: y - 18, size: 9.5, font: bold, color: ink });
    const fit = (t: string, size: number, w: number) => {
      let v = T(t);
      while (v.length > 3 && font.widthOfTextAtSize(v, size) > w) v = v.slice(0, -2);
      return v === T(t) ? v : `${v.trimEnd()}...`;
    };
    if (s.role) page.drawText(fit(s.role, 7.5, pw - 54), { x: x + 42, y: y - 30, size: 7.5, font, color: grey });
    page.drawText(fit(s.email, 7.5, pw - 54), { x: x + 42, y: y - (s.role ? 40 : 30), size: 7.5, font, color: grey });
    const ok = s.status === "signed";
    const word = ok ? `${did(s.id)} ${s.signed_at ? `${dateTimeSgt(s.signed_at).date}, ${dateTimeSgt(s.signed_at).time.slice(0, 5)} SGT` : ""}` : "Not done yet";
    if (ok) page.drawSvgPath("M 0 -2.6 L 2.2 -0.4 L 6.4 -5", { x: x + 42, y: y - 53, borderColor: green, borderWidth: 1.3 });
    page.drawText(T(word), { x: x + (ok ? 52 : 42), y: y - 56, size: 8, font: bold, color: ok ? green : goldInk });
    if (events.some((e) => e.signer_id === s.id && e.event === "code_verified")) {
      const v = "EMAIL VERIFIED";
      const vw = bold.widthOfTextAtSize(v, 5.8);
      box(page, x + pw - 12 - vw - 12, y - 22, vw + 12, 12, greenSoft, greenSoft, 6);
      page.drawText(v, { x: x + pw - 12 - vw - 6, y: y - 18, size: 5.8, font: bold, color: green });
    }
  });
  y -= 92;

  /* the technical record */
  const how = events.some((e) => e.event === "code_verified")
    ? "Each signer opened a private link sent to their email, confirmed a one-time code sent to that email, agreed to sign electronically, and signed (s 8 Electronic Transactions Act 2010, Singapore). Signatures are on the document's signature lines."
    : "Each signer opened a private link, agreed to sign electronically, and signed (s 8 Electronic Transactions Act 2010, Singapore). Signatures are on the document's signature lines.";
  const rec: Array<[string, string]> = [
    ["Document ID", envelope.id.toUpperCase()],
    ["Original SHA-256", envelope.original_sha256],
    ["Pages in original", String(envelope.page_count ?? "-")],
    ["Time zone", "Singapore time (SGT, UTC+8)"],
  ];
  const howLines = wrap(how, font, 8, W - 2 * M - 24, T);
  const recH = 28 + rec.length * 13 + 8 + howLines.length * 10.5 + 10;
  if (y - recH < 70) {
    foot(page);
    page = doc.addPage([W, H]);
    y = head(page, true);
  }
  box(page, M, y - recH, W - 2 * M, recH);
  caps(page, "Record", M + 12, y - 16);
  rec.forEach(([k, v], i) => {
    page.drawText(T(k), { x: M + 12, y: y - 32 - i * 13, size: 8, font: bold, color: ink });
    page.drawText(T(v), { x: M + 120, y: y - 32 - i * 13, size: k === "Original SHA-256" ? 7 : 8, font, color: ink });
  });
  const hy = y - 32 - rec.length * 13 - 6;
  howLines.forEach((l, i) => page.drawText(l, { x: M + 12, y: hy - i * 10.5, size: 8, font, color: grey }));
  y -= recH + 26;

  /* the document's history, as a timeline */
  const historyTitle = (p: PDFPage, yy: number) => {
    p.drawText("Document history", { x: M, y: yy, size: 11, font: bold, color: ink });
    return yy - 26;
  };
  if (y < 160) {
    foot(page);
    page = doc.addPage([W, H]);
    y = head(page, true);
  }
  y = historyTitle(page, y);
  const ICON: Record<HistoryKind, string> = {
    sent: "M -3 3 L 3 -3 M -0.5 -3 L 3 -3 L 3 0.5",
    emailed: "M -3.8 -2.6 L 3.8 -2.6 L 3.8 2.6 L -3.8 2.6 Z M -3.8 -2.6 L 0 0.6 L 3.8 -2.6",
    viewed: "M -4.4 0 Q 0 -4 4.4 0 Q 0 4 -4.4 0 Z M -1.1 0 A 1.1 1.1 0 1 0 1.1 0 A 1.1 1.1 0 1 0 -1.1 0",
    verified: "M -3 0.2 L -0.9 2.3 L 3.2 -2.3",
    locked: "M -3 -0.4 L 3 -0.4 L 3 3.6 L -3 3.6 Z M -1.8 -0.4 L -1.8 -2.2 Q 0 -4.4 1.8 -2.2 L 1.8 -0.4",
    signed: "M -4 1.8 C -2.6 -3.4 -1.1 3.4 0.4 -0.7 C 1.1 -2.2 1.8 0.7 4 -0.4 M -4 3.6 L 4 3.6",
    approved: "M -3 0.2 L -0.9 2.3 L 3.2 -2.3",
    filled: "M -3 3 L -3 1.4 L 1.5 -3.1 L 3.1 -1.5 L -1.4 3 Z",
    added: "M 0 -3 L 0 3 M -3 0 L 3 0",
    copy: "M -3.8 -2.6 L 3.8 -2.6 L 3.8 2.6 L -3.8 2.6 Z M -3.8 -2.6 L 0 0.6 L 3.8 -2.6",
    completed: "M -3.6 0.2 L -1 2.8 L 3.8 -2.8",
    cancelled: "M -2.6 -2.6 L 2.6 2.6 M 2.6 -2.6 L -2.6 2.6",
  };
  const NODE: Record<HistoryKind, ReturnType<typeof rgb>> = {
    sent: dark, emailed: rgb(0.55, 0.55, 0.53), viewed: rgb(0.33, 0.43, 0.58), verified: goldInk, locked: rgb(0.66, 0.2, 0.15),
    signed: green, approved: green, filled: green, added: rgb(0.55, 0.55, 0.53), copy: rgb(0.55, 0.55, 0.53), completed: green, cancelled: rgb(0.66, 0.2, 0.15),
  };
  const LX = M + 104, TXX = LX + 20;
  const textW = W - M - TXX;
  let prev: number | null = null;
  for (const r of historyOf(events, signers, input.senderName)) {
    const lines = wrap(r.text, font, 9, textW, T);
    const rowH = Math.max(36, 6 + lines.length * 12 + (r.meta ? 11 : 0) + 12);
    if (y - rowH < 62) {
      foot(page);
      page = doc.addPage([W, H]);
      y = historyTitle(page, head(page, true));
      prev = null;
    }
    const big = r.kind === "completed";
    const nr = big ? 9.5 : 8;
    if (prev !== null) page.drawLine({ start: { x: LX, y: prev }, end: { x: LX, y: y + 2 + nr }, thickness: 1, color: line });
    page.drawCircle({ x: LX, y: y + 2, size: nr, color: NODE[r.kind] });
    page.drawSvgPath(ICON[r.kind], { x: LX, y: y + 2, borderColor: rgb(1, 1, 1), borderWidth: 1.1 });
    const dt = dateTimeSgt(r.at);
    page.drawText(dt.date, { x: LX - 16 - bold.widthOfTextAtSize(dt.date, 8.5), y: y + 3, size: 8.5, font: bold, color: ink });
    page.drawText(dt.time, { x: LX - 16 - font.widthOfTextAtSize(dt.time, 7.5), y: y - 8, size: 7.5, font, color: grey });
    caps(page, r.label, TXX, y + 5, NODE[r.kind], 6);
    lines.forEach((l, i) => page.drawText(l, { x: TXX, y: y - 6 - i * 12, size: 9, font, color: ink }));
    if (r.meta) page.drawText(T(r.meta), { x: TXX, y: y - 6 - lines.length * 12, size: 7.5, font, color: grey });
    prev = y + 2 - nr;
    y -= rowH;
  }
  /* Anyone who signed but had no box on the document: their signature here. */
  /* 0304: a person who only filled in (no signature kind) never gets a signature drawn for them */
  const unplaced = signers.filter((s) => s.status === "signed" && !!s.signature_kind && !placed.has(s.position));
  if (unplaced.length) {
    y -= 10;
    if (y < 150) {
      foot(page);
      page = doc.addPage([W, H]);
      y = head(page, true);
    }
    page.drawText("Signatures", { x: M, y, size: 9, font: bold, color: grey });
    y -= 12;
    const colW = (W - 2 * M - 24) / 2;
    unplaced.forEach((s, i) => {
      const col = i % 2;
      if (col === 0 && i > 0) y -= 84;
      if (col === 0 && y < 110) {
        foot(page);
        page = doc.addPage([W, H]);
        y = head(page, true);
      }
      const x = M + col * (colW + 24);
      drawSignature(page, s, x, y - 44, Math.min(colW, 220), 40);
      page.drawLine({ start: { x, y: y - 46 }, end: { x: x + Math.min(colW, 220), y: y - 46 }, thickness: 0.6, color: ink });
      page.drawText(T(`${s.name} (${s.role})`), { x, y: y - 58, size: 8.5, font: bold, color: ink });
      page.drawText(T(`Signed ${sgt(s.signed_at)}`), { x, y: y - 70, size: 8, font, color: grey });
    });
  }
  foot(page);

  return doc.save();
}
