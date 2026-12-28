import type { CosecCompany, CosecDocument, CosecInvoice } from "./types";

/**
 * 0449 (Lam, 28 Dec 2026, after "Paid in 2026: S$0.00" on a client that has paid): what the dashboard knows is said
 * plainly, and whether the paper behind it is on file.
 *  - An invoice with no PDF on the dashboard says "Document not uploaded yet" (to everyone), and the team can upload it.
 *  - An invoice confirmed paid with no date on file counts in the year it was issued, said as such.
 *  - Nothing known, nothing shown: no invoices on file says exactly that, not "S$0.00".
 * Pure.
 */

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "INV-1117" matches "Invoice INV-1117", "INV 1117", "INV_1117.pdf", but not "INV-11170". */
export function invoicePattern(number: string): RegExp {
  const m = number.trim().match(/^([A-Za-z]*)[\s_-]*0*(\d[\d-]*)$/);
  if (!m) return new RegExp(`(^|[^A-Za-z0-9])${esc(number.trim())}(?![A-Za-z0-9])`, "i");
  const [, prefix, digits] = m;
  return new RegExp(`(^|[^A-Za-z0-9])${prefix ? `${esc(prefix)}[\\s_-]*` : ""}0*${esc(digits)}(?![0-9])`, "i");
}

/** The invoice's own PDF on the dashboard, if any (the client's file only, never a team-only document). */
export function invoiceDocument(c: CosecCompany, inv: Pick<CosecInvoice, "number">): CosecDocument | undefined {
  const re = invoicePattern(inv.number);
  return (c.data.documents ?? []).find((d) => !d.teamOnly && re.test(`${d.title} ${(d.path ?? "").split("/").pop() ?? ""}`));
}

export type PaidInYear = { amount: number; count: number; undatedAmount: number; undatedCount: number };

/** Paid in a calendar year: invoices paid on a date in that year, plus invoices confirmed paid (no date on file)
 *  that were issued in it. The two are kept apart so the page can say which is which. */
export function paidInYear(invoices: CosecInvoice[], year: string): PaidInYear {
  const dated = invoices.filter((i) => i.paid?.startsWith(year));
  const undated = invoices.filter((i) => !i.paid && i.paidUndated && i.issued.startsWith(year));
  return {
    amount: dated.reduce((n, i) => n + i.amount, 0),
    count: dated.length,
    undatedAmount: undated.reduce((n, i) => n + i.amount, 0),
    undatedCount: undated.length,
  };
}

/** The line under "Paid in <year>". */
export function paidInYearNote(p: PaidInYear, onFile: number): string {
  if (!onFile) return "No invoices on file yet";
  const n = p.count + p.undatedCount;
  if (!n) return "None paid this year on file";
  return `${n} invoice${n === 1 ? "" : "s"}${p.undatedCount ? ` · ${p.undatedCount} confirmed paid, date not on file` : ""}`;
}

/** The document the team uploads for an invoice: titled and filed so the invoice finds it. */
export function invoiceDocumentEntry(inv: Pick<CosecInvoice, "number" | "issued">, path: string, today: string, sha256?: string): CosecDocument {
  return { title: `Invoice ${inv.number}`, folder: "Billing", date: inv.issued, received: today, family: `invoice ${inv.number.toLowerCase()}`, path, sha256 };
}
