import type { CosecCompany, CosecDocument } from "./types";

/** 0452: with billing hidden, an invoice's PDF (Documents, Billing, or named after an invoice) is not the client's to see either. */
export const isBillingDocument = (d: Pick<CosecDocument, "title" | "folder">) => /^billing$/i.test(d.folder) || /(^|[^a-z0-9])inv(oice)?[\s_-]*\d/i.test(d.title);
import type { CosecEmail } from "./emails";

/**
 * 0434: what a client's own login is sent of their file. Pure, so it can be tested.
 *
 * The pages already hide the team's parts from a client; this also keeps them out of what the browser receives,
 * so they cannot be read in the page's code either:
 *   - "to confirm" filings keep their place (the client sees none of them) but lose the team's note;
 *   - the AGM method plans (the constitution review, who was asked) and the sender profile are left out;
 *   - the team's list of the client's addresses (used to sort emails) is left out.
 * Everything the client is meant to see (people, shares, documents, deadlines, invoices, history, requests) stays.
 */
export function forClientView(c: CosecCompany): CosecCompany {
  const d = c.data ?? {};
  const { agmPlans: _plans, senderId: _sender, clientEmails: _emails, ...rest } = d;
  void _plans;
  void _sender;
  void _emails;
  const hide = !!d.billingHidden;
  return {
    ...c,
    data: {
      ...rest,
      filings: d.filings?.map((f) => (f.check ? { ...f, note: undefined } : f)),
      /* 0453: only the unresolved items the team chose to show the client, and only open ones */
      issues: (d.issues ?? []).filter((x) => x.client && !x.resolved),
      /* 0452: billing kept from the client for now: no invoices, no retainer, no invoice documents */
      ...(hide ? { invoices: [], retainer: undefined, documents: (d.documents ?? []).filter((x) => !isBillingDocument(x)) } : {}),
    },
  };
}

/** 0434: the stored files a client's login may open: their documents, and the attachments of the emails shown to them. */
export function clientFilePaths(c: CosecCompany, shownEmails: Pick<CosecEmail, "attachments">[]): Set<string> {
  const out = new Set<string>();
  for (const doc of c.data.documents ?? []) if (doc.path && !doc.teamOnly && !(c.data.billingHidden && isBillingDocument(doc))) out.add(doc.path);
  for (const e of shownEmails) for (const a of e.attachments ?? []) if (a.path) out.add(a.path);
  return out;
}

/** 0474: the team's or owner's list and the member's list in one, each company once, by name. */
export function mergeCompanies(a: CosecCompany[], b: CosecCompany[]): CosecCompany[] {
  const out = new Map<string, CosecCompany>();
  for (const c of [...a, ...b]) if (!out.has(c.slug)) out.set(c.slug, c);
  return [...out.values()].sort((x, y) => x.name.localeCompare(y.name));
}
