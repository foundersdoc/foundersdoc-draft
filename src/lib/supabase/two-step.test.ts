import { test } from "node:test";
import assert from "node:assert/strict";
import { needsCodeCheck } from "./middleware";

/* 0463: who is sent to the 2FA code page. Only signed-in pages; never public pages, signing links or the API. */
test("2FA code page: signed-in pages only", () => {
  for (const p of ["/admin", "/admin/sign", "/fd-sign/d/abc", "/history", "/settings"]) assert.equal(needsCodeCheck(p), true, p);
  for (const p of ["/", "/about", "/resources/all", "/login", "/signup", "/sign/AbCdEf123", "/auth/welcome", "/account/2fa", "/api/fd-sign/send", "/api/billing/webhook"])
    assert.equal(needsCodeCheck(p), false, p);
});
