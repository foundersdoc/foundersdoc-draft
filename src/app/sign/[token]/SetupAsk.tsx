"use client";

import { useState } from "react";
import type { SignView } from "@/lib/sign/service";

/**
 * 0481 (Rachel, 30 Dec): once Founders Doc's approver has approved, an optional step: who is the client, who gets
 * live updates, and who gets the completion email at the end (on top of the usual "all signed" notice).
 * Closed by default; nothing changes if it is never opened.
 */
export default function SetupAsk({ token, setup }: { token: string; setup: NonNullable<SignView["setup"]> }) {
  const s = setup.saved;
  const [client, setClient] = useState(s?.client ?? "");
  const [live, setLive] = useState<string[]>(s?.live ?? []);
  const [to, setTo] = useState<string[]>(s?.to ?? []);
  const [time, setTime] = useState(s?.time ?? "17:30");
  const [extraLive, setExtraLive] = useState<string | null>(null);
  const [extraTo, setExtraTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(!!s);
  const [open, setOpen] = useState(false);
  const people = setup.people;
  const tick = (list: string[], set: (v: string[]) => void, email: string, on: boolean) => set(on ? [...new Set([...list, email])] : list.filter((x) => x !== email));
  const extra = (v: string | null) => (v ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  const names = (list: string[]) => list.map((e) => people.find((p) => p.email === e)?.name ?? e).join(", ");
  const initials = (n: string) => (n.includes("@") ? n[0] : n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")).toUpperCase();

  async function save() {
    setBusy(true);
    setErr("");
    const body = { token, client, live: [...live, ...extra(extraLive)], time, to: [...to, ...extra(extraTo)] };
    const r = await fetch("/api/sign/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error || "Could not save that.");
    setLive(j.setup.live);
    setTo(j.setup.to);
    setExtraLive(null);
    setExtraTo(null);
    setSaved(true);
    setOpen(false);
  }

  /* closed: one quiet line; it is optional */
  if (!open)
    return (
      <button type="button" className={`fs-opt ${saved ? "set" : ""}`} onClick={() => setOpen(true)}>
        <span className="fs-opt-ic" aria-hidden="true">{saved ? "✓" : "✦"}</span>
        <span className="fs-opt-tx">
          <b>{saved ? `Updates set for ${client}` : "Updates & completion email"}</b>
          <small>{saved ? `${live.length ? `Live: ${names(live)}` : "No live updates"} · ${to.length ? `Signed copy: ${names(to)}` : "No completion email"}` : "Optional · keep the client posted and send them the signed copy"}</small>
        </span>
        <span className="fs-opt-go">{saved ? "Edit" : "Set up"} ›</span>
      </button>
    );

  const chips = (list: string[], set: (v: string[]) => void, name: string, add: string | null, setAdd: (v: string | null) => void, max?: number) => (
    <div className="fs-chips" role="group" aria-label={name}>
      {people.map((p) => {
        const on = list.includes(p.email);
        return (
          <button key={p.email} type="button" className={`fs-chip ${on ? "on" : ""}`} aria-pressed={on} disabled={!on && max !== undefined && list.length >= max} title={p.email} onClick={() => tick(list, set, p.email, !on)}>
            <span className="av" aria-hidden="true">{on ? "✓" : initials(p.name)}</span>
            <span className="nm">{p.name !== p.email ? p.name.split(/\s+/)[0] : p.email}</span>
          </button>
        );
      })}
      {add === null ? (
        <button type="button" className="fs-chip add" onClick={() => setAdd("")}>
          + Add
        </button>
      ) : (
        <input className="fs-chip-in" autoFocus value={add} onChange={(e) => setAdd(e.target.value)} placeholder="name@company.com" type="email" autoComplete="off" aria-label={`${name}: add an email`} />
      )}
    </div>
  );

  return (
    <div className="fs-opt-panel">
      <div className="fs-opt-head">
        <div>
          <b>Updates &amp; completion email</b>
          <span className="fs-tag">Optional</span>
        </div>
        <button type="button" className="fs-x" aria-label="Close" onClick={() => setOpen(false)}>
          ×
        </button>
      </div>

      <div className="fs-opt-row">
        <span className="fs-opt-lbl">Client</span>
        <input className="fs-line-in" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Company name" maxLength={120} aria-label="Client" />
      </div>

      <div className="fs-opt-row col">
        <span className="fs-opt-lbl">
          Live updates
          <small>after each signature, and a daily summary at{" "}
            <select className="fs-inline-sel" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Daily summary time (Singapore)">
              {Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </small>
        </span>
        {chips(live, setLive, "Live updates", extraLive, setExtraLive, 3)}
      </div>

      <div className="fs-opt-row col">
        <span className="fs-opt-lbl">
          Completion email
          <small>the signed copy and certificate, once everyone has signed</small>
        </span>
        {chips(to, setTo, "Completion email", extraTo, setExtraTo)}
      </div>

      {err && <p className="fs-err">{err}</p>}
      <div className="fs-opt-foot">
        <button type="button" className="fs-textbtn" onClick={() => setOpen(false)}>
          Not now
        </button>
        <button type="button" className="fs-btn fs-save" disabled={busy || !client.trim()} onClick={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
