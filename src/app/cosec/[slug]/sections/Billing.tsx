"use client";

import { useRef, useState } from "react";
import { invoiceStatus } from "@/lib/cosec/deadlines";
import { retainerCycle, toBill, type RetainerCycle } from "@/lib/cosec/billing";
import { addDocuments, addInvoice, billRequest, billRetainer, markInvoicePaid, markInvoiceUnpaid, removeInvoice, updateInvoice } from "@/lib/cosec/edit";
import { invoiceDocument, invoiceDocumentEntry, paidInYear, paidInYearNote } from "@/lib/cosec/proof";
import { safeFileName } from "@/lib/cosec/emails";
import type { CosecCompany, CosecInvoice } from "@/lib/cosec/types";
import { PageHead } from "../../ui/Shell";
import Icon from "../../ui/Icon";
import { ActionButton, Empty, Field, FormModal, RowMenu, str, useFile, type MenuItem } from "../../ui/kit";
import { day, money, relDays } from "../../ui/format";
import { sha256Hex, uploader, type Storage } from "../../ui/upload";

/** Billing (0368): totals, the retainer and each invoice with its actions. */

/** 0449: the team uploads an invoice's PDF from its row; it goes to Documents (Billing) titled "Invoice INV-…". */
function UploadInvoicePdf({ inv, storage }: { inv: CosecInvoice; storage: Storage }) {
  const { company: c, today, save } = useFile();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function upload(f: File) {
    setErr(null);
    if (f.size > 26_214_400) return setErr("Over 25 MB");
    setBusy(true);
    const path = `${c.slug}/${crypto.randomUUID()}/1-${safeFileName(f.name)}`;
    const ok = await uploader(storage)(path, f, f.type || "application/pdf").catch(() => false);
    if (!ok) setErr("Could not upload");
    else {
      const sha = (await sha256Hex(f)) ?? undefined;
      const msg = await save((x) => addDocuments(x, [invoiceDocumentEntry(inv, path, today, sha)]), `${inv.number} PDF added`);
      if (msg) setErr(msg);
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }
  return (
    <label className={`cs-btn sm${busy ? " off" : ""}`} onClick={(e) => e.stopPropagation()} title={`Upload the PDF of ${inv.number}; it goes to Documents (Billing)`}>
      <Icon name="plus" size={14} /> {busy ? "Saving…" : err ?? "Upload PDF"}
      <input ref={input} type="file" hidden disabled={busy} accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
    </label>
  );
}

const amountOf = (f: FormData) => Number(str(f, "amount").replace(/[^\d.]/g, ""));
const plusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function InvoiceForm({ inv, title, submit, onClose, change }: { inv?: Partial<CosecInvoice>; title: string; submit: string; onClose: () => void; change: (x: CosecInvoice) => (c: CosecCompany) => CosecCompany }) {
  const { today } = useFile();
  return (
    <FormModal
      title={title}
      submit={submit}
      onClose={onClose}
      change={(f) => change({ number: str(f, "number"), description: str(f, "description"), amount: amountOf(f), currency: "SGD", issued: str(f, "issued"), due: str(f, "due"), paid: inv?.paid, paidUndated: inv?.paidUndated })}
    >
      <Field label="Invoice number" name="number" value={inv?.number} placeholder="e.g. INV-1300" required />
      <Field label="Amount (S$)" name="amount" value={inv?.amount} inputMode="decimal" placeholder="980" required />
      <Field label="What for" name="description" value={inv?.description} placeholder="e.g. Annual cosec renewal fee (2027–2028)" full />
      <Field label="Issued" name="issued" type="date" value={inv?.issued ?? today} required />
      <Field label="Due" name="due" type="date" value={inv?.due ?? plusDays(today, 7)} required />
    </FormModal>
  );
}

/**
 * 0450: the annual retainer as Rachel asked, laid out like the Slack note: the fee, the period, last billed (with its
 * invoice) and the next renewal billing, on a line that shows how far through the billing year it is, then what it
 * covers. The team also sees where billing stands; the client sees the same facts without it.
 */
const STATE_PILL = { late: ["bad", "Late to bill"], soon: ["warn", "Bill soon"], later: ["mute", "Not due yet"], billed: ["ok", "Billed"], none: ["warn", "No billing date"] } as const;
function RetainerPanel({ x, team }: { x: RetainerCycle; team: boolean }) {
  const pill = STATE_PILL[x.state];
  const when = x.days === undefined || x.state === "billed" ? null : relDays(x.days);
  const rows: { icon: "coins" | "receipt" | "calendar"; k: string; v: string; note?: string; tone?: string; bar?: boolean }[] = [
    { icon: "coins", k: "Fee", v: x.fee !== undefined ? `${money(x.fee)} a year` : "To confirm", note: x.covers.length ? x.covers.join(", ") : undefined },
    { icon: "receipt", k: "Last billed", v: x.lastBilled ? day(x.lastBilled) : "Not on file", note: x.lastInvoice ? `Invoice ${x.lastInvoice}` : undefined },
    {
      icon: "calendar",
      k: x.nextBilling ? "Next renewal billing" : "Renews",
      v: x.nextBilling ? day(x.nextBilling) : x.renews ? day(x.renews) : "To confirm",
      note: when ?? undefined,
      tone: x.state === "late" ? "bad" : x.state === "soon" ? "warn" : "",
      bar: x.progress !== undefined,
    },
  ];
  return (
    <section className="cs-box cs-ret">
      <div className="cs-box-h">
        <h3>
          <Icon name="calendar" size={16} /> Annual retainer{x.period ? <span className="cs-pill mute cs-ret-p">{x.period}</span> : null}
        </h3>
        {team && <span className={`cs-pill ${pill[0]}`}>{pill[1]}</span>}
      </div>
      <ol className="cs-ret-rows">
        {rows.map((r, n) => (
          <li key={r.k}>
            <span className="cs-ret-n">{n + 1}</span>
            <span className="cs-ret-ic">
              <Icon name={r.icon} size={16} />
            </span>
            <span className="cs-ret-k">{r.k}</span>
            <span className="cs-ret-v">
              <b>{r.v}</b>
              {r.note && <span className={`cs-ret-note ${r.tone ?? ""}`}>{r.note}</span>}
              {r.bar && (
                <span className={`cs-track ${x.state}`} role="img" aria-label={`${Math.round((x.progress ?? 0) * 100)}% of the billing year has passed`}>
                  <i style={{ width: `${Math.round((x.progress ?? 0) * 100)}%` }} />
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Billing({ storage = null }: { storage?: Storage }) {
  const { company: c, today, team, edit: canEdit } = useFile();
  const [edit, setEdit] = useState<number | null>(null);
  const invoices = (c.data.invoices ?? []).map((inv, i) => ({ inv, i, st: invoiceStatus(inv, today) })).sort((a, b) => b.inv.issued.localeCompare(a.inv.issued));
  const open = invoices.filter((x) => x.st !== "paid");
  const late = open.filter((x) => x.st === "overdue");
  const year = today.slice(0, 4);
  /* 0449: confirmed-paid invoices with no date count in the year they were issued, and the page says so */
  const paidYear = paidInYear(c.data.invoices ?? [], year);
  const r = c.data.retainer;
  const cycle = retainerCycle(c, today);
  /* 0411: what to invoice next (team only) */
  const bills = team ? toBill(c, today) : [];

  /* 0452: billing kept from the client for now (Rachel, 28 Dec 2026) */
  if (c.data.billingHidden && !team)
    return (
      <>
        <PageHead title="Billing" desc="Our invoices to your company, and what is paid and outstanding." />
        <section className="cs-box">
          <div className="cs-box-h">
            <h3>
              <Icon name="receipt" size={16} /> Billing details coming soon
            </h3>
          </div>
          <p className="cs-note">Your invoices and billing details will be shown here soon. If you need details of an invoice in the meantime, please reply to any of our emails and we will be happy to help.</p>
        </section>
      </>
    );

  return (
    <>
      {team && c.data.billingHidden && (
        <p className="cs-banner" role="status">
          <Icon name="eye" /> Hidden from the client: they see &ldquo;Billing details coming soon&rdquo; instead of these invoices, the retainer and invoice documents.
        </p>
      )}
      <PageHead title="Billing" desc={team ? "Invoices and the retainer. Mark an invoice paid when the money is in." : "Our invoices to your company, and what is paid and outstanding."}>
        <ActionButton label="Add invoice" teamOnly render={(close) => <InvoiceForm title="Add an invoice" submit="Add" onClose={close} change={(inv) => (x) => addInvoice(x, inv)} />} />
      </PageHead>

      <section className="cs-cards three">
        <div className={`cs-card${late.length ? " alert" : ""}`}>
          <p className="k">Outstanding</p>
          <p className="big">{money(open.reduce((n, x) => n + x.inv.amount, 0))}</p>
          <p className="s">{open.length ? `${open.length} open${late.length ? ` · ${late.length} overdue` : ""}` : "Nothing outstanding"}</p>
        </div>
        <div className="cs-card">
          <p className="k">Paid in {year}</p>
          <p className="big">{invoices.length ? money(paidYear.amount + paidYear.undatedAmount) : "—"}</p>
          <p className="s">{paidInYearNote(paidYear, invoices.length)}</p>
        </div>
        <div className={`cs-card${team && cycle?.state === "late" ? " alert" : ""}`}>
          <p className="k">Next renewal billing</p>
          <p className="big">{r?.nextBilling ? day(r.nextBilling) : "—"}</p>
          <p className="s">{r?.nextBilling ? `${relDays(cycle?.days ?? 0)}${r.fee !== undefined ? ` · ${money(r.fee)}` : ""}` : team ? "Set it in Settings" : "To confirm"}</p>
        </div>
      </section>

      {cycle && <RetainerPanel x={cycle} team={team} />}

      {team && (
        <section className="cs-box flush">
          <div className="cs-box-h">
            <h3>To bill</h3>
            <span className="cs-note">{bills.length ? "Issue these invoices" : r?.nextBilling ? `Nothing yet · next retainer bill ${day(r.nextBilling)}` : "Set the retainer's next billing date in Settings"}</span>
          </div>
          {bills.length > 0 && (
            <div className="cs-table cs-inv">
              <table>
                <thead>
                  <tr>
                    <th>What</th>
                    <th>When</th>
                    <th className="num">Amount</th>
                    <th>Status</th>
                    <th className="act" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {bills.map((b) => (
                    <tr key={b.kind + (b.requestId ?? "")} className={b.state === "late" ? "overdue" : ""}>
                      <td>
                        <b>{b.label}</b>
                        {b.requestId ? <span className="cs-note"> · {b.requestId}</span> : null}
                      </td>
                      <td className="nowrap">{day(b.date)}</td>
                      <td className="num nowrap">{b.amount !== undefined ? <b>{money(b.amount)}</b> : "—"}</td>
                      <td>
                        <span className={`cs-pill ${b.state === "late" ? "bad" : "warn"}`}>{b.state === "late" ? "Late to bill" : b.state === "soon" ? "Bill soon" : "Work done · bill now"}</span>
                      </td>
                      <td className="act">
                        <ActionButton
                          label="Issue invoice"
                          teamOnly
                          render={(close) => (
                            <InvoiceForm
                              title={`Invoice: ${b.label}`}
                              submit="Add invoice"
                              inv={{ amount: b.amount, description: b.kind === "retainer" ? `Annual cosec retainer${r?.period ? ` (${r.period})` : ""}` : b.label }}
                              onClose={close}
                              change={(inv) => (x) => (b.kind === "retainer" ? billRetainer(x, inv) : billRequest(x, b.requestId!, inv))}
                            />
                          )}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="cs-box flush">
        <div className="cs-box-h">
          <h3>Invoices</h3>
          <span className="cs-note">{invoices.length} in total</span>
        </div>
        {invoices.length ? (
          <div className="cs-table cs-inv">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>What for</th>
                  <th className="cs-rule">Issued</th>
                  <th>Due</th>
                  <th className="num">Amount</th>
                  <th>Status</th>
                  <th className="act" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {invoices.map(({ inv, i, st }) => {
                  const paid: MenuItem = {
                    label: inv.paidUndated && !inv.paid ? "Add the paid date" : "Mark paid",
                    icon: "check",
                    render: (close) => (
                      <FormModal title={`Mark ${inv.number} paid`} intro={`${money(inv.amount, inv.currency)} · ${inv.description}`} submit="Mark paid" saved="Marked paid" onClose={close} change={(f) => (x) => markInvoicePaid(x, i, str(f, "date"))}>
                        <Field label="Paid on" name="date" type="date" value={today} required />
                      </FormModal>
                    ),
                  };
                  const editItem: MenuItem = { label: "Edit", icon: "edit", render: (close) => <InvoiceForm inv={inv} title={`Edit ${inv.number}`} submit="Save" onClose={close} change={(n) => (x) => updateInvoice(x, i, n)} /> };
                  const unpaid: MenuItem = { label: "Mark not paid", icon: "undo", render: (close) => <FormModal title={`Mark ${inv.number} not paid?`} submit="Mark not paid" onClose={close} change={() => (x) => markInvoiceUnpaid(x, i)} /> };
                  const cancel: MenuItem = { label: "Cancel invoice", icon: "trash", danger: true, render: (close) => <FormModal title={`Cancel ${inv.number}?`} intro="It comes off the dashboard and a line is added to the history. Issue a credit note in the accounts as usual." submit="Cancel invoice" danger onClose={close} change={() => (x) => removeInvoice(x, i)} /> };
                  const pdf = invoiceDocument(c, inv);
                  return (
                    <tr key={inv.number} className={`${st === "overdue" ? "overdue" : ""}${team ? " click" : ""}`} onClick={team ? () => setEdit(i) : undefined}>
                      <td className="nowrap">
                        <b>{inv.number}</b>
                        {pdf ? (
                          <a className="cs-sub" href={`documents?q=${encodeURIComponent(inv.number)}`} onClick={(e) => e.stopPropagation()}>
                            Document on file
                          </a>
                        ) : (
                          <span className="cs-sub">Document not uploaded yet</span>
                        )}
                        {!pdf && team && canEdit && <UploadInvoicePdf inv={inv} storage={storage} />}
                      </td>
                      <td>{inv.description}</td>
                      <td className="nowrap cs-rule">{day(inv.issued)}</td>
                      <td className="nowrap">{day(inv.due)}</td>
                      <td className="num nowrap">
                        <b>{money(inv.amount, inv.currency)}</b>
                      </td>
                      <td>
                        <span className={`cs-pill ${st === "paid" ? "ok" : st === "overdue" ? "bad" : "warn"}`}>{st === "paid" ? (inv.paid ? `Paid ${day(inv.paid)}` : "Paid") : st === "overdue" ? "Overdue" : "Due"}</span>
                        {st === "paid" && !inv.paid && <span className="cs-sub">Confirmed paid · date not on file</span>}
                      </td>
                      <td className="act">{st === "paid" ? <RowMenu teamOnly items={inv.paid ? [editItem, unpaid, cancel] : [paid, editItem, unpaid, cancel]} /> : <RowMenu teamOnly primary={paid} items={[editItem, cancel]} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon="receipt" title="No invoices yet" />
        )}
      </section>


      {edit !== null && c.data.invoices?.[edit] && <InvoiceForm inv={c.data.invoices[edit]} title={`Edit ${c.data.invoices[edit].number}`} submit="Save" onClose={() => setEdit(null)} change={(n) => (x) => updateInvoice(x, edit, n)} />}
    </>
  );
}
