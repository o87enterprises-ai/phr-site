"use client";

import { useState } from "react";
import { TECHNICIAN } from "@/lib/residence/config";
import { formatCents, minutesLate, pendingChange, sum, total, type Action, type Job } from "@/lib/residence/job";
import type { Home } from "@/lib/residence/seed";
import { request, run, updateHome } from "@/lib/residence/store";
import { field, formatWindow, History, JobRows, Lines, needs, onSubmit, PriceSheet, statusText, useAttempt } from "./parts";

export function OwnerList({ home, jobs }: { home: Home; jobs: Job[] }) {
  const mine = jobs.filter((j) => needs(j, "owner"));
  const rest = jobs.filter((j) => !needs(j, "owner"));
  return (
    <>
      <header className="r-head">
        <h1>{home.name}</h1>
        <a className="r-btn" href="#owner/new">Request work</a>
      </header>
      {mine.length > 0 && (
        <section>
          <h2>Needs your answer</h2>
          <JobRows jobs={mine} role="owner" />
        </section>
      )}
      <section>
        <h2>{mine.length ? "Everything else" : "Work orders"}</h2>
        {rest.length ? <JobRows jobs={rest} role="owner" /> : <p className="r-muted">Nothing else open.</p>}
      </section>
    </>
  );
}

export function OwnerRequest({ home }: { home: Home }) {
  const { attempt, error } = useAttempt();
  return (
    <form
      className="r-form"
      onSubmit={onSubmit((d) =>
        attempt(() => {
          const id = request({
            title: field(d, "title"),
            room: field(d, "room"),
            description: field(d, "description"),
            care: field(d, "care"),
          });
          location.hash = `owner/${id}`;
        }),
      )}
    >
      <h1>Request work</h1>
      <p>{TECHNICIAN} sees this and nobody else does. You’ll get one fixed price before anything is booked.</p>
      <label>What needs attention?<input name="title" required maxLength={80} placeholder="Cabinet door won’t stay shut" /></label>
      <label>Room
        <select name="room" required defaultValue="">
          <option value="" disabled>Choose a room</option>
          {home.rooms.map((r) => <option key={r.id}>{r.name}</option>)}
          <option>Somewhere else</option>
        </select>
      </label>
      <label>What happens, and when?<textarea name="description" rows={3} required /></label>
      <label>Anything to protect or leave alone? <span className="r-muted">Optional</span><textarea name="care" rows={2} /></label>
      {error}
      <button className="r-btn">Send request</button>
    </form>
  );
}

function Decision({ job, act }: { job: Job; act: (a: Action) => void }) {
  const change = pendingChange(job);
  if (job.status === "quoted")
    return (
      <div className="r-panel">
        <p className="r-price">{formatCents(total(job))}</p>
        <p>Labor and materials, fixed. {TECHNICIAN} arrives {formatWindow(job.quote!.windowStart, job.quote!.windowMinutes)}.</p>
        <button className="r-btn" onClick={() => act({ type: "approveQuote" })}>Approve price and time</button>
        <button className="r-btn-quiet" onClick={() => act({ type: "cancel" })}>Turn it down</button>
      </div>
    );
  if (change)
    return (
      <div className="r-panel">
        <h2>Approve this change?</h2>
        <p>{change.reason}</p>
        <Lines
          lines={change.lines}
          footer={<tr><th scope="row">New total if approved</th><td className="r-num">{formatCents(total(job) + sum(change.lines))}</td></tr>}
        />
        <button className="r-btn" onClick={() => act({ type: "decideChange", approve: true })}>Approve {formatCents(sum(change.lines))}</button>
        <button className="r-btn-quiet" onClick={() => act({ type: "decideChange", approve: false })}>
          Decline, stay at {formatCents(total(job))}
        </button>
      </div>
    );
  if (job.status === "review")
    return (
      <div className="r-panel">
        <h2>Is it right?</h2>
        <p>Check each finished item against the room. Nothing is due until you sign off.</p>
        <button className="r-btn" onClick={() => act({ type: "accept" })}>Sign off</button>
      </div>
    );
  if (job.status === "scheduled")
    return (
      <div className="r-panel">
        <h2>{formatWindow(job.quote!.windowStart, job.quote!.windowMinutes)}</h2>
        <p>{TECHNICIAN} is coming in person. Entry notes stay hidden from them until an hour before.</p>
        <button className="r-btn-quiet" onClick={() => act({ type: "cancel" })}>Cancel visit</button>
      </div>
    );
  if (job.status === "referred")
    return (
      <div className="r-panel">
        <h2>This needs a licensed contractor</h2>
        <ul>{job.referral?.map((r) => <li key={r}>{r}</li>)}</ul>
        <a href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/CheckLicense.aspx" target="_blank" rel="noreferrer">
          Check a license with the state
        </a>
      </div>
    );
  if (job.status === "requested")
    return (
      <div className="r-panel">
        <p>{TECHNICIAN} is pricing this. Nothing is booked yet.</p>
        <button className="r-btn-quiet" onClick={() => act({ type: "cancel" })}>Withdraw request</button>
      </div>
    );
  return null;
}

function Checklist({ job, act }: { job: Job; act: (a: Action) => boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!job.quote) return null;
  const canFlag = job.status === "review" || job.status === "closed";
  return (
    <section>
      <h2>Finished means</h2>
      <ul className="r-checks">
        {job.quote.checklist.map((item) => (
          <li key={item.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
            {item.photo && <img src={item.photo} alt={`Finished work: ${item.text}`} />}
            <div>
              <p>{item.text}</p>
              {item.issue && <p className="r-accent">You reported: {item.issue}</p>}
              {canFlag && open !== item.id && (
                <button className="r-link" onClick={() => setOpen(item.id)}>This isn’t right</button>
              )}
              {open === item.id && (
                <form
                  className="r-form"
                  onSubmit={onSubmit((d) => {
                    if (act({ type: "raiseIssue", itemId: item.id, text: field(d, "issue") })) setOpen(null);
                  })}
                >
                  <label>What’s wrong?<textarea name="issue" rows={2} required autoFocus /></label>
                  <div className="r-actions">
                    <button className="r-btn">Send back</button>
                    <button type="button" className="r-btn-quiet" onClick={() => setOpen(null)}>Never mind</button>
                  </div>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OwnerJob({ job }: { job: Job }) {
  const { attempt, error } = useAttempt();
  const act = (a: Action) => attempt(() => run(job.id, a, "owner"));
  const late = minutesLate(job);
  return (
    <article>
      <a className="r-back" href="#owner">All work orders</a>
      <header>
        <h1>{job.title}</h1>
        <p className="r-muted">{job.room}, work order {job.id}. {statusText(job, "owner")}.</p>
      </header>
      <div className="r-split">
        <aside>
          <Decision job={job} act={act} />
          {error}
          {late > 0 && <p className="r-accent">Arrived {late} minutes after the window.</p>}
        </aside>
        <div>
          <PriceSheet job={job} />
          <Checklist job={job} act={act} />
          <section>
            <h2>Your request</h2>
            <p>{job.description}</p>
            {job.care && <p>Protect: {job.care}</p>}
          </section>
          <History job={job} />
        </div>
      </div>
    </article>
  );
}

export function OwnerHome({ home }: { home: Home }) {
  const { attempt, error } = useAttempt();
  const [saved, setSaved] = useState(false);
  return (
    <>
      <h1>Home record</h1>
      <p>What anyone working here should know, so you only explain it once.</p>
      <section>
        <h2>Entry</h2>
        <form
          className="r-form"
          onChange={() => setSaved(false)}
          onSubmit={onSubmit((d) =>
            setSaved(attempt(() => updateHome({
              ...home,
              entry: field(d, "entry"),
              rules: field(d, "rules").split("\n").map((r) => r.trim()).filter(Boolean),
            }))),
          )}
        >
          <label>How to get in
            <textarea name="entry" rows={2} defaultValue={home.entry} />
            <span className="r-muted">Shown to {TECHNICIAN} from an hour before a visit until the work is finished.</span>
          </label>
          <label>House rules, one per line<textarea name="rules" rows={3} defaultValue={home.rules.join("\n")} /></label>
          {error}
          <div className="r-actions">
            <button className="r-btn">Save</button>
            <span role="status" className="r-muted">{saved && "Saved"}</span>
          </div>
        </form>
      </section>
      <section>
        <h2>Finishes</h2>
        {home.rooms.map((room) => <Finishes key={room.id} home={home} roomId={room.id} />)}
      </section>
    </>
  );
}

function Finishes({ home, roomId }: { home: Home; roomId: string }) {
  const { attempt, error } = useAttempt();
  const room = home.rooms.find((r) => r.id === roomId)!;
  const save = (finishes: typeof room.finishes) =>
    attempt(() => updateHome({ ...home, rooms: home.rooms.map((r) => (r.id === roomId ? { ...r, finishes } : r)) }));
  return (
    <div className="r-room">
      <h3>{room.name}</h3>
      <dl>
        {room.finishes.map((f, i) => (
          <div key={i}>
            <dt>{f.what}</dt>
            <dd>{f.spec}</dd>
            <button className="r-link" aria-label={`Remove ${f.what} from ${room.name}`} onClick={() => save(room.finishes.filter((_, n) => n !== i))}>Remove</button>
          </div>
        ))}
      </dl>
      <form
        className="r-inline"
        onSubmit={onSubmit((d, form) => {
          if (save([...room.finishes, { what: field(d, "what"), spec: field(d, "spec") }])) form.reset();
        })}
      >
        <input name="what" required aria-label={`Surface in ${room.name}`} placeholder="Surface" />
        <input name="spec" required aria-label={`Finish and care in ${room.name}`} placeholder="Finish and care" />
        <button className="r-btn-quiet">Add</button>
      </form>
      {error}
    </div>
  );
}
