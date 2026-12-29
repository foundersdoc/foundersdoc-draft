import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDaily, dailyEmail, dailyOf, dueNow, rowsOf, sgtSlot } from "./daily-update";
import { parseOrder } from "./order";
import type { Signer } from "./store";

/* 0459: the daily signing update (Rachel, 29 Dec: "Pls send everyday 5.30pm until it is signed") */

const people = ["jeremy@example.com", "edric@example.com", "administrator@foundersdoc.com"];
const at1730 = Date.parse("2026-12-29T09:30:00Z"); /* 5:30pm Singapore */

test("only people on the request, a time on the half hour, up to 3", () => {
  assert.deepEqual(cleanDaily({ to: ["Jeremy@Example.com"], time: "17:30" }, people), { to: ["jeremy@example.com"], time: "17:30" });
  assert.match(cleanDaily({ to: ["someone@else.com"], time: "17:30" }, people) as string, /already on this request/);
  assert.match(cleanDaily({ to: ["jeremy@example.com"], time: "17:15" }, people) as string, /half hour/);
  assert.match(cleanDaily({ to: [], time: "17:30" }, people) as string, /Choose who/);
  assert.equal((cleanDaily({ to: ["jeremy@example.com"], time: "17:30", title: "<b>X</b>" }, people) as { title: string }).title, "b X /b");
});

test("the last setting wins; off stops it", () => {
  const on = { event: "daily_update", detail: JSON.stringify({ to: ["jeremy@example.com"], time: "17:30" }) };
  assert.equal(dailyOf([on])?.time, "17:30");
  assert.equal(dailyOf([on, { event: "daily_update", detail: "off" }]), null);
  assert.equal(dailyOf([{ event: "daily_update", detail: "{bad" }]), null);
});

test("due in its half hour, once a day", () => {
  const u = { to: ["jeremy@example.com"], time: "17:30" };
  assert.deepEqual(sgtSlot(at1730), { day: "2026-12-29", slot: "17:30" });
  assert.equal(dueNow(u, [], at1730), true);
  assert.equal(dueNow(u, [], at1730 + 4 * 60_000), true); /* the job runs a few minutes late */
  assert.equal(dueNow(u, [], at1730 - 60_000), false);
  assert.equal(dueNow(u, [{ event: "daily_update_sent", detail: "2026-12-29 jeremy@example.com" }], at1730), false);
  assert.equal(dueNow(u, [{ event: "daily_update_sent", detail: "2026-12-28 jeremy@example.com" }], at1730), true);
});

const s = (position: number, name: string, email: string, status: Signer["status"], extra: Partial<Signer> = {}): Signer =>
  ({ id: `s${position}`, envelope_id: "e", position, name, email, role: "Signer", token_hash: null, status, invited_at: null, viewed_at: null, signed_at: null, signature_kind: null, typed_name: null, ip: null, user_agent: null, ...extra });

test("rows and email: approved, opened, waiting; no links or codes", () => {
  const signers = [
    s(1, "Founders Doc", "administrator@foundersdoc.com", "signed", { signed_at: "2026-12-29T02:53:00Z" }),
    s(2, "Jeremy Au", "jeremy@example.com", "invited", { invited_at: "2026-12-29T02:53:00Z", viewed_at: "2026-12-29T05:00:00Z" }),
    s(3, "Edric Poon", "edric@example.com", "invited", { invited_at: "2026-12-29T02:53:00Z" }),
    s(4, "Founders Doc", "administrator@foundersdoc.com", "waiting"),
  ];
  const order = { ...parseOrder(null, 4), steps: [1, 2, 2, 3], fill: [4], approve: [[1, 2], [1, 3]] as Array<[number, number]> };
  const rows = rowsOf(signers, order, [{ event: "approved", signer_id: "s1" }]);
  assert.deepEqual(rows.map((r) => r.status), ["Approved", "Opened", "Not opened yet", "Waiting"]);
  assert.equal(rows[0]!.note, "29 Dec, 10:53am");
  assert.match(rows[3]!.role, /Fills in/);
  const m = dailyEmail({ env: { title: "BRAVE EA v3.pdf" }, u: { to: ["jeremy@example.com"], time: "17:30", title: "Edric Poon's Employment Agreement" }, rows, toName: "Jeremy Au", now: at1730 });
  assert.equal(m.subject, "Signing update: Edric Poon's Employment Agreement, 29 December 2026");
  assert.match(m.html, /1 of 4 steps done/);
  assert.match(m.html, /Hi Jeremy,/);
  assert.match(m.html, /Edric Poon&#39;s|Edric Poon's/);
  assert.match(m.html, /5:30pm \(Singapore time\) each day/);
  assert.doesNotMatch(m.html, /\/sign\/|token|code is/i);
  assert.match(m.text, /Still to sign: Jeremy Au and Edric Poon/);
});

test("0459b: a pasted link gives a token; the button only when given", async () => {
  const { tokenFromLink } = await import("./daily-update");
  assert.equal(tokenFromLink("https://foundersdoc.com/sign/AbCdEfGhIjKlMnOpQrStUv12"), "AbCdEfGhIjKlMnOpQrStUv12");
  assert.equal(tokenFromLink(" https://foundersdoc.com/sign/AbCdEfGhIjKlMnOpQrStUv12/ "), "AbCdEfGhIjKlMnOpQrStUv12");
  assert.equal(tokenFromLink("https://foundersdoc.com/fd-sign"), null);
  assert.equal(tokenFromLink("https://foundersdoc.com/sign/short"), null);
  const rows = [{ step: 1, who: "Alex Tan", role: "Signs", status: "Opened", note: "", done: false }];
  const base = { env: { title: "T" }, u: { to: ["a@example.com"], time: "17:30" }, rows, toName: "Alex Tan", now: at1730 };
  assert.doesNotMatch(dailyEmail(base).html, /Review and sign/);
  const withBtn = dailyEmail({ ...base, button: "https://foundersdoc.com/sign/AbCdEfGhIjKlMnOpQrStUv12" });
  assert.match(withBtn.html, /href="https:\/\/foundersdoc.com\/sign\/AbCdEfGhIjKlMnOpQrStUv12"[^>]*>Review and sign/);
  assert.match(withBtn.html, /do not forward/);
});

test("0459b: the link is kept only encrypted and opens back with the key", async () => {
  const { seal, unseal } = await import("../onpoint/seal");
  const key = "k".repeat(40);
  const sealed = seal("AbCdEfGhIjKlMnOpQrStUv12", `sign-link:${key}`);
  assert.doesNotMatch(sealed, /AbCdEfGhIjKlMnOpQrStUv12/);
  assert.equal(unseal(sealed, `sign-link:${key}`), "AbCdEfGhIjKlMnOpQrStUv12");
  assert.equal(unseal(sealed, `sign-link:${"x".repeat(40)}`), null);
});
