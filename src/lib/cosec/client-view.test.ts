import { test } from "node:test";
import assert from "node:assert/strict";
import { clientFilePaths, forClientView, mergeCompanies } from "./client-view";
import { visitLine, visitStep } from "./visits";
import type { CosecCompany } from "./types";

const c: CosecCompany = {
  slug: "kestrel",
  name: "Kestrel Trading Pte. Ltd.",
  fye: "06-30",
  data: {
    filings: [
      { fye: "2026-06-30", kind: "agm", check: true, note: "team note: ask the other firm" },
      { fye: "2026-06-30", kind: "ar", note: "Filed, ack. no. on file" },
    ],
    agmPlans: [{ fye: "2026-06-30", ways: ["physical"] } as never],
    senderId: "harbour",
    clientEmails: ["@kestrel.example"],
    documents: [{ title: "Bizfile", folder: "Bizfile", path: "kestrel/a/1-bizfile.pdf" }, { title: "Team", folder: "Other", path: "kestrel/b/1-team.pdf", teamOnly: true }],
    people: [{ name: "Ann Lee", role: "Director" } as never],
    history: [{ date: "2026-12-01", text: "Bizfile added" }],
  },
};

test("a client's own login is sent only the client's parts of the file", () => {
  const v = forClientView(c);
  assert.equal(v.data.agmPlans, undefined);
  assert.equal(v.data.senderId, undefined);
  assert.equal(v.data.clientEmails, undefined);
  assert.equal(v.data.filings?.[0].note, undefined, "a 'to confirm' filing loses the team's note");
  assert.equal(v.data.filings?.[1].note, "Filed, ack. no. on file", "a client-facing note stays");
  assert.equal(v.data.filings?.length, 2);
  assert.deepEqual(v.data.people, c.data.people);
  assert.deepEqual(v.data.history, c.data.history);
  assert.equal(c.data.senderId, "harbour", "the stored file is not changed");
});

test("a client may open its documents and the files of emails shown to it, nothing else", () => {
  const ok = clientFilePaths(c, [{ attachments: [{ name: "a.pdf", size: 1, type: "application/pdf", path: "kestrel/e/1-a.pdf" }] }]);
  assert.ok(ok.has("kestrel/a/1-bizfile.pdf"));
  assert.ok(ok.has("kestrel/e/1-a.pdf"));
  assert.ok(!ok.has("kestrel/b/1-team.pdf"));
  assert.ok(!ok.has("harlow/a/1-bizfile.pdf"));
});

test("visits: first time, a moment later, a new visit, back after hours", () => {
  const t0 = Date.parse("2026-12-23T08:00:00Z");
  assert.deepEqual(visitStep(null, t0), { write: true, visits: 1, notify: "first" });
  const row = { first_at: "2026-12-23T08:00:00Z", last_at: "2026-12-23T08:00:00Z", visits: 1 };
  assert.deepEqual(visitStep(row, t0 + 2 * 60_000), { write: false });
  assert.deepEqual(visitStep(row, t0 + 10 * 60_000), { write: true, visits: 1, notify: null });
  assert.deepEqual(visitStep(row, t0 + 45 * 60_000), { write: true, visits: 2, notify: null });
  assert.deepEqual(visitStep(row, t0 + 7 * 3_600_000), { write: true, visits: 2, notify: "back" });
  /* just signed in again: the sign-in was already announced */
  assert.deepEqual(visitStep(row, t0 + 7 * 3_600_000, new Date(t0 + 7 * 3_600_000 - 60_000).toISOString()), { write: true, visits: 2, notify: null });
  assert.equal(visitLine(null), "Not opened yet");
  assert.equal(visitLine({ last_at: "2026-12-23T08:45:00Z", visits: 3 }), "Last opened 23 Dec 2026, 16:45 · 3 visits");
});

test("0443: an officer who ceased with the date not on file is a former officer, shown as such", async () => {
  const { current, isFormer } = await import("./checks");
  const { registersOf } = await import("./registers");
  const people = [
    { name: "Sample Secretary One", role: "Secretary", appointed: "2020-01-01", ceasedUndated: true },
    { name: "Sample Secretary Two", role: "Secretary", appointed: "2026-06-01" },
  ];
  assert.equal(isFormer(people[0]), true);
  assert.deepEqual(current(people).map((p) => p.name), ["Sample Secretary Two"]);
  const sec = registersOf({ slug: "x", name: "X", fye: "06-30", data: { people } } as never).find((r) => r.key === "secretaries")!;
  assert.deepEqual(sec.rows.find((r) => r[0] === "Sample Secretary One")!.slice(4), ["Date not on file", "Ceased"]);
  assert.deepEqual(sec.rows.find((r) => r[0] === "Sample Secretary Two")!.slice(4), ["", "Current"]);
});

test("0452 billing hidden: the client gets no invoices, no retainer and no invoice documents; the team's copy keeps them", async () => {
  const { forClientView, clientFilePaths, isBillingDocument } = await import("./client-view");
  type C = import("./types").CosecCompany;
  const c = {
    slug: "acme", name: "Acme Sample Pte. Ltd.", fye: "06-30",
    data: {
      billingHidden: true,
      retainer: { period: "2026–2027", fee: 980, nextBilling: "2027-05-31" },
      invoices: [{ number: "INV-2001", description: "Retainer", amount: 980, issued: "2026-07-30", due: "2026-07-31" }],
      documents: [
        { title: "Invoice INV-2001", folder: "Billing", path: "acme/1.pdf" },
        { title: "INV_2002 receipt", folder: "Other", path: "acme/2.pdf" },
        { title: "Bizfile - 18 Mar 2026", folder: "Bizfile", path: "acme/3.pdf" },
      ],
    },
  } as unknown as C;
  const v = forClientView(c);
  assert.deepEqual([v.data.invoices, v.data.retainer, v.data.documents?.map((d) => d.title)], [[], undefined, ["Bizfile - 18 Mar 2026"]]);
  assert.deepEqual([...clientFilePaths(c, [])], ["acme/3.pdf"], "the invoice PDFs cannot be opened by the client's login either");
  assert.equal(c.data.invoices?.length, 1, "the team's copy is untouched");
  assert.equal(isBillingDocument({ title: "Investment agreement", folder: "Other" }), false, "other documents stay");
  assert.equal(isBillingDocument({ title: "Invoice INV-1117", folder: "Other" }), true);
  const shown = forClientView({ ...c, data: { ...c.data, billingHidden: undefined } } as C);
  assert.equal(shown.data.invoices?.length, 1, "not hidden: unchanged");
});

test("0474: the team's/owner's list and the member's list merge, each company once, by name", () => {
  const a: CosecCompany = { slug: "zeta", name: "Zeta TEST Pte. Ltd.", fye: "12-31", data: {} };
  const b: CosecCompany = { slug: "alpha", name: "Alpha TEST Pte. Ltd.", fye: "12-31", data: {} };
  const out = mergeCompanies([a], [b, { ...a, name: "Zeta again" }]);
  assert.deepEqual(out.map((x) => x.slug), ["alpha", "zeta"]);
  assert.equal(out[1].name, "Zeta TEST Pte. Ltd.");
  assert.deepEqual(mergeCompanies([], []), []);
});
