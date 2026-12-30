import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPublic } from "./middleware";

/* 0465: Vercel Cron calls these without a session (each route checks CRON_SECRET itself). A cron path missing from
   the public list is answered with a redirect to /login and silently never runs, as the daily signing updates were. */
/* Known and left as it is on purpose: the weekly ESOP client email (0357) has never been reachable, so it has never
   sent. Opening it would start emailing ESOP companies every Friday: only with Rachel's OK. */
const KNOWN_CLOSED = new Set(["/api/esop/weekly"]);

test("every Vercel cron path is reachable without signing in", () => {
  const crons = (JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: Array<{ path: string }> }).crons;
  assert.ok(crons.length > 0);
  for (const c of crons.filter((x) => !KNOWN_CLOSED.has(x.path))) assert.equal(isPublic(c.path.split("?")[0]!), true, `${c.path} would be redirected to /login`);
});
