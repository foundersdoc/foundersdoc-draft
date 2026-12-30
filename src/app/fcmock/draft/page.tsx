"use client";
import { use, useMemo, useState } from "react";
import "../../cosec/cosec.css";

/* Mock-up only (not linked anywhere): the FD AI question format, built on the Cosec fact-check page's styles. */

type Kind = "pick" | "money" | "date" | "text" | "file";
type Q = { id: string; sec: string; ask: string; why: string; kind: Kind; picks?: string[]; pre?: string; optional?: boolean };
const QS: Q[] = [
  { id: "q1", sec: "Pay", ask: "What is Mei Lin’s monthly basic salary?", why: "It sets CPF contributions (for citizens and PRs) and decides whether parts of the Employment Act apply to her.", kind: "money" },
  { id: "q2", sec: "Pay", ask: "Will she get a performance bonus?", why: "If a bonus is promised in writing, it becomes a contractual right. FD AI words it as discretionary unless you say otherwise.", kind: "pick", picks: ["No bonus", "Discretionary bonus", "Fixed bonus (e.g. 13th month)"] },
  { id: "q3", sec: "Time off", ask: "How many days of annual leave will she get?", why: "It must be at least the statutory minimum, and it is one of the terms candidates compare most.", kind: "pick", picks: ["14 days", "18 days", "21 days"] },
  { id: "q4", sec: "Time off", ask: "Is her start date still 1 February 2027?", why: "Leave, probation and notice are all counted from this date.", kind: "date", pre: "1 February 2027" },
  { id: "q5", sec: "Leaving", ask: "Will there be a probation period?", why: "During probation either side can usually end the employment with shorter notice.", kind: "pick", picks: ["No probation", "3 months", "6 months"] },
  { id: "q6", sec: "Leaving", ask: "How much notice should either side give after probation?", why: "A longer notice period gives you time to hand over her work and find a replacement.", kind: "pick", picks: ["1 month", "2 months", "3 months"] },
  { id: "q7", sec: "Documents", ask: "Do you have a job description to attach?", why: "FD AI uses it to write her duties clause, so it matches the role you actually hired for.", kind: "file", optional: true },
];
const SECS = ["Pay", "Time off", "Leaving", "Documents"];
const LET = "Let FD AI suggest";
type A = { v: string; how: "pick" | "own" | "ai" | "file" | "skip" };

export default function DraftQuestionsMock({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const p = use(searchParams).s ?? null;
  const seed: Record<string, A> = { q4: { v: "Yes, 1 February 2027", how: "pick" } };
  if (p === "1" || p === "2") {
    seed.q1 = { v: "S$8,500", how: "pick" };
    seed.q3 = { v: "18 days", how: "pick" };
    seed.q2 = { v: LET, how: "ai" };
  }
  if (p === "2") {
    seed.q5 = { v: "3 months", how: "pick" };
    seed.q6 = { v: "Two months, but one month if she leaves within the first year", how: "own" };
    seed.q7 = { v: "Head of Marketing – Job Description.docx", how: "file" };
  }
  const [ans, setAns] = useState<Record<string, A>>(seed);
  const [sec, setSec] = useState("All");
  const [openOnly, setOpenOnly] = useState(false);
  const [own, setOwn] = useState<Record<string, boolean>>(p === "1" ? { q6: true } : {});
  const set = (id: string, a: A | null) => setAns((x) => { const y = { ...x }; if (a) y[id] = a; else delete y[id]; return y; });
  const done = QS.filter((q) => ans[q.id]).length;
  const pct = Math.round((done / QS.length) * 100);
  const all = done === QS.length;
  const shown = QS.filter((q) => (sec === "All" || q.sec === sec) && (!openOnly || !ans[q.id]));
  const todo = QS.filter((q) => !ans[q.id]);
  const num = useMemo(() => Object.fromEntries(QS.map((q, i) => [q.id, i + 1])), []);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const st = (q: Q) => { const a = ans[q.id]; return !a ? { c: "open", l: "Open" } : a.how === "ai" ? { c: "follow", l: "FD AI suggests" } : a.how === "skip" ? { c: "follow", l: "Skipped" } : { c: "done", l: "Answered" }; };

  return (
    <div className="cs fc-page">
      <style>{`
        .dq-card{display:grid;grid-template-columns:44px minmax(0,1fr);gap:14px}
        .dq-n{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:15px;border:1.5px solid var(--line);background:var(--card);color:var(--mute)}
        .fc-card.done .dq-n{background:var(--ok);border-color:var(--ok);color:#fff}
        .fc-card.ai .dq-n{background:var(--gold);border-color:var(--gold);color:#141416}
        .fc-card.ai{border-color:var(--gold)}
        .dq-money{display:flex;max-width:280px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--card)}
        .dq-money span{padding:9px 12px;background:var(--hover);color:var(--mute);font-size:14px}
        .dq-money input{border:0;padding:9px 12px;font:inherit;font-size:14.5px;width:100%;outline:0;background:transparent;color:var(--ink)}
        .dq-own{margin-top:10px;font-size:13px}
        .dq-own button{border:0;background:none;padding:0;color:var(--gold-ink);font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer;font:inherit;font-size:13px}
        .dq-ta{width:100%;min-height:64px;border:1px solid var(--line);border-radius:10px;padding:9px 12px;font:inherit;font-size:14.5px;margin-top:8px;background:var(--card);color:var(--ink)}
        .dq-ans{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);font-size:14.5px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
        .dq-ans .how{font-size:12px;color:var(--mute)}
        .dq-known{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
        .dq-known span{font-size:13px;border:1px solid var(--line);border-radius:999px;padding:5px 11px;background:var(--card)}
        .dq-known b{font-weight:600}
        .dq-toast{position:fixed;right:22px;bottom:22px;width:360px;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--ok);border-radius:12px;box-shadow:0 14px 34px rgba(0,0,0,.16);padding:14px 16px;display:flex;gap:12px;z-index:20}
        .dq-toast .t{width:30px;height:30px;border-radius:50%;background:var(--ok);color:#fff;display:grid;place-items:center;flex:none;font-weight:700}
        .dq-toast b{display:block;font-size:14.5px}.dq-toast span{font-size:13px;color:var(--mute)}
        .dq-cta{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px}
      `}</style>
      <header className="fc-hero">
        <div className="fc-wrap">
          <span className="fc-brand">FOUNDERS DOC</span>
          <h1>Employment Agreement: <span>a few questions</span></h1>
          <p>FD AI read your request and only asks what it still needs. Answer in your own way: pick an option, write it in your own words, or let FD AI suggest. Your answers are saved as you go.</p>
        </div>
      </header>
      <main className="fc-wrap fc-main">
        <div className="fc-layout">
          <div className="fc-col">
            <section className="cs-box fc-card">
              <div className="fc-lbl" style={{ marginTop: 0 }}>Your request</div>
              <p className="fc-found">“I need an employment agreement for our new Head of Marketing, Mei Lin Tan. She starts on 1 February 2027 at Harbourline Pte. Ltd. in Singapore.”</p>
              <div className="fc-lbl">What FD AI already knows (no need to answer again)</div>
              <div className="dq-known">
                <span>Employer: <b>Harbourline Pte. Ltd.</b></span><span>Employee: <b>Mei Lin Tan</b></span><span>Role: <b>Head of Marketing</b></span><span>Start: <b>1 Feb 2027</b></span><span>Law: <b>Singapore</b></span>
              </div>
            </section>
            <section className="cs-box fc-prog" aria-label="Progress">
              <div className="fc-prog-top">
                <div><b className="fc-big">{done}</b><span className="fc-of"> of {QS.length} answered</span></div>
                <span className="fc-pct">{pct}%</span>
              </div>
              <div className="fc-bar"><i style={{ width: `${pct}%` }} /></div>
              <div className="fc-per">
                {SECS.map((s) => { const g = QS.filter((q) => q.sec === s); const d = g.filter((q) => ans[q.id]).length; return (
                  <div key={s} className="fc-per-row"><span>{s}</span><span className="fc-mini"><i style={{ width: `${(d / g.length) * 100}%` }} /></span><span className="cs-note">{d}/{g.length}</span></div>
                ); })}
              </div>
            </section>
            <div className="fc-tools">
              <div className="fc-row">
                {["All", ...SECS].map((s) => <button key={s} type="button" className={`fc-chip${sec === s ? " on" : ""}`} onClick={() => setSec(s)}>{s}</button>)}
                <button type="button" className={`fc-chip${openOnly ? " on" : ""}`} onClick={() => setOpenOnly((o) => !o)}>Unanswered only</button>
              </div>
            </div>
            {SECS.map((s) => { const g = shown.filter((q) => q.sec === s); if (!g.length) return null; return (
              <section key={s} className="fc-group">
                <h2>{s} <small>{g.filter((q) => ans[q.id]).length} of {g.length} answered</small></h2>
                <div style={{ display: "grid", gap: 12 }}>
                  {g.map((q) => { const a = ans[q.id]; const k = st(q).c; return (
                    <article key={q.id} id={q.id} className={`cs-box fc-card dq-card${k === "done" ? " done" : k === "follow" ? " ai" : ""}`}>
                      <span className="dq-n">{num[q.id]}</span>
                      <div>
                        <div className="fc-top">
                          <span className="fc-ask">{q.ask}</span>
                          {q.pre && <span className="fc-tag">From your request</span>}
                          {q.optional && <span className="fc-tag co">Optional</span>}
                          {a && <span className={`fc-tag ${k === "done" ? "ok" : ""}`}>{st(q).l}</span>}
                        </div>
                        <div className="fc-lbl">Why we ask</div>
                        <p className="fc-found">{q.why}</p>
                        {a ? (
                          <div className="dq-ans">
                            <span>{a.how === "file" ? "📎 " : ""}<b>{a.v}</b></span>
                            <span className="how">{a.how === "own" ? "In your own words" : a.how === "ai" ? "FD AI will suggest a market-standard term, which you can change in the draft" : a.how === "skip" ? "Skipped" : ""}</span>
                            <button type="button" className="fc-link" style={{ marginLeft: "auto" }} onClick={() => set(q.id, null)}>Change</button>
                          </div>
                        ) : (
                          <>
                            <div className="fc-lbl">Your answer</div>
                            {q.kind === "pick" && (
                              <div className="fc-row">
                                {q.picks!.map((x) => <button key={x} type="button" className="fc-pick" onClick={() => set(q.id, { v: x, how: "pick" })}>{x}</button>)}
                                <button type="button" className="fc-pick" onClick={() => set(q.id, { v: LET, how: "ai" })}>✨ {LET}</button>
                              </div>
                            )}
                            {q.kind === "money" && (
                              <div className="fc-row">
                                <div className="dq-money"><span>S$</span><input placeholder="e.g. 8,500 a month" onKeyDown={(e) => { if (e.key === "Enter") set(q.id, { v: `S$${(e.target as HTMLInputElement).value}`, how: "pick" }); }} /></div>
                                <button type="button" className="fc-pick" onClick={() => set(q.id, { v: LET, how: "ai" })}>✨ {LET}</button>
                              </div>
                            )}
                            {q.kind === "file" && (
                              <div className="fc-drop" onClick={() => set(q.id, { v: "Head of Marketing – Job Description.docx", how: "file" })} style={{ cursor: "pointer" }}>
                                ＋ Add the job description: <span className="fc-link">Choose a file</span> or drop it here
                                <button type="button" className="fc-link" style={{ marginLeft: "auto", color: "var(--mute)" }} onClick={(e) => { e.stopPropagation(); set(q.id, { v: "No job description", how: "skip" }); }}>Skip</button>
                              </div>
                            )}
                            {q.kind !== "file" && (
                              <div className="dq-own">
                                {own[q.id] ? (
                                  <textarea className="dq-ta" placeholder="Tell FD AI in your own words, e.g. “Two months, but one month in the first year”" defaultValue={p === "1" && q.id === "q6" ? "Two months, but one month if she leaves within the first year" : ""} />
                                ) : (
                                  <>None of these fit? <button type="button" onClick={() => setOwn((o) => ({ ...o, [q.id]: true }))}>Answer in your own words</button></>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </article>
                  ); })}
                </div>
              </section>
            ); })}
            <section className="cs-box dq-cta">
              <span className="cs-note">{all ? "All answered. FD AI is ready to draft your agreement." : `${todo.length} left. Answer them in any order, or let FD AI suggest.`}</span>
              <button type="button" className="cs-btn gold" disabled={!all} style={{ opacity: all ? 1 : 0.45 }}>Draft my agreement</button>
            </section>
          </div>
          <aside className="fc-trk" aria-label="All questions">
            <div className="fc-trk-box cs-box">
              <b style={{ fontSize: 14, marginBottom: 10 }}>All questions</b>
              <div className="fc-trk-sum">
                <span><i className="fc-dot done" /> {QS.filter((q) => st(q).c === "done").length} answered</span>
                <span><i className="fc-dot follow" /> {QS.filter((q) => st(q).c === "follow").length} FD AI suggests</span>
                <span><i className="fc-dot open" /> {todo.length} open</span>
              </div>
              <div className="fc-trk-act">
                <button type="button" className="cs-btn sm gold" disabled={!todo.length} onClick={() => todo[0] && go(todo[0].id)}>{todo.length ? "Next open question →" : "All answered"}</button>
              </div>
              <div className="fc-trk-list">
                {SECS.map((s) => (
                  <div key={s} className="fc-trk-g">
                    <b>{s}</b>
                    {QS.filter((q) => q.sec === s).map((q) => (
                      <button key={q.id} type="button" className={`fc-trk-q ${st(q).c}`} onClick={() => go(q.id)}>
                        <i className={`fc-dot ${st(q).c}`} />
                        <span>{num[q.id]}. {q.ask}<small>{st(q).l}</small></span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>
      {all && <div className="dq-toast"><span className="t">✓</span><div><b>All questions answered</b><span>FD AI has everything it needs. Press “Draft my agreement” when you’re ready.</span></div></div>}
    </div>
  );
}
