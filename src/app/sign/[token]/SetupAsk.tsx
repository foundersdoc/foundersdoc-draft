"use client";

import { useState } from "react";
import type { SignView } from "@/lib/sign/service";

/**
 * 0481 (Rachel, 30 Dec): once Founders Doc's approver has approved, three questions: who is the client, who gets live
 * updates, and who gets the completion email at the end (on top of the usual "all signed" notice).
 */
export default function SetupAsk({ token, setup }: { token: string; setup: NonNullable<SignView["setup"]> }) {
  const s = setup.saved;
  const [client, setClient] = useState(s?.client ?? "");
  const [live, setLive] = useState<string[]>(s?.live ?? []);
  const [to, setTo] = useState<string[]>(s?.to ?? []);
  const [time, setTime] = useState(s?.time ?? "17:30");
  const [extraLive, setExtraLive] = useState("");
  const [extraTo, setExtraTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(!!s);
  const [open, setOpen] = useState(!s);
  const people = setup.people;
  const tick = (list: string[], set: (v: string[]) => void, email: string, on: boolean) => set(on ? [...new Set([...list, email])] : list.filter((x) => x !== email));
  const extra = (v: string) => v.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);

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
    setExtraLive("");
    setExtraTo("");
    setSaved(true);
    setOpen(false);
  }

  if (!open)
    return (
      <div className="fs-setup">
        <p className="fs-small">
          {saved ? (
            <>
              ✓ Saved. Client: <b>{client}</b>
              {live.length ? <> · live updates to {live.join(", ")} at {time}</> : " · no live updates"}
              {to.length ? <> · completion email to {to.join(", ")}</> : " · no completion email"}.{" "}
            </>
          ) : null}
          <button type="button" className="fs-textbtn" onClick={() => setOpen(true)}>
            Change
          </button>
        </p>
      </div>
    );

  const people3 = (list: string[], set: (v: string[]) => void, name: string) => (
    <div className="fs-setup-list" role="group" aria-label={name}>
      {people.map((p) => (
        <label key={p.email}>
          <input type="checkbox" checked={list.includes(p.email)} onChange={(e) => tick(list, set, p.email, e.target.checked)} />
          <span>
            {p.name !== p.email ? <b>{p.name}</b> : null} <small>{p.email}</small>
          </span>
        </label>
      ))}
    </div>
  );

  return (
    <div className="fs-setup">
      <h3>Three quick questions</h3>
      <label className="fs-setup-q">
        <b>1. Who is the client?</b>
        <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="e.g. the company's name" maxLength={120} />
      </label>
      <div className="fs-setup-q">
        <b>2. Who gets live updates?</b>
        <small>A status email after each signature, and a daily update until everyone has signed (up to 3 people).</small>
        {people3(live, setLive, "Live updates")}
        <input value={extraLive} onChange={(e) => setExtraLive(e.target.value)} placeholder="Someone else? Their email" type="email" autoComplete="off" />
        <select value={time} onChange={(e) => setTime(e.target.value)} aria-label="Daily update time (Singapore)">
          {Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`).map((t) => (
            <option key={t} value={t}>
              Daily update at {t} (Singapore)
            </option>
          ))}
        </select>
      </div>
      <div className="fs-setup-q">
        <b>3. Who gets the completion email?</b>
        <small>Sent when everyone has signed, with a private link to the signed copy and its certificate, in place of the usual notice.</small>
        {people3(to, setTo, "Completion email")}
        <input value={extraTo} onChange={(e) => setExtraTo(e.target.value)} placeholder="Someone else? Their email" type="email" autoComplete="off" />
      </div>
      {err && <p className="fs-err">{err}</p>}
      <button type="button" className="fs-btn primary" disabled={busy || !client.trim()} onClick={() => void save()}>
        {busy ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
