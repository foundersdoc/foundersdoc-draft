import Link from "next/link";
import { redirect } from "next/navigation";
import { portfolio } from "@/lib/cosec/portfolio";
import { BILL_AHEAD_DAYS, REMIND_DAILY_FROM, REMIND_FIRST, type RetainerState } from "@/lib/cosec/billing";
import Shell, { PageHead, TEAM_NAV } from "../ui/Shell";
import { day, money, relDays } from "../ui/format";
import { teamClients } from "../ui/data";
import { todaySg } from "../[slug]/file";
import "../cosec.css";

/**
 * Upcoming billing (0447; Rachel, 15 Dec 2026: "An overall dashboard to see upcoming billing", and 28 Dec 2026: show when
 * each retainer is due for renewal). Every live client's annual retainer, soonest first, then completed requests with a fee
 * that are not invoiced yet. Founders Doc's own fees only. Team only.
 */

export const metadata = { title: "Upcoming billing · Cosec dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATE: Record<RetainerState, { label: string; cls: string }> = {
  late: { label: "Late to bill", cls: "bad" },
  soon: { label: "Bill soon", cls: "warn" },
  later: { label: "Not due yet", cls: "mute" },
  billed: { label: "Billed", cls: "ok" },
  none: { label: "No billing date", cls: "warn" },
};
const ORDER: RetainerState[] = ["late", "soon", "later", "billed", "none"];

export default async function BillingPage() {
  const { companies, team, preview } = await teamClients("/cosec/billing");
  if (!team) redirect("/cosec");
  const today = todaySg();
  const live = companies.filter((c) => !/archiv/i.test(c.status ?? "") && c.managed !== "self");
  const { rows, bills } = portfolio(live, today);
  const retainers = [...rows].sort(
    (a, b) => ORDER.indexOf(a.retainer.state) - ORDER.indexOf(b.retainer.state) || (a.retainer.nextBilling ?? "9999").localeCompare(b.retainer.nextBilling ?? "9999") || a.company.name.localeCompare(b.company.name),
  );
  const requests = bills.filter((b) => b.bill.kind === "request");
  const due = rows.filter((r) => r.retainer.state === "late" || r.retainer.state === "soon");
  const year = rows.reduce((n, r) => n + (r.retainer.fee ?? 0), 0);

  return (
    <Shell groups={[TEAM_NAV]} foot={preview ? "Preview · sample data only." : undefined}>
      <header className="cs-top">
        <div className="cs-top-t">
          <h1>Upcoming billing</h1>
          <p className="cs-meta">
            <span>
              {due.length ? `${due.length} retainer${due.length === 1 ? "" : "s"} to bill now` : "No retainer to bill in the next 30 days"} · {money(year)} a year in retainers across {rows.length} client{rows.length === 1 ? "" : "s"}
            </span>
          </p>
        </div>
      </header>

      <PageHead
        title="Annual retainers"
        desc={`Each client's next retainer billing, soonest first. "Bill soon" from ${BILL_AHEAD_DAYS} days before. A reminder is posted in the Cosec Slack channel ${REMIND_FIRST} days before, then weekly, then every day from ${REMIND_DAILY_FROM} days before until the invoice is added. Change a date on the client's Billing page.`}
      />
      <section className="cs-box flush">
        <div className="cs-table cs-inv">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Next billing</th>
                <th>Period</th>
                <th>Last billed</th>
                <th className="num">Fee</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {retainers.map(({ company, retainer: r }) => (
                <tr key={company.slug} className={r.state === "late" ? "overdue" : ""}>
                  <td>
                    <Link href={`/cosec/${company.slug}/billing`}>
                      <b>{company.name}</b>
                    </Link>
                  </td>
                  <td className="nowrap">
                    {r.nextBilling ? (
                      <>
                        <b className="cs-date">{day(r.nextBilling)}</b>
                        {r.state !== "billed" && r.days !== undefined && <span className={`cs-sub ${r.state === "late" ? "bad" : r.state === "soon" ? "warn" : ""}`}>{relDays(r.days)}</span>}
                      </>
                    ) : (
                      <span className="cs-sub">Not on file</span>
                    )}
                  </td>
                  <td>{r.period ?? "—"}</td>
                  <td className="nowrap">{r.lastBilled ? day(r.lastBilled) : "—"}</td>
                  <td className="num nowrap">{r.fee !== undefined ? money(r.fee) : "—"}</td>
                  <td>
                    <span className={`cs-pill ${STATE[r.state].cls}`}>
                      {STATE[r.state].label}
                      {r.state === "billed" && r.invoice ? ` · ${r.invoice}` : ""}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {requests.length > 0 && (
        <>
          <PageHead title="Work done, not invoiced" desc="Completed requests with a fee and no invoice yet. Open the client's Billing page to issue it." />
          <section className="cs-box flush">
            <div className="cs-table cs-inv">
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>What</th>
                    <th>Completed</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(({ company, bill }) => (
                    <tr key={company.slug + (bill.requestId ?? bill.label)}>
                      <td>
                        <Link href={`/cosec/${company.slug}/billing`}>
                          <b>{company.name}</b>
                        </Link>
                      </td>
                      <td>{bill.label}</td>
                      <td className="nowrap">{day(bill.date)}</td>
                      <td className="num nowrap">{bill.amount !== undefined ? money(bill.amount) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </Shell>
  );
}
