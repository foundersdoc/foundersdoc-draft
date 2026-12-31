import type { Faq } from "@/lib/templates/data";
import { COMPARE_PATH, FD_SIGN, TOOLS, type Tool } from "./compare";
import { LAW_PATH } from "./esign-law";
import { ENVELOPE_TEXT, FREE_SIGN, FREE_SIGN_DAYS, signPricingOn } from "@/lib/billing/sign-plans";

const LIVE = signPricingOn();
/** "S$1.80 per envelope" once paid plans are on; free while FD Sign is in its launch phase. */
const PER = LIVE ? ENVELOPE_TEXT : "free in its launch phase";
const FD_LINE = LIVE ? "FD Sign is priced per envelope, with no monthly fee and no seats." : "FD Sign is one account for the whole team, with no seats, and free in its launch phase.";

/**
 * 0476 (Rachel, 31 Dec 2026: "Do Australia UK and SG and MY and HK" … "just focus on the word Docusign, Pandasign,
 * Hellosign, Dropboxsign. All the popular ones"): "DocuSign alternative in <country>" for our five countries. Each page
 * answers the local search, links the one full comparison (COMPARE_PATH) and the country's e-signature law page.
 *
 * Same rules as compare.ts: competitor prices only as their own pricing page states them, with the day read
 * (ALT_PRICES_CHECKED); strengths first; never say a tool lacks something its pricing page does not say. DocuSign
 * publishes local prices for the UK (GBP) and Australia (AUD); for the other countries its global page (US$) is used.
 * What each country page says about the law comes from that country's law page (esign-law*.ts) or, for Hong Kong,
 * the Digital Policy Office's summary of the Electronic Transactions Ordinance (Cap. 553).
 */
export const ALT_PRICES_CHECKED = "31 Dec 2026";

export type AltKey = "singapore" | "malaysia" | "hong-kong" | "uk" | "australia";

export type CountryAlt = {
  key: AltKey;
  path: string;
  country: string;
  /** "in Singapore" / "in the UK" */
  inCountry: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** DocuSign's prices as its local (or global) page shows them. */
  docusign: { entry: string; team: string; pricingUrl: string; note: string };
  law: { title: string; text: string; href: string | null; sourceUrl?: string };
  local: { label: string; text: string }[];
  faqs: Faq[];
  templates: { href: string; label: string }[];
};

const GLOBAL_DS = "https://ecom.docusign.com/plans-and-pricing/esignature";
const usDocusign = {
  entry: "US$11 a month (Personal, billed annually)",
  team: "US$30–45 a user a month (Standard, Business Pro, billed annually)",
  pricingUrl: GLOBAL_DS,
  note: "from DocuSign's global pricing page, in US dollars",
};

const fdSignFaq = (inCountry: string): Faq => ({
  q: `How much does FD Sign cost ${inCountry}?`,
  a: LIVE
    ? `FD Sign is ${ENVELOPE_TEXT}, with no monthly fee and no seats: one envelope is one document sent for signing, with any number of signers. Envelopes never expire, and your first ${FREE_SIGN_DAYS} days are free, up to ${FREE_SIGN} signing requests.`
    : "FD Sign is free with an FD AI account while it is in its launch phase, up to 20 signing requests a day.",
});

const sameAccountFaq: Faq = {
  q: "Is HelloSign the same as Dropbox Sign?",
  a: "Yes. HelloSign was renamed Dropbox Sign after Dropbox bought it.",
};

export const COUNTRY_ALTS: CountryAlt[] = [
  {
    key: "singapore",
    path: "/e-signature/docusign-alternative-singapore",
    country: "Singapore",
    inCountry: "in Singapore",
    title: "Best DocuSign Alternative in Singapore (2026) | FD Sign",
    description:
      `A DocuSign alternative for Singapore teams: DocuSign, Dropbox Sign (HelloSign), PandaDoc and FD Sign compared on price and limits. FD Sign is ${PER}.`,
    h1: "The best DocuSign alternative in Singapore",
    lead:
      `DocuSign, Dropbox Sign (formerly HelloSign) and PandaDoc are priced per user or per seat, in US dollars. FD Sign is built in Singapore by a Singapore law practice. ${FD_LINE} Here is how they compare for a Singapore team.`,
    docusign: usDocusign,
    law: {
      title: "E-signatures are legal in Singapore",
      text: "Under the Electronic Transactions Act 2010, an electronic signature meets a legal need for a signature when it identifies the signer and shows they meant to sign, whichever tool you use. A short list of documents is excluded, such as wills and documents that sell or transfer land.",
      href: LAW_PATH,
    },
    local: [
      { label: "Priced in Singapore dollars", text: LIVE ? `${ENVELOPE_TEXT}, with no seats and no monthly fee. No currency conversion on a Singapore card.` : "Free while FD Sign is in its launch phase; paid plans will be in Singapore dollars, with no seats." },
      { label: "A Singapore law practice behind it", text: "Founders Doc's lawyers can check a contract before it is signed, and FD AI drafts Singapore-law agreements to send straight to signing." },
      { label: "Made for Singapore companies", text: "Used for founder, employment, investment and company secretarial documents, alongside FD Cosec and FD ESOP." },
    ],
    faqs: [
      {
        q: "What is the best DocuSign alternative in Singapore?",
        a: "It depends on your team. Dropbox Sign suits teams already on Dropbox, PandaDoc suits sales teams sending proposals, and FD Sign suits Singapore startups and small teams that want to pay per envelope in Singapore dollars, with Singapore lawyers one click away.",
      },
      {
        q: "Is an FD Sign e-signature valid in Singapore?",
        a: "For most business contracts, yes. The Electronic Transactions Act 2010 recognises electronic signatures whichever tool you use. What matters is showing who signed and that they meant to, which FD Sign's email code and audit trail record. A few documents, such as wills and land transfers, are excluded.",
      },
      fdSignFaq("in Singapore"),
      sameAccountFaq,
    ],
    templates: [
      { href: "/templates/nda/singapore", label: "NDA template Singapore" },
      { href: "/templates/employment-contract/singapore", label: "Employment contract template Singapore" },
      { href: "/templates/term-sheet/singapore", label: "Term sheet template Singapore" },
    ],
  },
  {
    key: "malaysia",
    path: "/e-signature/docusign-alternative-malaysia",
    country: "Malaysia",
    inCountry: "in Malaysia",
    title: "Best DocuSign Alternative in Malaysia (2026) | FD Sign",
    description:
      "A DocuSign alternative for Malaysian businesses: DocuSign, Dropbox Sign (HelloSign), PandaDoc and FD Sign compared on price, limits and the Electronic Commerce Act.",
    h1: "The best DocuSign alternative in Malaysia",
    lead:
      `Looking for a DocuSign alternative in Malaysia? DocuSign, Dropbox Sign (formerly HelloSign) and PandaDoc are priced per user or per seat. ${FD_LINE} Here is how they compare, and what Malaysian law says about e-signatures.`,
    docusign: usDocusign,
    law: {
      title: "E-signatures are legal in Malaysia",
      text: "Under the Electronic Commerce Act 2006, an electronic signature meets a legal need for a signature if it identifies the signer, shows their approval and is reliable enough, whichever tool you use. Powers of attorney, wills, trusts and negotiable instruments are outside the Act.",
      href: "/e-signature/is-e-signature-legal-in-malaysia",
    },
    local: [
      { label: "No seats", text: LIVE ? `Pay per envelope (${ENVELOPE_TEXT}), not per user, so the whole team can send without adding licences.` : "One account for the whole team, not per user, so everyone can send without adding licences." },
      { label: "Signers need no account", text: "Each signer opens a private link, confirms a code sent to their email and signs on their phone or computer." },
      { label: "Malaysian-law NDA to start", text: "Draft a Malaysian-law NDA with FD AI, then send it for signing in the same place." },
    ],
    faqs: [
      {
        q: "What is the best DocuSign alternative in Malaysia?",
        a: "It depends on your team. Dropbox Sign suits teams already on Dropbox, PandaDoc suits sales teams sending proposals, and FD Sign suits small teams that want to pay per envelope, with no seats or monthly fee.",
      },
      {
        q: "Are e-signatures from tools other than DocuSign valid in Malaysia?",
        a: "Yes, for most commercial contracts. The Electronic Commerce Act 2006 sets tests for the signature, not a brand: it must be linked to the document, identify the signer and show their approval, and be reliable enough. The Act does not cover powers of attorney, wills and codicils, trusts or negotiable instruments.",
      },
      {
        q: "Do I need a digital signature instead of an electronic signature in Malaysia?",
        a: "For most commercial contracts, an electronic signature is enough. A digital signature under the Digital Signature Act 1997 is needed where a law requires a seal.",
      },
      fdSignFaq("in Malaysia"),
      sameAccountFaq,
    ],
    templates: [{ href: "/templates/nda/malaysia", label: "NDA template Malaysia" }],
  },
  {
    key: "hong-kong",
    path: "/e-signature/docusign-alternative-hong-kong",
    country: "Hong Kong",
    inCountry: "in Hong Kong",
    title: "Best DocuSign Alternative in Hong Kong (2026) | FD Sign",
    description:
      "A DocuSign alternative for Hong Kong companies: DocuSign, Dropbox Sign (HelloSign), PandaDoc and FD Sign compared on price, sending limits and who each suits.",
    h1: "The best DocuSign alternative in Hong Kong",
    lead:
      `Looking for a DocuSign alternative in Hong Kong? DocuSign, Dropbox Sign (formerly HelloSign) and PandaDoc are priced per user or per seat. ${FD_LINE} Here is how they compare for a Hong Kong team.`,
    docusign: usDocusign,
    law: {
      title: "E-signatures in Hong Kong",
      text: "Hong Kong's Electronic Transactions Ordinance (Cap. 553) accepts any form of electronic signature for private transactions, as long as it is reliable, appropriate and agreed by the person receiving it. Where a government entity is involved, a digital signature backed by a recognised certificate is needed. Some documents are excluded, so check before you sign.",
      href: null,
      sourceUrl: "https://www.digitalpolicy.gov.hk/en/our_work/digital_infrastructure/legal_framework/regulation/eto/ordinance/introduction/",
    },
    local: [
      { label: "No seats", text: LIVE ? `Pay per envelope (${ENVELOPE_TEXT}), not per user, so the whole team can send without adding licences.` : "One account for the whole team, not per user, so everyone can send without adding licences." },
      { label: "The other side agrees, on record", text: "Each signer agrees to sign electronically before signing, and that step is logged in the audit trail." },
      { label: "Hong Kong-law NDA to start", text: "Draft a Hong Kong-law NDA with FD AI, then send it for signing in the same place." },
    ],
    faqs: [
      {
        q: "What is the best DocuSign alternative in Hong Kong?",
        a: "It depends on your team. Dropbox Sign suits teams already on Dropbox, PandaDoc suits sales teams sending proposals, and FD Sign suits small teams that want to pay per envelope, with no seats or monthly fee.",
      },
      {
        q: "Are e-signatures legal in Hong Kong?",
        a: "For private transactions, the Electronic Transactions Ordinance (Cap. 553) accepts any form of electronic signature that is reliable, appropriate and agreed by the recipient. Transactions with a government entity need a digital signature with a recognised certificate, and some documents are excluded.",
      },
      fdSignFaq("in Hong Kong"),
      sameAccountFaq,
    ],
    templates: [{ href: "/templates/nda/hong-kong", label: "NDA template Hong Kong" }],
  },
  {
    key: "uk",
    path: "/e-signature/docusign-alternative-uk",
    country: "the UK",
    inCountry: "in the UK",
    title: "Best DocuSign Alternative in the UK (2026) | FD Sign",
    description:
      "A DocuSign alternative for UK teams: DocuSign (from £8 a month), Dropbox Sign (HelloSign), PandaDoc and FD Sign compared on price, limits and UK law.",
    h1: "The best DocuSign alternative in the UK",
    lead:
      `Looking for a DocuSign alternative in the UK? DocuSign's UK plans start at £8 a month and count envelopes; Dropbox Sign (formerly HelloSign) and PandaDoc are priced per user or per seat. ${FD_LINE} Here is how they compare.`,
    docusign: {
      entry: "£8 a month (Personal, £96 billed annually)",
      team: "£20–33 a user a month (Standard, Business Pro, billed annually)",
      pricingUrl: "https://ecom.docusign.com/en-GB/plans-and-pricing/esignature",
      note: "from DocuSign's UK pricing page, in pounds",
    },
    law: {
      title: "E-signatures are legal in the UK",
      text: "In England and Wales, an electronic signature can be used for most contracts if the signer means to authenticate the document and any formalities are met, whichever tool you use. A deed can be signed electronically, but the witness must be physically present.",
      href: "/e-signature/is-e-signature-legal-in-uk",
    },
    local: [
      { label: "No envelope count to watch", text: `DocuSign's UK plans include 5 envelopes a month (Personal) or 100 a user a year (Standard, Business Pro). ${LIVE ? "FD Sign envelopes are bought as you need them and never expire." : "FD Sign has no envelope count while it is free (up to 20 requests a day)."}` },
      { label: "No seats", text: "One price per envelope for the whole team, rather than per user." },
      { label: "UK NDA to start", text: "Draft a UK NDA with FD AI, then send it for signing in the same place." },
    ],
    faqs: [
      {
        q: "What is the best DocuSign alternative in the UK?",
        a: "It depends on your team. Dropbox Sign suits teams already on Dropbox, PandaDoc suits sales teams sending proposals, and FD Sign suits small teams that send a handful of contracts and would rather pay per envelope than per user.",
      },
      {
        q: "How much does DocuSign cost in the UK?",
        a: "DocuSign's UK pricing page lists Personal at £8 a month (£96 billed annually, 5 envelopes a month), Standard at £20 and Business Pro at £33 a user a month billed annually (100 envelopes a user a year), as read on 31 Dec 2026.",
      },
      {
        q: "Can I sign a deed with a DocuSign alternative in the UK?",
        a: "A deed can be signed electronically with any tool, but the witness must be physically present when it is signed. Check the formalities for the document first.",
      },
      fdSignFaq("in the UK"),
      sameAccountFaq,
    ],
    templates: [{ href: "/templates/nda/uk", label: "NDA template UK" }],
  },
  {
    key: "australia",
    path: "/e-signature/docusign-alternative-australia",
    country: "Australia",
    inCountry: "in Australia",
    title: "Best DocuSign Alternative in Australia (2026) | FD Sign",
    description:
      "A DocuSign alternative for Australian teams: DocuSign (from AU$16 a month), Dropbox Sign (HelloSign), PandaDoc and FD Sign compared on price, limits and the law.",
    h1: "The best DocuSign alternative in Australia",
    lead:
      `Looking for a DocuSign alternative in Australia? DocuSign's Australian plans start at AU$16 a month and count envelopes; Dropbox Sign (formerly HelloSign) and PandaDoc are priced per user or per seat. ${FD_LINE} Here is how they compare.`,
    docusign: {
      entry: "AU$16 a month (Personal, AU$192 billed annually)",
      team: "AU$44–66 a user a month (Standard, Business Pro, billed annually)",
      pricingUrl: "https://ecom.docusign.com/en-AU/plans-and-pricing/esignature",
      note: "from DocuSign's Australian pricing page, in Australian dollars",
    },
    law: {
      title: "E-signatures are legal in Australia",
      text: "Under the Electronic Transactions Act 1999, an electronic signature meets a legal need for a signature if it identifies the signer, shows their intention, is reliable enough and the other side agrees, whichever tool you use. Companies can sign documents, including deeds, electronically under the Corporations Act.",
      href: "/e-signature/is-e-signature-legal-in-australia",
    },
    local: [
      { label: "No envelope count to watch", text: `DocuSign's Australian plans include 5 envelopes a month (Personal) or 100 a user a year (Standard, Business Pro). ${LIVE ? "FD Sign envelopes are bought as you need them and never expire." : "FD Sign has no envelope count while it is free (up to 20 requests a day)."}` },
      { label: "No seats", text: "One price per envelope for the whole team, rather than per user." },
      { label: "Australian NDA to start", text: "Draft an Australian NDA with FD AI, then send it for signing in the same place." },
    ],
    faqs: [
      {
        q: "What is the best DocuSign alternative in Australia?",
        a: "It depends on your team. Dropbox Sign suits teams already on Dropbox, PandaDoc suits sales teams sending proposals, and FD Sign suits small teams that send a handful of contracts and would rather pay per envelope than per user.",
      },
      {
        q: "How much does DocuSign cost in Australia?",
        a: "DocuSign's Australian pricing page lists Personal at AU$16 a month (AU$192 billed annually, 5 envelopes a month), Standard at AU$44 and Business Pro at AU$66 a user a month billed annually (100 envelopes a user a year), as read on 31 Dec 2026.",
      },
      {
        q: "Can an Australian company sign a deed with an e-signature tool?",
        a: "Yes. Since 2022, the Corporations Act lets a company sign documents, including deeds, electronically, if the method identifies the person signing and shows their intention. Deeds by individuals depend on the state or territory.",
      },
      fdSignFaq("in Australia"),
      sameAccountFaq,
    ],
    templates: [{ href: "/templates/nda/australia", label: "NDA template Australia" }],
  },
];

export const countryAlt = (key: AltKey) => COUNTRY_ALTS.find((c) => c.key === key)!;

/** The price table for one country: DocuSign at its local price, the others as compare.ts has them. */
export function altTools(c: CountryAlt): Tool[] {
  return [FD_SIGN, ...TOOLS.map((t) => (t.id === "docusign" ? { ...t, pricingUrl: c.docusign.pricingUrl, prices: { ...t.prices, entry: c.docusign.entry, team: c.docusign.team } } : t))];
}

export { COMPARE_PATH };
