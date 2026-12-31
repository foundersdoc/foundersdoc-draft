import type { Metadata } from "next";
import Link from "next/link";
import { SITE, SHARE_IMAGE } from "@/lib/seo";
import { COMPARE_PATH, SIGN_LIVE } from "@/lib/products/compare";
import { COUNTRY_ALTS } from "@/lib/products/compare-countries";
import { GUIDES, guidePath } from "@/lib/products/esign-guides";
import { CHECKLIST, FD_SIGN_RECORD } from "@/lib/products/esign-law";
import { COUNTRY_LAW_CHECKED, LAW_PAGES, type CountryLaw } from "@/lib/products/esign-law-countries";
import { SplitHero, Disclaimer, Faqs, TemplateLd } from "../templates/parts";
import TemplateCta from "../templates/TemplateCta";
import "../templates/templates.css";

/** 0444: "Is e-signature legal in…?" for each country (UK, US, Australia; 0475: Malaysia), laid out like the Singapore page. */

export function countryLawMetadata(c: CountryLaw): Metadata {
  const url = `${SITE}${c.path}`;
  return {
    title: { absolute: c.title },
    description: c.description,
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    openGraph: { title: c.title, description: c.description, url, siteName: "Founders Doc", type: "article", images: [SHARE_IMAGE] },
  };
}

export default function CountryLawPage({ c }: { c: CountryLaw }) {
  const url = `${SITE}${c.path}`;
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "FD Sign", href: "/e-signature" },
    { name: c.h1, href: c.path },
  ];
  const cta = SIGN_LIVE ? "Send a document for signing" : "Try FD Sign free";
  const source = `law:${c.key}`;
  const checklist = [c.checklistFirst, ...CHECKLIST.slice(1)];

  return (
    <main className="tpl">
      <TemplateLd crumbs={crumbs} faqs={c.faqs} page={{ url, name: c.title, description: c.description }} />
      <div className="wrap tpl-wrap">
        <SplitHero
          crumbs={crumbs}
          kicker={`FD Sign · ${c.kicker}`}
          h1={c.h1}
          lead={c.lead}
          pointsLabel={c.rulesTitle}
          points={c.rules.map((r) => ({ label: r.label }))}
          card={
            <>
              <div className="tpl-hero-actions">
                <TemplateCta href="/fd-sign" label={cta} source={source} />
                <a className="tpl-link" href="#excluded">
                  What needs more care ›
                </a>
              </div>
              <span className="tpl-small">
                Based on the{" "}
                <a href={c.law.url} rel="noopener" target="_blank">
                  {c.law.name}
                </a>{" "}
                and the sources below, as read on {c.law.readOn}, {c.checked ?? COUNTRY_LAW_CHECKED}
              </span>
            </>
          }
        />

        <section className="tpl-section" aria-labelledby="law-rules">
          <h2 id="law-rules">{c.rulesTitle}</h2>
          <dl className="tpl-points tpl-points-law">
            {c.rules.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>
                  {r.text} <span className="tpl-small">({r.ref})</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="tpl-section" aria-labelledby="law-tests">
          <h2 id="law-tests">{c.testsTitle}</h2>
          <p style={{ marginBottom: 14 }}>{c.testsIntro}</p>
          <dl className="tpl-points">
            {c.tests.map((t) => (
              <div key={t.label}>
                <dt>{t.label}</dt>
                <dd>{t.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="tpl-section" aria-labelledby="excluded">
          <h2 id="excluded">{c.excludedTitle}</h2>
          <p style={{ marginBottom: 14 }}>{c.excludedIntro}</p>
          <ul className="tpl-list">
            {c.excluded.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p className="tpl-small">{c.excludedNote}</p>
        </section>

        {c.notes.map((n) => (
          <section key={n.id} className="tpl-section" aria-labelledby={n.id}>
            <h2 id={n.id}>{n.title}</h2>
            <p>{n.text}</p>
          </section>
        ))}

        <section className="tpl-section" aria-labelledby="law-check">
          <h2 id="law-check">A checklist before you e-sign</h2>
          <ul className="tpl-list">
            {checklist.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>

        <section className="tpl-section" aria-labelledby="law-fdsign">
          <h2 id="law-fdsign">What FD Sign records for every signature</h2>
          <dl className="tpl-points">
            {FD_SIGN_RECORD.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.text}</dd>
              </div>
            ))}
          </dl>
          <p className="tpl-small">
            Before you send, FD Sign&rsquo;s signing-ready check flags blanks, placeholders, tracked changes and wording that needs wet ink. It is a checklist, not legal advice.
          </p>
        </section>

        <Faqs items={c.faqs} />

        <section className="tpl-section" aria-labelledby="law-sources">
          <h2 id="law-sources">Sources</h2>
          <ul className="tpl-reading">
            {c.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} rel="noopener" target="_blank">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="tpl-small">Read on {c.checked ?? COUNTRY_LAW_CHECKED}. Laws change: check the current text, or ask a lawyer, before relying on it for an important document.</p>
        </section>

        <section className="tpl-section" aria-labelledby="law-related">
          <h2 id="law-related">Related</h2>
          <ul className="tpl-reading tpl-related">
            <li>
              <Link href="/e-signature">FD Sign: e-signature for PDF and Word</Link> — how sending for signature works, step by step
            </li>
            {LAW_PAGES.filter((l) => l.href !== c.path).map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.title}</Link>
              </li>
            ))}
            {GUIDES.map((g) => (
              <li key={g.slug}>
                <Link href={guidePath(g)}>{g.h1}</Link>
              </li>
            ))}
            <li>
              <Link href={COMPARE_PATH}>Best DocuSign alternatives</Link> — DocuSign, Dropbox Sign, PandaDoc and FD Sign compared
            </li>
            {/* 0476: the same country's "DocuSign alternative" page */}
            {COUNTRY_ALTS.filter((a) => a.key === c.key).map((a) => (
              <li key={a.key}>
                <Link href={a.path}>DocuSign alternative {a.inCountry}</Link> — prices for {a.country.replace(/^the /, "")} compared
              </li>
            ))}
            {c.templates.map((t) => (
              <li key={t.href}>
                <Link href={t.href}>{t.label}</Link> — {t.text}
              </li>
            ))}
            <li>
              <Link href="/fd-consult">Book a call with a lawyer</Link> — check a document before it is signed
            </li>
          </ul>
        </section>

        <section className="tpl-band" aria-label={cta}>
          <h2>Send your next contract with FD Sign</h2>
          <p>Signers need no account: a private link, an email code and an audit trail. A Founders Doc lawyer is one click away if you want the document checked first.</p>
          <div className="tpl-band-actions">
            <TemplateCta href="/fd-sign" label={cta} source={`${source}:end`} />
            <Link className="tpl-link" href="/fd-consult">
              Talk to a lawyer ›
            </Link>
          </div>
        </section>
        <Disclaimer />
      </div>
    </main>
  );
}
