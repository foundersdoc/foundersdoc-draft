import { emptyStore } from "./test-guard";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { signStore, type SignStore } from "./store";
import { createSend, saveSetup, submitSignature, viewForToken } from "./service";
import { cleanSetup, completionMail, setupOf } from "./completion";
import { dailyOf } from "./daily-update";

/* 0481 (Rachel, 30 Dec): Founders Doc approves, then says who the client is, who gets live updates and who gets the
   completion email. Sample names only (TEST). */

beforeEach(() => emptyStore());

test("the answers: a client is needed; emails are checked; up to 3 live updates", () => {
  assert.equal(typeof cleanSetup({ client: "", to: [] }), "string");
  assert.deepEqual(cleanSetup({ client: "  TEST Pte. Ltd. ", live: "A@Example.test", to: ["b@example.test"] }), { client: "TEST Pte. Ltd.", live: ["a@example.test"], time: "17:30", to: ["b@example.test"] });
  assert.match(cleanSetup({ client: "X", to: ["nope"] }) as string, /email/);
  assert.match(cleanSetup({ client: "X", live: ["a@x.test", "b@x.test", "c@x.test", "d@x.test"] }) as string, /Up to 3/);
  assert.equal(setupOf([{ event: "completion_setup", detail: "not json" }]), null);
});

test("the completion email: standard wording, the client, signatories with their dates, approvers left out, the link", () => {
  const m = completionMail({
    title: "Employment Agreement – TEST",
    client: "TEST Pte. Ltd.",
    name: "Alex Tan",
    completedAt: "2026-12-31T02:00:00Z",
    people: [
      { name: "Founders Doc", role: "Approver", does: "approve", signedAt: "2026-12-30T02:00:00Z" },
      { name: "Alex Tan", role: "Director", does: "sign", signedAt: "2026-12-30T03:00:00Z" },
      { name: "Sam Lee", role: "Employee", does: "sign", signedAt: "2026-12-31T01:00:00Z" },
    ],
    link: "https://foundersdoc.com/sign/abc",
    fileName: "TEST Agreement.pdf",
  });
  assert.equal(m.subject, "Signing complete: Employment Agreement – TEST");
  assert.match(m.html, /Dear Alex,/);
  assert.match(m.html, /TEST Pte\. Ltd\. &middot; Completed on 31 December 2026/);
  assert.match(m.html, /Alex Tan<\/b>, Director<br><span[^>]*>Signed 30 December 2026/);
  assert.doesNotMatch(m.html, /Founders Doc<\/b>, Approver/, "the approver is not a signatory");
  assert.match(m.html, /href="https:\/\/foundersdoc\.com\/sign\/abc"/);
  assert.match(m.html, /TEST Agreement\.pdf \(with signing certificate\)/);
  assert.match(m.text, /Download the signed copy: https:\/\/foundersdoc\.com\/sign\/abc/);
  assert.match(completionMail({ title: "T", client: "C", name: "", completedAt: "2026-12-31T02:00:00Z", people: [], link: "x", fileName: "f.pdf" }).html, /Dear Sir or Madam,/);
});

test("Founders Doc approves, answers the questions, and the end of signing sends the completion email to the chosen people only", async () => {
  const closed = globalThis.fetch;
  const s = signStore() as SignStore;
  const sent: Array<{ to: string; kind: string; link?: string; html?: string; subject?: string }> = [];
  process.env.SIGN_HOOK_URL = "https://hooks.zapier.com/hooks/catch/0/test/";
  globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body ?? "{}")));
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  try {
    const d = await PDFDocument.create();
    d.addPage([595, 842]);
    const people = [
      { name: "Founders Doc", email: "administrator@foundersdoc.com", role: "Approver" },
      { name: "Alex Tan", email: "alex@example.test", role: "Director" },
      { name: "Sam Lee", email: "sam@example.test", role: "Employee" },
    ];
    const r = await createSend(s, {
      docs: [{ title: "Employment Agreement – TEST", fileName: "TEST Agreement.pdf", bytes: await d.save(), esopHolderId: null, esopTranche: null, signers: people,
        fields: [2, 3].map((position) => ({ position, kind: "signature" as const, page: 1, x: 0.1, y: 0.2 * position, w: 0.3, h: 0.05 })),
        order: { steps: [1, 2, 3], fill: [], approve: [[1, 2]] as Array<[number, number]> } }],
      batch: false, message: null, createdBy: "test", origin: "http://localhost:3000", who: { ip: null, ua: null },
    });
    const id = r.envelopeIds[0]!;
    const who = { ip: null, ua: null };
    const link = (email: string) => sent.filter((x) => x.to === email && x.kind === "invite").pop()?.link?.split("/sign/")[1];

    const fd = link("administrator@foundersdoc.com")!;
    assert.equal((await viewForToken(s, fd, null))!.setup, undefined, "no questions before approving");
    await assert.rejects(saveSetup(s, fd, { client: "TEST Pte. Ltd." }, who), /once approved/);
    await submitSignature(s, { token: fd, kind: "none", png: null, typed: null, origin: "http://localhost:3000", who });
    const v = (await viewForToken(s, fd, null))!;
    assert.deepEqual(v.setup!.people.map((p) => p.email), ["alex@example.test", "sam@example.test"], "the people on the request, not Founders Doc");
    /* a signer's own link can't answer */
    await assert.rejects(saveSetup(s, link("alex@example.test")!, { client: "X" }, who), /Only Founders Doc/);
    await saveSetup(s, fd, { client: "TEST Pte. Ltd.", live: ["alex@example.test", "lead@example.test"], time: "17:30", to: ["alex@example.test", "hr@example.test"] }, who);
    assert.deepEqual(await s.controllers(id), ["lead@example.test"], "a new live-update address becomes a key controller");
    assert.deepEqual(dailyOf(await s.events(id))!.to, ["alex@example.test", "lead@example.test"], "and gets the daily update");
    assert.ok((await s.viewers(id)).some((x) => x.email === "hr@example.test"), "a new completion-email address gets a copy line");
    await submitSignature(s, { token: link("alex@example.test")!, kind: "type", png: null, typed: "Alex Tan", origin: "http://localhost:3000", who });
    await submitSignature(s, { token: link("sam@example.test")!, kind: "type", png: null, typed: "Sam Lee", origin: "http://localhost:3000", who });
    const completion = sent.filter((x) => x.kind === "completion");
    assert.deepEqual(completion.map((x) => x.to).sort(), ["alex@example.test", "hr@example.test"]);
    assert.ok(completion.every((x) => /Signing complete: Employment Agreement – TEST/.test(String(x.subject))));
    assert.match(String(completion.find((x) => x.to === "hr@example.test")!.link), /\/api\/sign\/file\?e=.*&signed=1&doc=1&download=1/, "a copy gets a private download link");
    assert.ok(!sent.some((x) => x.kind === "completed" && (x.to === "alex@example.test" || x.to === "hr@example.test")), "they get it in place of the plain notice, not twice");
    assert.ok(sent.some((x) => x.kind === "completed" && x.to === "sam@example.test"), "everyone else still gets the plain notice");
    assert.equal((await s.events(id)).filter((e) => e.event === "completion_sent").length, 2);
    await assert.rejects(saveSetup(s, fd, { client: "Y" }, who), /not valid|no longer being signed/, "after signing ends the answers are closed (the old link is replaced)");
  } finally {
    globalThis.fetch = closed;
    delete process.env.SIGN_HOOK_URL;
  }
});
