import type { Faq } from "@/lib/templates/data";
import { LAW_PATH } from "./esign-law";

/**
 * 0444: "Is e-signature legal in…?" for our focus countries (Rachel, 11 Dec 2026: UK, US, Australia, Singapore,
 * Hong Kong). Singapore has its own page (esign-law.ts). Every legal point here was read on 28 Dec 2026 from the
 * official text or the official body named in `sources`, and is tied to its section. Rules:
 *   - Say what the law says, never that FD Sign meets a legal test: that depends on the document and the signer.
 *   - Where a point varies by state (US, Australia) or is outside the source (UK wills, registered land), say so.
 *   - Hong Kong is added only once Schedule 1 of Cap. 553 has been read on e-Legislation.
 * 0475 (31 Dec 2026; Rachel: "Do Australia UK and SG and MY and HK"): Malaysia, read that day from the text named in `sources`.
 */

export const COUNTRY_LAW_CHECKED = "28 December 2026";

export type CountryLaw = {
  key: "uk" | "us" | "australia" | "malaysia";
  /** 0475: the day this country was read, when later than COUNTRY_LAW_CHECKED. */
  checked?: string;
  path: string;
  country: string;
  /** "Singapore law" style kicker after "FD Sign · ". */
  kicker: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** The main law, linked from the hero card. */
  law: { name: string; url: string; readOn: string };
  rulesTitle: string;
  rules: { label: string; text: string; ref: string }[];
  testsTitle: string;
  testsIntro: string;
  tests: { label: string; text: string }[];
  excludedTitle: string;
  excludedIntro: string;
  excluded: string[];
  excludedNote: string;
  /** Short sections after the exclusions: deeds, consumers, companies, states… */
  notes: { id: string; title: string; text: string }[];
  checklistFirst: string;
  faqs: Faq[];
  /** Templates for this country, for the "draft it, then sign it" links. */
  templates: { href: string; label: string; text: string }[];
  sources: { label: string; url: string }[];
};

export const COUNTRY_LAWS: CountryLaw[] = [
  {
    key: "uk",
    path: "/e-signature/is-e-signature-legal-in-uk",
    country: "the UK",
    kicker: "UK law",
    title: "Is E-Signature Legal in the UK? Yes, Here's the Law",
    description:
      "Yes, for most contracts in England and Wales. What the law and the Law Commission say, which documents need more care, and how to sign safely.",
    h1: "Is e-signature legal in the UK?",
    lead:
      "Yes, for most business documents. In England and Wales, an electronic signature can generally be used in place of a handwritten one, as long as the person signing means to authenticate the document and any formalities for that document are met. Deeds can be signed electronically, but the witness must be physically present.",
    law: { name: "Electronic Communications Act 2000", url: "https://www.legislation.gov.uk/ukpga/2000/7/section/7", readOn: "legislation.gov.uk" },
    rulesTitle: "What the law says",
    rules: [
      {
        label: "E-signatures are evidence",
        text: "In legal proceedings, an electronic signature, and any certification of it, can be used as evidence of whether a document or message is authentic.",
        ref: "Electronic Communications Act 2000, s 7",
      },
      {
        label: "No set form of signature",
        text: "The law does not require a particular form of signature. Courts have accepted a name typed at the bottom of an email and clicking an “I accept” box.",
        ref: "Law Commission, 2019",
      },
      {
        label: "Intention is what counts",
        text: "An electronic signature can be used to sign a document, including a deed, if the person signing intends to authenticate it.",
        ref: "Law Commission, 2019",
      },
      {
        label: "Formalities still apply",
        text: "A law or the contract itself can add requirements, such as a witness or a handwritten signature. Those must still be met.",
        ref: "Law Commission, 2019",
      },
    ],
    testsTitle: "When an e-signature counts as a signature",
    testsIntro:
      "The Law Commission's report of 4 September 2019 sets out the law of England and Wales, and the Government agreed with its conclusions in March 2020. In short, two things must be true:",
    tests: [
      {
        label: "1. The signer means to authenticate",
        text: "The person signing intends to authenticate the document. This is judged objectively, from all the surrounding circumstances.",
      },
      {
        label: "2. Any formalities are met",
        text: "If a law or the contract asks for something more, such as a witness or a signature in a set form, that is done too.",
      },
    ],
    excludedTitle: "Documents that need more care",
    excludedIntro: "Most contracts can be signed electronically. These need more care:",
    excluded: [
      "Wills: they have their own signing and witnessing rules, and the Law Commission's conclusions do not cover them.",
      "Registered dispositions of land under the Land Registration Act 2002, such as a transfer of registered land: outside the Law Commission's conclusions. Follow HM Land Registry's own requirements.",
      "Deeds: they can be signed electronically, but the signature must be made in the physical presence of a witness, even if both use electronic signatures. Witnessing by video link is probably not allowed.",
      "Any document where a law, a regulator or the contract asks for a particular form, such as a handwritten signature or a witness.",
    ],
    excludedNote: "This page covers England and Wales. Scotland and Northern Ireland have their own rules.",
    notes: [
      {
        id: "law-deeds",
        title: "Signing a deed electronically",
        text: "A deed must be signed in the physical presence of a witness who attests the signature. This applies even where both the person signing and the witness use electronic signatures. The Law Commission's view is that the current law probably does not allow remote witnessing, such as by video link. If a document is a deed, plan for the witness to be in the same room.",
      },
    ],
    checklistFirst: "Check the document is not a will, a registered disposition of land or a deed, and that no law, regulator or the contract asks for a particular form or a witness.",
    faqs: [
      {
        q: "Is an e-signature legally binding in the UK?",
        a: "For most contracts in England and Wales, yes. The Law Commission's 2019 report, which the Government agreed with, confirms an electronic signature can be used to sign a document if the person signing intends to authenticate it and any formalities are met. Section 7 of the Electronic Communications Act 2000 makes electronic signatures admissible in evidence.",
      },
      {
        q: "Can a deed be signed electronically in the UK?",
        a: "Yes, but the witness must be physically present when it is signed, even if both the signer and the witness use electronic signatures. The Law Commission's view is that remote witnessing, such as by video link, is probably not allowed under the current law.",
      },
      {
        q: "Which documents can't be signed electronically?",
        a: "Wills have their own signing and witnessing rules and are outside the Law Commission's conclusions, as are registered dispositions of land under the Land Registration Act 2002. Any document where a law, a regulator or the contract asks for a particular form also needs that form.",
      },
      {
        q: "Is a typed name or a ticked box an e-signature?",
        a: "It can be. The law does not prescribe a form of signature, and courts have accepted a name typed at the bottom of an email and clicking an “I accept” box. What matters is the intention to authenticate. A signature backed by a verified email and an audit trail is stronger evidence if it is ever disputed.",
      },
      {
        q: "Does this apply in Scotland and Northern Ireland?",
        a: "This page covers England and Wales. Scotland and Northern Ireland have their own rules, so check the law of the place that governs the document.",
      },
      {
        q: "Does FD Sign work for UK contracts?",
        a: "FD Sign records what shows who signed and that they meant to: each signer opens a private link, confirms a code sent to their email, agrees to sign electronically, and every step is logged in an audit trail attached to the signed PDF. Whether a document can be e-signed still depends on the document, so check the list above first.",
      },
    ],
    templates: [{ href: "/templates/nda/uk", label: "NDA template UK", text: "draft it, then send it for signing" }],
    sources: [
      { label: "Electronic Communications Act 2000, s 7 (legislation.gov.uk)", url: "https://www.legislation.gov.uk/ukpga/2000/7/section/7" },
      { label: "Law Commission, Electronic execution of documents (2019)", url: "https://lawcom.gov.uk/document/electronic-execution-of-documents" },
    ],
  },
  {
    key: "us",
    path: "/e-signature/is-e-signature-legal-in-us",
    country: "the US",
    kicker: "US law",
    title: "Is E-Signature Legal in the US? Yes, Here's the Law",
    description:
      "Yes, for most contracts. What the federal ESIGN Act and state electronic transactions laws say, which documents are excluded, and how to sign safely.",
    h1: "Is e-signature legal in the US?",
    lead:
      "Yes, for most business documents. The federal ESIGN Act says a signature or contract can't be denied legal effect just because it is electronic, and almost every state has adopted the Uniform Electronic Transactions Act (New York has its own Electronic Signatures and Records Act). A short list of documents is excluded, such as wills and family law matters.",
    law: { name: "ESIGN Act, 15 U.S.C. § 7001", url: "https://www.law.cornell.edu/uscode/text/15/7001", readOn: "the US Code" },
    rulesTitle: "What the ESIGN Act says",
    rules: [
      {
        label: "E-signatures count",
        text: "A signature, contract or other record can't be denied legal effect, validity or enforceability just because it is in electronic form.",
        ref: "15 U.S.C. § 7001(a)(1)",
      },
      {
        label: "Contracts can be made electronically",
        text: "A contract can't be denied legal effect just because an electronic signature or record was used to make it.",
        ref: "§ 7001(a)(2)",
      },
      {
        label: "Any electronic form can qualify",
        text: "An electronic signature is an electronic sound, symbol or process attached to or logically linked with a record, and made or adopted by a person with the intent to sign it.",
        ref: "§ 7006(5)",
      },
      {
        label: "Nobody has to accept them",
        text: "The Act does not force anyone to use or accept electronic signatures or records (government agencies aside, in some cases).",
        ref: "§ 7001(b)(2)",
      },
    ],
    testsTitle: "When an e-signature works",
    testsIntro: "The Act does not ask for a particular technology. A drawn, typed or clicked signature can all qualify. What matters:",
    tests: [
      { label: "1. Intent to sign", text: "The signature is attached to or logically linked with the document, and made or adopted by the person with the intent to sign it (§ 7006(5))." },
      {
        label: "2. A record that can be kept",
        text: "Where a law requires a record in writing, the electronic record must be capable of being kept and accurately reproduced by everyone entitled to it (§ 7001(e)).",
      },
      {
        label: "3. Consumer consent, where needed",
        text: "Where a law requires information to be given to a consumer in writing, an electronic record counts only if the consumer has agreed to it after being told their rights, including to paper copies (§ 7001(c)).",
      },
    ],
    excludedTitle: "Documents the ESIGN Act does not cover",
    excludedIntro: "Section 7003 lists what the Act's rules do not apply to:",
    excluded: [
      "Wills, codicils and testamentary trusts",
      "Adoption, divorce and other family law matters",
      "The Uniform Commercial Code, except sections 1-107 and 1-206 and Articles 2 and 2A (sales and leases)",
      "Court orders, notices and official court documents, including briefs and pleadings",
      "Notices of cancellation or termination of utility services (such as water, heat and power)",
      "Notices of default, acceleration, repossession, foreclosure or eviction, or the right to cure, for a credit or rental agreement on a person's primary residence",
      "Notices of cancellation or termination of health insurance, health benefits or life insurance benefits (not annuities)",
      "Product recall notices, and notices of a product failure that risks health or safety",
      "Documents that must go with the transport or handling of hazardous materials, pesticides or other dangerous materials",
    ],
    excludedNote: "State laws can set their own exceptions and formalities, such as notarisation or witnesses, for some documents. Check the law of the state that governs the document.",
    notes: [
      {
        id: "law-states",
        title: "Federal and state law work together",
        text: "The ESIGN Act applies to transactions in or affecting interstate or foreign commerce. State law covers the rest: almost every state has adopted the Uniform Electronic Transactions Act (UETA), and New York has its own Electronic Signatures and Records Act (ESRA), with its own exceptions. For most business contracts, both levels lead to the same answer: an electronic signature is valid.",
      },
      {
        id: "law-consumers",
        title: "Signing with consumers",
        text: "If a law says a consumer must get certain information in writing, you can send it electronically only after the consumer has agreed. Before agreeing, they must be told they can have paper copies, how to withdraw their consent, and what hardware and software they need. A contract is not invalid only because that confirmation step was missed.",
      },
    ],
    checklistFirst: "Check the document is not on the ESIGN Act's excluded list, and that the state law that governs it does not ask for a notary, witnesses or a particular form.",
    faqs: [
      {
        q: "Is an e-signature legally binding in the US?",
        a: "For most contracts, yes. The ESIGN Act (15 U.S.C. § 7001) says a signature or contract can't be denied legal effect just because it is electronic, and almost every state's Uniform Electronic Transactions Act says the same for state law. New York has its own Electronic Signatures and Records Act.",
      },
      {
        q: "Which documents can't be signed electronically in the US?",
        a: "Section 7003 excludes wills, codicils and testamentary trusts; adoption, divorce and other family law matters; most of the Uniform Commercial Code; court documents; and some notices, such as utility cut-offs, foreclosure or eviction of a primary residence, cancellation of health or life insurance, and product recalls. State laws can add their own formalities.",
      },
      {
        q: "What is the difference between ESIGN and UETA?",
        a: "ESIGN is the federal law, covering transactions in or affecting interstate or foreign commerce. UETA is a model law that almost every state has adopted for its own law. They say much the same thing: an electronic signature or record can't be refused just because it is electronic.",
      },
      {
        q: "Do consumers have to agree to sign electronically?",
        a: "Where a law requires information to be given to a consumer in writing, yes: an electronic record counts only after the consumer has agreed, having been told about paper copies, withdrawing consent and the technology needed (§ 7001(c)). More generally, nobody can be forced to accept electronic signatures (§ 7001(b)(2)).",
      },
      {
        q: "Is a typed name or a click an e-signature?",
        a: "It can be. Under § 7006(5), an electronic signature is any electronic sound, symbol or process attached to or linked with a record and made or adopted with the intent to sign. A signature backed by a verified email and an audit trail is stronger evidence if it is ever disputed.",
      },
      {
        q: "Does FD Sign work for US contracts?",
        a: "FD Sign records what shows who signed and that they meant to: each signer opens a private link, confirms a code sent to their email, agrees to sign electronically, and every step is logged in an audit trail attached to the signed PDF. Whether a document can be e-signed still depends on the document and the state, so check the list above first.",
      },
    ],
    templates: [{ href: "/templates/nda/us", label: "NDA template US", text: "draft it, then send it for signing" }],
    sources: [
      { label: "15 U.S.C. § 7001 (ESIGN Act)", url: "https://www.law.cornell.edu/uscode/text/15/7001" },
      { label: "15 U.S.C. § 7003 (exceptions)", url: "https://www.law.cornell.edu/uscode/text/15/7003" },
      { label: "15 U.S.C. § 7006 (definitions)", url: "https://www.law.cornell.edu/uscode/text/15/7006" },
      { label: "New York Electronic Signatures and Records Act (NY ITS)", url: "https://its.ny.gov/electronic-signatures-and-records-act-esra" },
    ],
  },
  {
    key: "australia",
    path: "/e-signature/is-e-signature-legal-in-australia",
    country: "Australia",
    kicker: "Australian law",
    title: "Is E-Signature Legal in Australia? Yes, Here's the Law",
    description:
      "Yes, for most contracts. What the Electronic Transactions Act 1999 and the Corporations Act say about e-signatures and company deeds, and how to sign safely.",
    h1: "Is e-signature legal in Australia?",
    lead:
      "Yes, for most business documents. Under the Electronic Transactions Act 1999, a transaction is not invalid because it happened electronically, and an electronic signature meets a legal need for a signature if it identifies the signer, shows their intention, is reliable enough and the other side agrees. Since 2022, companies can also sign documents, including deeds, electronically under the Corporations Act.",
    law: { name: "Electronic Transactions Act 1999", url: "https://www.legislation.gov.au/C2004A00553/latest/text", readOn: "the Federal Register of Legislation" },
    rulesTitle: "What the law says",
    rules: [
      { label: "Electronic transactions are valid", text: "A transaction is not invalid because it took place wholly or partly by electronic communication.", ref: "Electronic Transactions Act 1999, s 8" },
      {
        label: "E-signatures can be signatures",
        text: "Where a law requires a signature, an electronic signature meets it if it passes the tests below.",
        ref: "s 10",
      },
      {
        label: "Companies can sign electronically",
        text: "A company can sign a document, including a deed, electronically, if the method identifies the person signing, shows their intention and is as reliable as appropriate.",
        ref: "Corporations Act 2001, ss 110A, 126 and 127",
      },
      {
        label: "States have their own Acts",
        text: "The Commonwealth Act applies to Commonwealth laws. Each state and territory has its own electronic transactions law for its own laws.",
        ref: "Attorney-General's Department",
      },
    ],
    testsTitle: "When an e-signature counts as a signature",
    testsIntro: "Section 10 of the Electronic Transactions Act sets these tests. The Act does not ask for a particular kind of signature.",
    tests: [
      { label: "1. Who and why", text: "A method is used to identify the person and to show their intention about the information communicated, for example that they approve it." },
      {
        label: "2. Reliable enough",
        text: "The method is as reliable as appropriate for the purpose, in all the circumstances, or is proven in fact to have identified the person and shown their intention.",
      },
      { label: "3. The other side agrees", text: "The person receiving the signature consents to the requirement being met this way (section 10(1)(d))." },
    ],
    excludedTitle: "Documents that need more care",
    excludedIntro: "Most contracts can be signed electronically. These need more care:",
    excluded: [
      "Wills, powers of attorney and statutory declarations: they have their own formal rules, often including witnesses. Check the law that applies before e-signing.",
      "Deeds signed by individuals or by bodies other than companies: the rules depend on the state or territory.",
      "Laws exempted from the Electronic Transactions Act by regulation (section 7A), and court and tribunal procedure (section 7B).",
      "Any document where a law, a regulator or the contract asks for a particular form, such as a witness or a seal.",
    ],
    excludedNote: "State and territory laws set their own rules for documents governed by their laws. Check the law of the state or territory that applies.",
    notes: [
      {
        id: "law-companies",
        title: "Companies signing and deeds",
        text: "The Corporations Amendment (Meetings and Documents) Act 2022 made electronic signing permanent for companies. A company can sign a document, including a deed, under section 127 of the Corporations Act by electronic means, and directors can sign separate copies (split execution). The method must identify the person, show their intention and be as reliable as appropriate. For deeds signed by individuals, check the law of the state or territory.",
      },
    ],
    checklistFirst: "Check the document is not a will, power of attorney, statutory declaration or individual's deed, and that no law, regulator or the contract asks for a particular form or a witness.",
    faqs: [
      {
        q: "Is an e-signature legally binding in Australia?",
        a: "For most contracts, yes. Under section 8 of the Electronic Transactions Act 1999, a transaction is not invalid because it took place electronically, and under section 10 an electronic signature meets a requirement for a signature if it identifies the signer, shows their intention, is reliable enough and the recipient agrees. The states and territories have their own Acts for their laws.",
      },
      {
        q: "Can a company sign a deed electronically in Australia?",
        a: "Yes. Since the Corporations Amendment (Meetings and Documents) Act 2022, a company can sign documents, including deeds, electronically under section 127 of the Corporations Act, and directors can sign separate copies. For deeds signed by individuals, the rules depend on the state or territory.",
      },
      {
        q: "Which documents need more care?",
        a: "Wills, powers of attorney and statutory declarations have their own formal rules, often including witnesses. Deeds signed by individuals depend on the state or territory. Some laws are also exempted from the Act by regulation. Check the law that applies before e-signing these.",
      },
      {
        q: "Does the other party have to agree?",
        a: "Under section 10 of the Electronic Transactions Act, the person receiving the signature must consent to the signature requirement being met electronically. If the other side wants wet ink, agree that before sending.",
      },
      {
        q: "Is a typed name or a scanned signature an e-signature?",
        a: "It can be. The Act does not require a particular form: what matters is that the method identifies the signer, shows their intention and is reliable enough. A typed name alone is weaker evidence than a signature backed by a verified email and an audit trail.",
      },
      {
        q: "Does FD Sign work for Australian contracts?",
        a: "FD Sign records what shows who signed and that they meant to: each signer opens a private link, confirms a code sent to their email, agrees to sign electronically, and every step is logged in an audit trail attached to the signed PDF. Whether a document can be e-signed still depends on the document and the state, so check the list above first.",
      },
    ],
    templates: [{ href: "/templates/nda/australia", label: "NDA template Australia", text: "draft it, then send it for signing" }],
    sources: [
      { label: "Electronic Transactions Act 1999, ss 8 and 10 (compilation of 5 Dec 2025)", url: "https://www.legislation.gov.au/C2004A00553/latest/text" },
      { label: "Corporations Amendment (Meetings and Documents) Act 2022 (No. 9, 2022)", url: "https://www.legislation.gov.au/C2022A00009/asmade/text" },
      { label: "Attorney-General's Department: electronic signatures", url: "https://www.ag.gov.au/node/6624" },
    ],
  },  {
    key: "malaysia",
    checked: "31 December 2026",
    path: "/e-signature/is-e-signature-legal-in-malaysia",
    country: "Malaysia",
    kicker: "Malaysian law",
    title: "Is E-Signature Legal in Malaysia? Yes, Here's the Law",
    description:
      "Yes, for most commercial contracts. What the Electronic Commerce Act 2006 says, the 4 documents it excludes, seals and witnesses, and how to sign safely.",
    h1: "Is e-signature legal in Malaysia?",
    lead:
      "Yes, for most commercial contracts. Under the Electronic Commerce Act 2006, information is not denied legal effect just because it is electronic, and an electronic signature meets a legal need for a signature if it identifies the signer, shows their approval and is reliable enough for the purpose. Powers of attorney, wills, trusts and negotiable instruments are outside the Act.",
    law: { name: "Electronic Commerce Act 2006 (Act 658)", url: "https://www.wipo.int/wipolex/en/text/496696", readOn: "WIPO Lex (text of Act 658)" },
    rulesTitle: "What the law says",
    rules: [
      { label: "Electronic is not a reason to refuse", text: "Information shall not be denied legal effect, validity or enforceability because it is wholly or partly in electronic form.", ref: "Electronic Commerce Act 2006, s 6" },
      { label: "Contracts can be made electronically", text: "A contract is not denied validity because an electronic message was used to form it.", ref: "s 7(2)" },
      { label: "E-signatures can be signatures", text: "Where a law requires a signature, an electronic signature meets it if it passes the tests below.", ref: "s 9" },
      { label: "No one is forced to go electronic", text: "Nobody has to use or accept an electronic message unless they consent. Consent can be inferred from conduct.", ref: "s 3" },
    ],
    testsTitle: "When an e-signature counts as a signature",
    testsIntro: "Section 9 of the Electronic Commerce Act sets three tests. The Act defines an electronic signature broadly: any symbol or combination created in electronic form and adopted by a person as a signature.",
    tests: [
      { label: "1. Linked to the document", text: "The signature is attached to or logically associated with the electronic message." },
      { label: "2. Who and why", text: "It adequately identifies the person and adequately indicates their approval of the information it relates to." },
      {
        label: "3. Reliable enough",
        text: "It is as reliable as appropriate for the purpose and circumstances. Section 9(2) treats it as reliable if the means of signing is linked to and controlled by the signer only, and any later change to the signature or the document can be detected.",
      },
    ],
    excludedTitle: "Documents the Act does not cover",
    excludedIntro: "The Schedule to the Act lists four documents it does not apply to. They need the traditional form:",
    excluded: [
      "Powers of attorney.",
      "The creation of wills and codicils.",
      "The creation of trusts.",
      "Negotiable instruments, such as cheques and bills of exchange.",
    ],
    excludedNote:
      "The Act applies to commercial transactions (including those of the Federal and State Governments). Notices of default, demand, show cause or repossession, and court documents such as originating process, pleadings and affidavits cannot be served electronically under it (s 16(2)).",
    notes: [
      {
        id: "law-seal-witness",
        title: "Seals and witnesses",
        text: "Where a law requires a seal, the Act accepts a digital signature under the Digital Signature Act 1997 (s 10). Where a law requires a witness, the witness can sign electronically with a signature that meets the section 9 tests (s 11). The Digital Signature Act 1997 continues to apply to digital signatures backed by a licensed certification authority (s 9(3)).",
      },
    ],
    checklistFirst: "Check the document is not a power of attorney, a will or codicil, a trust or a negotiable instrument, does not need a seal, and that the other side agrees to sign electronically.",
    faqs: [
      {
        q: "Is an e-signature legally binding in Malaysia?",
        a: "For most commercial contracts, yes. Section 9 of the Electronic Commerce Act 2006 says an electronic signature meets a legal requirement for a signature if it is linked to the document, identifies the signer and shows their approval, and is as reliable as appropriate. Section 7(2) says a contract is not invalid because it was formed electronically.",
      },
      {
        q: "Which documents can't be signed electronically in Malaysia?",
        a: "The Act does not apply to powers of attorney, the creation of wills and codicils, the creation of trusts, or negotiable instruments. These need the traditional form. Any document where another law asks for a particular form also needs that form.",
      },
      {
        q: "What is the difference between an electronic and a digital signature in Malaysia?",
        a: "An electronic signature is any symbol or mark in electronic form adopted as a signature, such as a typed name or a drawn signature, and is covered by the Electronic Commerce Act 2006. A digital signature uses a certificate from a licensed certification authority under the Digital Signature Act 1997. Where a law requires a seal, the Act accepts a digital signature.",
      },
      {
        q: "Does the other party have to agree to e-signing?",
        a: "Yes. Under section 3, nobody has to use or accept an electronic message unless they consent, but consent can be inferred from their conduct, for example by opening the link and signing.",
      },
      {
        q: "Can a witness sign electronically in Malaysia?",
        a: "Yes, where the Act applies. Section 11 says a requirement for a witness is met by the witness's electronic signature, if it meets the section 9 tests.",
      },
      {
        q: "Does FD Sign work for Malaysian contracts?",
        a: "FD Sign records what shows who signed and that they meant to: each signer opens a private link, confirms a code sent to their email, agrees to sign electronically, and every step is logged in an audit trail attached to the signed PDF. Whether a document can be e-signed still depends on the document, so check the list above first.",
      },
    ],
    templates: [{ href: "/templates/nda/malaysia", label: "NDA template Malaysia", text: "draft it, then send it for signing" }],
    sources: [
      { label: "Electronic Commerce Act 2006 (Act 658), ss 2, 3, 6, 7, 9, 10, 11, 16 and the Schedule (WIPO Lex)", url: "https://www.wipo.int/wipolex/en/text/496696" },
    ],
  },
];

export const countryLaw = (key: CountryLaw["key"]) => COUNTRY_LAWS.find((c) => c.key === key)!;

/** Every "is e-signature legal in…" page, Singapore first, for the menus, guides blocks and related links. */
export const LAW_PAGES: { href: string; country: string; title: string }[] = [
  { href: LAW_PATH, country: "Singapore", title: "Is e-signature legal in Singapore?" },
  ...COUNTRY_LAWS.map((c) => ({ href: c.path, country: c.country.replace(/^the /, ""), title: c.h1 })),
];
