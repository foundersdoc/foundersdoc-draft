"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect, useMemo, useState } from "react";

/* 0463: turn on two-step verification (administrators), or enter the code after signing in. */

type Mode = "enrol" | "verify" | "none";

const box: React.CSSProperties = { maxWidth: 440, margin: "64px auto", padding: "32px 32px 28px", background: "#fff", border: "1px solid #ebe9e4", borderRadius: 14, fontFamily: "Arial, Helvetica, sans-serif", color: "#3d3d3d" };
const h1: React.CSSProperties = { margin: "0 0 8px", fontSize: 22, lineHeight: "28px", color: "#1a1a1a" };
const p: React.CSSProperties = { margin: "0 0 14px", fontSize: 14, lineHeight: "22px" };
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "12px 14px", fontSize: 20, letterSpacing: 6, textAlign: "center", border: "1px solid #d9d6cf", borderRadius: 8, margin: "4px 0 12px" };
const btn: React.CSSProperties = { width: "100%", padding: "12px 16px", fontSize: 14, fontWeight: 700, color: "#fff", background: "#1a1a1a", border: 0, borderRadius: 8, cursor: "pointer" };
const warn: React.CSSProperties = { ...p, color: "#a33a2b" };

export default function TwoFactor({ supabaseUrl, supabaseKey, next, mode }: { supabaseUrl: string; supabaseKey: string; next: string; mode: Mode }) {
  const supabase = useMemo(() => createBrowserClient(supabaseUrl, supabaseKey), [supabaseUrl, supabaseKey]);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [enrol, setEnrol] = useState<{ id: string; qr: string; secret: string } | null>(null);

  /* enrol: start a new authenticator (clearing any half-finished one first) */
  useEffect(() => {
    if (mode !== "enrol") return;
    let off = false;
    (async () => {
      const list = await supabase.auth.mfa.listFactors();
      for (const f of list.data?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      const r = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `FD admin ${new Date().toISOString().slice(0, 10)}` });
      if (off) return;
      if (r.error || !r.data) return setErr("Two-step verification could not be started. Please try again, or ask the team to check it is switched on.");
      setEnrol({ id: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret });
    })();
    return () => {
      off = true;
    };
  }, [mode, supabase]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = code.replace(/\D/g, "");
    if (c.length !== 6) return setErr("Enter the 6-digit code from your authenticator app.");
    setBusy(true);
    setErr("");
    let factorId = enrol?.id ?? "";
    if (mode === "verify") {
      const list = await supabase.auth.mfa.listFactors();
      factorId = list.data?.totp.find((f) => f.status === "verified")?.id ?? "";
    }
    const r = factorId ? await supabase.auth.mfa.challengeAndVerify({ factorId, code: c }) : { error: new Error("no factor") };
    setBusy(false);
    if (r.error) {
      setCode("");
      return setErr("That code didn't work. Codes change every 30 seconds: enter the one showing now.");
    }
    if (mode === "verify") {
      window.location.assign(next);
      return;
    }
    setDone(true);
  }

  if (mode === "none")
    return (
      <div style={box}>
        <h1 style={h1}>Two-step verification</h1>
        <p style={p}>This page is for Founders Doc administrators.</p>
        <a href="/" style={{ ...p, color: "#1a1a1a" }}>Back to Founders Doc</a>
      </div>
    );

  if (done)
    return (
      <div style={box}>
        <h1 style={h1}>Two-step verification is on</h1>
        <p style={p}>From your next sign-in, you will be asked for a code from your authenticator app before you can use the admin pages.</p>
        <p style={p}>Keep the app on your phone. If you lose it, ask another Founders Doc administrator to reset it for you.</p>
        <a href={next} style={{ ...btn, display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box" }}>Continue</a>
      </div>
    );

  return (
    <div style={box}>
      <p style={{ margin: "0 0 8px", fontSize: 11, letterSpacing: 1.6, fontWeight: 700, color: "#c9a227" }}>FOUNDERS DOC ADMIN</p>
      <h1 style={h1}>{mode === "verify" ? "Enter your code" : "Turn on two-step verification"}</h1>
      {mode === "verify" ? (
        <p style={p}>Open your authenticator app and enter the 6-digit code for Founders Doc.</p>
      ) : (
        <>
          <p style={p}>1. Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or 1Password) and scan this code.</p>
          {enrol ? (
            <div style={{ textAlign: "center", margin: "4px 0 10px" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enrol.qr} alt="QR code for your authenticator app" width={180} height={180} style={{ display: "inline-block" }} />
              <p style={{ ...p, fontSize: 12, color: "#8a8a8a", wordBreak: "break-all" }}>Can&rsquo;t scan? Enter this key instead: {enrol.secret}</p>
            </div>
          ) : (
            !err && <p style={{ ...p, color: "#8a8a8a" }}>Preparing…</p>
          )}
          <p style={p}>2. Enter the 6-digit code the app shows.</p>
        </>
      )}
      <form onSubmit={submit}>
        <input style={input} inputMode="numeric" autoComplete="one-time-code" maxLength={7} aria-label="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
        {err && <p style={warn}>{err}</p>}
        <button type="submit" style={{ ...btn, opacity: busy ? 0.6 : 1 }} disabled={busy || (mode === "enrol" && !enrol)}>
          {busy ? "Checking…" : mode === "verify" ? "Continue" : "Turn on"}
        </button>
      </form>
      {mode === "verify" && (
        <p style={{ ...p, fontSize: 12, color: "#8a8a8a", margin: "14px 0 0" }}>
          Lost your phone? Ask another Founders Doc administrator to reset it.
        </p>
      )}
      {mode === "verify" && (
        <form method="post" action="/auth/signout" style={{ margin: "6px 0 0" }}>
          <button type="submit" style={{ background: "none", border: 0, padding: 0, fontSize: 12, color: "#8a8a8a", textDecoration: "underline", cursor: "pointer" }}>Sign out</button>
        </form>
      )}
    </div>
  );
}
