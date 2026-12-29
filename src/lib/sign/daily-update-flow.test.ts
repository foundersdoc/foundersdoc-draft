import { emptyStore } from "./test-guard";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import type { Order } from "./order";
import { signStore, type SignStore } from "./store";
import { createSend, submitSignature, viewForToken } from "./service";
import { runDailyUpdates } from "./daily-update-run";
import { cleanDaily } from "./daily-update";
import { okSecret, seal } from "@/lib/onpoint/seal";

/* 0459: the daily update on a request already out for signing, set up like the BraveSEA one (sample names only):
   Founders Doc approves first, then two people sign at the same time, then Founders Doc fills in the date.
   Turning it on and sending it must change nothing about the request, and only the chosen person is emailed. */

beforeEach(() => emptyStore());

const order: Order = { steps: [1, 2, 2, 3], fill: [4], approve: [[1, 2], [1, 3]] };
const at1730 = Date.parse("2026-12-29T09:30:00Z");

test("turning it on and sending it changes nothing about the request; only Alex gets it, with his own working link", async () => {
  const closed = globalThis.fetch;
  try {
    const s = signStore() as SignStore;
    const sent: Array<{ to: string; kind: string; link?: string; html?: string; subject?: string }> = [];
    process.env.SIGN_HOOK_URL = "https://hooks.zapier.com/hooks/catch/0/test/";
    process.env.SIGN_LINK_KEY = "t".repeat(44);
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const d = await PDFDocument.create();
    d.addPage([595, 842]);
    const people = [
      { name: "Founders Doc", email: "admin@example.com", role: "Approver" },
      { name: "Alex Tan", email: "alex@example.com", role: "Signer" },
      { name: "Ben Lim", email: "ben@example.com", role: "Signer" },
      { name: "Founders Doc", email: "admin@example.com", role: "Administrator" },
    ];
    const r = await createSend(s, {
      docs: [{ title: "Employment Agreement", fileName: "ea.pdf", bytes: await d.save(), esopHolderId: null, esopTranche: null, signers: people,
        fields: [
          { position: 2, kind: "signature", page: 1, x: 0.1, y: 0.2, w: 0.3, h: 0.05 },
          { position: 3, kind: "signature", page: 1, x: 0.1, y: 0.4, w: 0.3, h: 0.05 },
          { position: 4, kind: "text", page: 1, x: 0.5, y: 0.9, w: 0.1, h: 0.02, label: "Date", required: true },
        ], order }],
      batch: false, message: null, createdBy: "test", origin: "http://localhost:3000", who: { ip: null, ua: null },
      owner: { id: "11111111-1111-4111-8111-111111111111", email: "owner@example.com", name: "Example", folderId: null },
    });
    const id = r.envelopeIds[0]!;
    const link = (email: string) => sent.filter((x) => x.to === email && x.kind === "invite").pop()?.link?.split("/sign/")[1];
    const who = { ip: null, ua: null };
    await submitSignature(s, { token: link("admin@example.com")!, kind: "none", png: null, typed: null, origin: "http://localhost:3000", who });
    const alexToken = link("alex@example.com")!, benToken = link("ben@example.com")!;
    assert.ok(alexToken && benToken, "both signers have their links after the approval");

    const before = JSON.stringify(await s.signers(id));
    const envBefore = JSON.stringify(await s.envelope(id));

    /* what the page saves: Alex only, 17:30, with his own link kept encrypted */
    const u = cleanDaily({ to: ["alex@example.com"], time: "17:30", title: "Ben Lim's Employment Agreement" }, people.map((p) => p.email));
    assert.ok(typeof u !== "string" && okSecret(process.env.SIGN_LINK_KEY));
    (u as { links?: Record<string, string> }).links = { "alex@example.com": seal(alexToken, `sign-link:${process.env.SIGN_LINK_KEY}`) };
    await s.addEvent({ envelope_id: id, signer_id: null, event: "daily_update", ip: null, user_agent: null, detail: JSON.stringify(u) });

    const n = sent.length;
    assert.deepEqual(await runDailyUpdates(s, [id], at1730 - 30 * 60_000), [], "nothing at 5pm");
    const out = await runDailyUpdates(s, [id], at1730);
    assert.deepEqual(out, ["Employment Agreement → alex@example.com"]);
    const mails = sent.slice(n);
    assert.equal(mails.length, 1, "one email, to Alex only");
    assert.equal(mails[0]!.to, "alex@example.com");
    assert.ok(mails.every((m) => m.to !== "ben@example.com"), "Ben gets nothing");
    assert.match(String(mails[0]!.html), new RegExp(`/sign/${alexToken}`), "Alex's button is his own link");
    assert.doesNotMatch(String(mails[0]!.html), new RegExp(benToken), "Ben's link is never in it");
    assert.deepEqual(await runDailyUpdates(s, [id], at1730 + 10 * 60_000), [], "once a day only");

    /* the request itself is untouched: same people, statuses and links; both links still open */
    assert.equal(JSON.stringify(await s.signers(id)), before, "signers unchanged (status, links, times)");
    assert.equal(JSON.stringify(await s.envelope(id)), envBefore, "request unchanged");
    assert.ok(await viewForToken(s, alexToken, null), "Alex's original link still works");
    assert.ok(await viewForToken(s, benToken, null), "Ben's original link still works");

    /* 0461: a preview to someone else, built exactly as Alex's, with no real link; then Alex's setting is back */
    const day2 = at1730 + 86_400_000;
    const alexSetting = (await s.events(id)).filter((e) => e.event === "daily_update").pop()!.detail;
    /* an older preview that never went (e.g. set for another time) must not come back after this one */
    await s.addEvent({ envelope_id: id, signer_id: null, event: "daily_update", ip: null, user_agent: null, detail: JSON.stringify({ to: ["preview@example.com"], time: "18:00", previewAs: "alex@example.com" }) });
    await s.addEvent({ envelope_id: id, signer_id: null, event: "daily_update", ip: null, user_agent: null, detail: JSON.stringify({ to: ["preview@example.com"], time: "17:30", title: "Ben Lim's Employment Agreement", previewAs: "alex@example.com" }) });
    const n2 = sent.length;
    assert.deepEqual(await runDailyUpdates(s, [id], day2), ["PREVIEW Employment Agreement → preview@example.com"]);
    const pv = sent.slice(n2);
    assert.equal(pv.length, 1, "only the preview address");
    assert.equal(pv[0]!.to, "preview@example.com");
    assert.equal(pv[0]!.subject, "[Preview] Signing update: Ben Lim's Employment Agreement, 30 December 2026");
    assert.match(String(pv[0]!.html), /Hi Alex,/);
    assert.match(String(pv[0]!.html), /Review and sign/);
    assert.doesNotMatch(String(pv[0]!.html), new RegExp(alexToken), "never Alex's real link");
    assert.equal((await s.events(id)).filter((e) => e.event === "daily_update").pop()!.detail, alexSetting, "Alex's setting is back");
    assert.equal(JSON.stringify(await s.signers(id)), before, "still unchanged after the preview");

    /* once everyone has signed, it stops */
    await submitSignature(s, { token: alexToken, kind: "type", png: null, typed: "Alex Tan", origin: "http://localhost:3000", who });
    await submitSignature(s, { token: benToken, kind: "type", png: null, typed: "Ben Lim", origin: "http://localhost:3000", who });
    const filler = link("admin@example.com")!;
    assert.ok(filler);
    assert.deepEqual(await runDailyUpdates(s, [id], at1730 + 86_400_000), [], "once both have signed (only the date left), it stops");
  } finally {
    globalThis.fetch = closed;
    delete process.env.SIGN_LINK_KEY;
  }
});
