import { test } from "node:test";
import assert from "node:assert/strict";
import { isMondaySgt, securityLines, SIGNUP_SPIKE, type Snapshot } from "./alerts";

/* 0464: security alerts only when something needs a look; a weekly summary on Mondays. Sample names only. */
const base: Snapshot = {
  admins: [{ id: "a", name: "Admin One", two_step: true }, { id: "b", name: "Admin Two", two_step: false }],
  new_users_24h: 3,
  factor_changes_24h: [],
  code_locked_24h: 0,
};

test("a quiet day posts nothing; the first run never alerts on admins", () => {
  assert.deepEqual(securityLines(base, { admin_ids: ["a", "b"] }, false), []);
  assert.deepEqual(securityLines(base, null, false), []);
});

test("new or removed administrator, 2FA change, FD Sign lock-outs, sign-up spike", () => {
  const l = securityLines({ ...base, admins: [...base.admins, { id: "c", name: "Someone New", two_step: false }], factor_changes_24h: [{ name: "Admin One", status: "verified" }], code_locked_24h: 2, new_users_24h: SIGNUP_SPIKE + 1 }, { admin_ids: ["a", "b", "z"] }, false);
  assert.equal(l.length, 5);
  assert.match(l[0]!, /New Founders Doc administrator: \*Someone New\*/);
  assert.match(l[1]!, /1 administrator was removed/);
  assert.match(l[2]!, /turned on for \*Admin One\*/);
  assert.match(l[3]!, /2 signing links were locked/);
  assert.match(l[4]!, /possible bot|Possible bot/);
  assert.ok(l.every((x) => !/@|https?:/.test(x)), "no emails or links");
});

test("Monday summary lists who still needs 2FA", () => {
  const [m] = securityLines(base, { admin_ids: ["a", "b"] }, true);
  assert.match(m!, /2 administrators, 1 with two-step verification on\. Still to turn on \(at \/account\/2fa\): Admin Two\. No alerts this week\./);
  assert.equal(isMondaySgt(Date.parse("2027-01-03T17:00:00Z")), true); /* Mon 4 Jan, 1am Singapore */
  assert.equal(isMondaySgt(Date.parse("2026-12-29T09:00:00Z")), false);
});
