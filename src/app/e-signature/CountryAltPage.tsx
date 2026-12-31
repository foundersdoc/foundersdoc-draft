import type { Metadata } from "next";
import Link from "next/link";
import { SITE, SHARE_IMAGE } from "@/lib/seo";
import { BOTH, CHOOSE, PRICE_ROWS, SIGN_LIVE, TOOLS } from "@/lib/products/compare";
import { ALT_PRICES_CHECKED, COMPARE_PATH, COUNTRY_ALTS, altTools, type CountryAlt } from "@/lib/products/compare-countries";
import { SplitHero, Disclaimer, Faqs, TemplateLd } from "../templates/parts";
import TemplateCta from "../templates/TemplateCta";
import "../templates/templates.css";

/** 0476: "DocuSign alternative in <country>" (lib/products/compare-countries.ts), laid out like the full comparison. */

export function countryAltMetadata(c: CountryAlt): Metadata {
  const url = `${SITE}${c.path}`;
  return {
    title: { absolute: c.title },
    description: c.description,
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    openGraph: { title: c.title, description: c.description, url, siteName: "Founders Doc", type: "article", images: [SHARE_IMAGE] },
  };
}

export default function CountryAltPage({ c }: { c: CountryAlt }) {
  const url = `${SITE}${c.path}`;
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "FD Sign", href: "/e-signature" },
    { name: `DocuSign alternative ${c.inCountry}`, href: c.path },
  ];
  const all = altTools(c);
  const cta = SIGN_LIVE ? "Try FD Sign" : "Try FD Sign free";
  const source = `alt:${c.key}`;
  const others = TOOLS.filter((t) => t.id !== "docusign");

  return (
    <main className="tpl">
      <TemplateLd crumbs={crumbs} faqs={c.faqs} page={{ url, name: c.title, description: c.description }} />
      <div className="wrap tpl-wrap">
        <SplitHero
          crumbs={crumbs}
          kicker={`FD Sign · ${c.country.replace(/^the /, "")}`}
          h1={c.h1}
          lead={c.lead}
          pointsLabel="Compared on this page"
          points={all.map((t) => ({ label: t.id === "fd-sign" ? t.name : t.fullName, href: "#prices" }))}
          card={
            <>
              <div className="tpl-hero-actions">
                <TemplateCta href="/fd-sign" label={cta} source={source} />
                <a className="tpl-link" href="#prices">
                  See the prices ›
                </a>
              </div>
              <span className="tpl-small">Prices from each tool&rsquo;s own pricing page, read on {ALT_PRICES_CHECKED}</span>
            </>
          }
        />

        <section className="tpl-section" aria-labelledby="prices">
          <h2 id="prices">DocuSign, Dropbox Sign, PandaDoc and FD Sign: prices {c.inCountry}</h2>
          <div className="cmp-wrap">
            <table className="cmp-table cmp-wide">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">What</span>
                  </th>
                  {all.map((t) => (
                    <th scope="col" key={t.id}>
                      {t.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PRICE_ROWS.map(([label, key]) => (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    {all.map((t) => (
                      <td key={t.id} className={t.id === "fd-sign" ? "cmp-us" : undefined}>
                        {t.prices[key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tpl-small">
            DocuSign {c.docusign.note}; Dropbox Sign and PandaDoc in US dollars; FD Sign in Singapore dollars. Read on {ALT_PRICES_CHECKED}:{" "}
            <a href={c.docusign.pricingUrl} rel="nofollow noopener" target="_blank">
              DocuSign
            </a>
            {others.map((t) => (
              <span key={t.id}>
                {" · "}
                <a href={t.pricingUrl!} rel="nofollow noopener" target="_blank">
                  {t.name}
                </a>
              </span>
            ))}
            . They may have changed since. <Link href={COMPARE_PATH}>See the full comparison ›</Link>
          </p>
        </section>

        <section className="tpl-section" aria-labelledby="alt-why">
          <h2 id="alt-why">Why teams {c.inCountry} look at FD Sign</h2>
          <dl className="tpl-points">
            {c.local.map((w) => (
              <div key={w.label}>
                <dt>{w.label}</dt>
                <dd>{w.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="tpl-section" aria-labelledby="alt-tools">
          <h2 id="alt-tools">Who each tool suits</h2>
          <dl className="tpl-points">
            {all.map((t) => (
              <div key={t.id}>
                <dt>{t.id === "fd-sign" ? t.name : t.fullName}</dt>
                <dd>
                  {t.id === "fd-sign" ? "Startups and small teams that want contracts drafted and signed in one place, without seats." : `Best for ${t.bestFor.charAt(0).toLowerCase() + t.bestFor.slice(1)}`}
                  {t.considerations.length > 0 && ` ${t.considerations[0]}`}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="tpl-section" aria-labelledby="alt-law">
          <h2 id="alt-law">{c.law.title}</h2>
          <p>{c.law.text}</p>
          {c.law.href ? (
            <p>
              <Link className="tpl-link" href={c.law.href}>
                Read what the law says ›
              </Link>
            </p>
          ) : (
            c.law.sourceUrl && (
              <p className="tpl-small">
                Source:{" "}
                <a href={c.law.sourceUrl} rel="noopener" target="_blank">
                  Digital Policy Office, Electronic Transactions Ordinance (Cap. 553)
                </a>
              </p>
            )
          )}
        </section>

        <section className="tpl-section" aria-labelledby="alt-both">
          <h2 id="alt-both">What all four do</h2>
          <ul className="tpl-list cmp-both">
            {BOTH.map((b) => (
              <li key={b}>✓ {b}</li>
            ))}
          </ul>
        </section>

        <section className="tpl-section" aria-labelledby="alt-choose">
          <h2 id="alt-choose">How to choose</h2>
          <dl className="tpl-points">
            {CHOOSE.map((w) => (
              <div key={w.label}>
                <dt>{w.label}</dt>
                <dd>{w.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Faqs items={c.faqs} />

        <section className="tpl-section" aria-labelledby="alt-related">
          <h2 id="alt-related">Related</h2>
          <ul className="tpl-reading tpl-related">
            <li>
              <Link href={COMPARE_PATH}>Best DocuSign alternatives</Link> — DocuSign, Dropbox Sign, PandaDoc and FD Sign compared in full
            </li>
            {COUNTRY_ALTS.filter((x) => x.key !== c.key).map((x) => (
              <li key={x.key}>
                <Link href={x.path}>DocuSign alternative {x.inCountry}</Link>
              </li>
            ))}
            {c.law.href && (
              <li>
                <Link href={c.law.href}>Is e-signature legal {c.inCountry}?</Link>
              </li>
            )}
            {c.templates.map((t) => (
              <li key={t.href}>
                <Link href={t.href}>{t.label}</Link> — draft it, then send it for signing
              </li>
            ))}
            <li>
              <Link href="/e-signature">FD Sign: e-signature for PDF and Word</Link> — how sending for signature works, step by step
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
        <p className="tpl-note">
          DocuSign, Dropbox Sign, HelloSign and PandaDoc are trademarks of their owners. Founders Doc is not affiliated with, endorsed or sponsored by them; the names
          are used only to compare.
        </p>
        <Disclaimer />
      </div>
    </main>
  );
}
