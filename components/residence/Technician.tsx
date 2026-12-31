"use client";

import { useState } from "react";
import { LICENSE_NUMBER } from "@/lib/residence/config";
import { entryAccess, formatCents, licenseBlocks, pendingChange, sum, total, type Action, type Job, type Line } from "@/lib/residence/job";
import type { Home } from "@/lib/residence/seed";
import { run, useNow } from "@/lib/residence/store";
import { photoToDataUrl } from "./photo";
import { field, formatWindow, History, JobRows, needs, onSubmit, PriceSheet, statusText, useAttempt } from "./parts";

export function TechList({ jobs }: { jobs: Job[] }) {
  const live = jobs.filter((j) => !["closed", "cancelled", "referred"].includes(j.status));
  const mine = live.filter((j) => needs(j, "technician"));
  const waiting = live.filter((j) => !needs(j, "technician"));
  return (
    <>
      <h1>Your work</h1>
      <section>
        <h2>Your move</h2>
        {mine.length ? <JobRows jobs={mine} role="technician" /> : <p className="r-muted">Nothing to do right now.</p>}
      </section>
      {waiting.length > 0 && (
        <section>
          <h2>Waiting on the owner</h2>
          <JobRows jobs={waiting} role="technician" />
        </section>
      )}
    </>
  );
}

interface DraftLine { key: number; label: string; kind: Line["kind"]; dollars: string }
const blank = (key: number): DraftLine => ({ key, label: "", kind: "labor", dollars: "" });
const toLines = (draft: DraftLine[]): Line[] =>
  draft.map((d) => ({
    label: d.label.trim(),
    kind: d.kind,
    cents: d.dollars.trim() === "" ? NaN : Math.round(Number(d.dollars) * 100),
  }));
const safeSum = (lines: Line[]) => sum(lines.filter((l) => Number.isFinite(l.cents)));

function LineEditor({ draft, setDraft }: { draft: DraftLine[]; setDraft: (d: DraftLine[]) => void }) {
  const set = (key: number, patch: Partial<DraftLine>) =>
    setDraft(draft.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  return (
    <fieldset>
      <legend>Priced lines</legend>
      {draft.map((d, i) => (
        <div className="r-line-edit" key={d.key}>
          <input aria-label={`Line ${i + 1} description`} placeholder="Description" value={d.label} onChange={(e) => set(d.key, { label: e.target.value })} />
          <select aria-label={`Line ${i + 1} type`} value={d.kind} onChange={(e) => set(d.key, { kind: e.target.value as Line["kind"] })}>
            <option value="labor">Labor</option>
            <option value="material">Material</option>
          </select>
          <input aria-label={`Line ${i + 1} price in dollars`} placeholder="$" inputMode="decimal" value={d.dollars} onChange={(e) => set(d.key, { dollars: e.target.value })} />
          <button type="button" className="r-link" disabled={draft.length === 1} aria-label={`Remove line ${i + 1}`} onClick={() => setDraft(draft.filter((x) => x.key !== d.key))}>Remove</button>
        </div>
      ))}
      <button type="button" className="r-link" onClick={() => setDraft([...draft, blank(Math.max(...draft.map((d) => d.key)) + 1)])}>Add a line</button>
    </fieldset>
  );
}

function QuoteForm({ act }: { act: (a: Action) => boolean }) {
  const [draft, setDraft] = useState([blank(0)]);
  const [facts, setFacts] = useState({ needsPermit: false, partOfLargerProject: false, usesHelpers: false });
  const lines = toLines(draft);
  const cents = safeSum(lines);
  const blocks = licenseBlocks(cents, facts, LICENSE_NUMBER);
  const check = (key: keyof typeof facts, text: string) => (
    <label className="r-check">
      <input type="checkbox" checked={facts[key]} onChange={(e) => setFacts({ ...facts, [key]: e.target.checked })} />
      {text}
    </label>
  );
  return (
    <form
      className="r-form r-panel"
      onSubmit={onSubmit((d) => {
        const start = new Date(field(d, "start"));
        act({
          type: "sendQuote",
          quote: {
            ...facts,
            lines,
            checklist: field(d, "checklist").split("\n").map((t) => t.trim()).filter(Boolean)
              .map((text, i) => ({ id: String(i), text })),
            windowStart: Number.isNaN(start.getTime()) ? "" : start.toISOString(),
            windowMinutes: Number(field(d, "minutes")),
          },
        });
      })}
    >
      <h2>Set a fixed price</h2>
      <LineEditor draft={draft} setDraft={setDraft} />
      <p className="r-total"><span>Owner pays</span><span className="r-num">{formatCents(cents)}</span></p>
      <fieldset>
        <legend>About the work</legend>
        {check("needsPermit", "Needs a building permit")}
        {check("partOfLargerProject", "Part of a larger project")}
        {check("usesHelpers", "I would pay someone to help")}
      </fieldset>
      {blocks.length > 0 ? (
        <div role="status" className="r-stop">
          <p><strong>This can’t be quoted without a contractor license.</strong></p>
          <ul>{blocks.map((b) => <li key={b}>{b}</li>)}</ul>
          <button type="button" className="r-btn" onClick={() => act({ type: "refer", facts, lines: lines.filter((l) => Number.isFinite(l.cents)) })}>
            Tell the owner it needs a contractor
          </button>
        </div>
      ) : (
        <>
          <label>Finished means, one item per line
            <textarea name="checklist" rows={3} required placeholder={"Door latches without lifting\nNo new marks on the casing"} />
            <span className="r-muted">You photograph each item. The owner signs off on them.</span>
          </label>
          <div className="r-pair">
            <label>Arrive from<input type="datetime-local" name="start" required /></label>
            <label>Window
              <select name="minutes" defaultValue="30">
                <option value="30">30 minutes</option>
                <option value="60">1 hour</option>
              </select>
            </label>
          </div>
          <button className="r-btn">Send fixed price</button>
        </>
      )}
    </form>
  );
}

function ChangeForm({ act, onDone }: { act: (a: Action) => boolean; onDone: () => void }) {
  const [draft, setDraft] = useState([blank(0)]);
  return (
    <form
      className="r-form r-panel"
      onSubmit={onSubmit((d) => {
        if (act({ type: "proposeChange", id: crypto.randomUUID(), reason: field(d, "reason"), lines: toLines(draft) })) onDone();
      })}
    >
      <h2>Ask for a change</h2>
      <label>What did you find?<textarea name="reason" rows={2} required autoFocus /></label>
      <LineEditor draft={draft} setDraft={setDraft} />
      <p className="r-muted">The price stays as it is unless the owner approves.</p>
      <div className="r-actions">
        <button className="r-btn">Ask the owner</button>
        <button type="button" className="r-btn-quiet" onClick={onDone}>Discard</button>
      </div>
    </form>
  );
}

export function TechJob({ job, home }: { job: Job; home: Home }) {
  const { attempt, error, setError } = useAttempt();
  const [changing, setChanging] = useState(false);
  const now = useNow();
  const act = (a: Action) => attempt(() => run(job.id, a, "technician"));
  const working = job.status === "on_site" || job.status === "correction";
  const change = pendingChange(job);
  const access = entryAccess(job, now);
  const room = home.rooms.find((r) => r.name === job.room);

  const addPhoto = async (itemId: string, file?: File) => {
    if (!file) return;
    try {
      const photo = await photoToDataUrl(file);
      act({ type: "addPhoto", itemId, photo });
    } catch {
      setError("That photo couldn’t be read. Try a JPEG or PNG.");
    }
  };

  return (
    <article>
      <a className="r-back" href="#technician">All work</a>
      <header>
        <h1>{job.title}</h1>
        <p className="r-muted">{job.room}, work order {job.id}. {statusText(job, "technician")}.</p>
      </header>
      {error}
      <div className="r-split">
        <aside>
          <section>
            <h2>The request</h2>
            <p>{job.description}</p>
          </section>
          <section>
            <h2>Protect</h2>
            {job.care && <p>{job.care}</p>}
            <dl className="r-facts">{room?.finishes.map((f, i) => <div key={i}><dt>{f.what}</dt><dd>{f.spec}</dd></div>)}</dl>
            <ul>{home.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          </section>
          {["scheduled", "on_site", "correction"].includes(job.status) && (
            <section>
              <h2>Entry</h2>
              {access ? <p>{home.entry}</p> : <p className="r-muted">Opens one hour before the arrival window.</p>}
            </section>
          )}
        </aside>
        <div>
          {job.status === "requested" && <QuoteForm act={act} />}
          {job.status === "scheduled" && (
            <div className="r-panel">
              <h2>{formatWindow(job.quote!.windowStart, job.quote!.windowMinutes)}</h2>
              <button className="r-btn" disabled={!access} onClick={() => act({ type: "arrive" })}>Check in</button>
              {!access && <p className="r-muted">Check in opens one hour before the window.</p>}
            </div>
          )}
          {change && (
            <div className="r-panel">
              <h2>Waiting for an answer</h2>
              <p>{change.reason} Adds {formatCents(sum(change.lines))} to {formatCents(total(job))}.</p>
            </div>
          )}
          {working && job.quote && (
            <section>
              <h2>Photograph each finished item</h2>
              <ul className="r-checks">
                {job.quote.checklist.map((item) => (
                  <li key={item.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                    {item.photo && <img src={item.photo} alt={`Your photo: ${item.text}`} />}
                    <div>
                      <p>{item.text}</p>
                      {item.issue && <p className="r-accent">Owner says: {item.issue}</p>}
                      <label className="r-link">
                        {item.photo ? "Replace photo" : "Add photo"}
                        <input className="r-sr" type="file" accept="image/*" aria-label={`Photo of: ${item.text}`} onChange={(e) => { addPhoto(item.id, e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
              {!changing && (
                <div className="r-actions">
                  <button className="r-btn" onClick={() => act({ type: "finish" })}>Mark finished</button>
                  {job.status === "on_site" && !change && (
                    <button className="r-btn-quiet" onClick={() => setChanging(true)}>Ask for a change</button>
                  )}
                </div>
              )}
              {changing && <ChangeForm act={act} onDone={() => setChanging(false)} />}
            </section>
          )}
          <PriceSheet job={job} />
          <History job={job} />
        </div>
      </div>
    </article>
  );
}
