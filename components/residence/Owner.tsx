"use client";

import { useState } from "react";
import { ArrowRight, Check, CircleX, ExternalLink, House, KeyRound, LayoutGrid, Phone, Send, ThumbsDown, ThumbsUp, Wrench, X } from "lucide-react";
import { PHONE } from "@/lib/residence/config";
import { formatCents, minutesLate, pendingChange, sum, total, type Action, type Job } from "@/lib/residence/job";
import type { Home } from "@/lib/residence/seed";
import { request, run, updateHome } from "@/lib/residence/store";
import { CARE, REASONS, ROOMS, RULES, THINGS } from "./catalog";
import { Btn, Confirm, JobTile, PhotoButton, Price, roomOf, stateOf, Steps, thingOf, Tile, Toggles, useAttempt, When } from "./parts";

export function OwnerStart({ jobs }: { jobs: Job[] }) {
  const mine = jobs.filter((j) => stateOf(j, "owner").turn);
  return (
    <>
      <h1>{mine.length ? "Tap to answer" : "Hello"}</h1>
      {mine.length > 0 && <div className="r-tiles">{mine.map((j) => <JobTile key={j.id} job={j} role="owner" />)}</div>}
      <div className="r-tiles">
        <Tile href="#owner/fix" icon={Wrench} label="Fix something" tone={mine.length ? "plain" : "main"} />
        <Tile href="#owner/jobs" icon={LayoutGrid} label="My jobs" />
        <Tile href="#owner/house" icon={House} label="My house" />
        <Tile href={`tel:${PHONE}`} icon={Phone} label="Call us" />
      </div>
    </>
  );
}

export function OwnerJobs({ jobs }: { jobs: Job[] }) {
  return (
    <>
      <h1>My jobs</h1>
      <div className="r-tiles">{jobs.map((j) => <JobTile key={j.id} job={j} role="owner" />)}</div>
    </>
  );
}

/** Room, then thing, then photo. The path holds the answers so Back works. */
export function OwnerFix({ room, thing }: { room?: string; thing?: string }) {
  const { attempt, error, setError } = useAttempt();
  const [photo, setPhoto] = useState<string>();
  const [note, setNote] = useState("");

  if (!room || !ROOMS[room])
    return (
      <>
        <h1>Which room?</h1>
        <div className="r-tiles">
          {Object.entries(ROOMS).map(([id, r]) => <Tile key={id} href={`#owner/fix/${id}`} icon={r.icon} label={r.label} />)}
        </div>
      </>
    );
  if (!thing || !THINGS[thing])
    return (
      <>
        <h1>What’s broken?</h1>
        <div className="r-tiles r-three">
          {Object.entries(THINGS).map(([id, t]) => <Tile key={id} href={`#owner/fix/${room}/${id}`} icon={t.icon} label={t.label} />)}
        </div>
      </>
    );
  return (
    <div className="r-one">
      <h1>Show us</h1>
      <PhotoButton label={photo ? "Got it" : "Take a photo"} src={photo} onPhoto={setPhoto} onError={setError} />
      <textarea aria-label="Say more" placeholder="Say more (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      {error}
      <Btn
        icon={Send}
        label="Send"
        disabled={!photo && !note.trim()}
        onClick={() => attempt(() => {
          const id = request({ room, thing, photo, note: note.trim() || undefined });
          location.replace(`#owner/${id}`);
        })}
      />
    </div>
  );
}

function Answer({ job, act }: { job: Job; act: (a: Action) => boolean }) {
  const [wrong, setWrong] = useState(false);
  const change = pendingChange(job);
  const items = job.quote?.checklist ?? [];

  if (change) {
    const reason = REASONS[change.reason] ?? REASONS.extra;
    return (
      <>
        <p className="r-reason"><reason.icon aria-hidden />{reason.label}</p>
        <p className="r-shift">
          <s><span className="r-sr">Now </span>{formatCents(total(job))}</s>
          <ArrowRight aria-hidden />
          <strong><span className="r-sr">New </span>{formatCents(total(job) + sum(change.lines))}</strong>
        </p>
        <div className="r-btns">
          <Btn icon={Check} label="Yes" onClick={() => act({ type: "decideChange", approve: true })} />
          <Btn quiet icon={X} label={`Keep ${formatCents(total(job))}`} onClick={() => act({ type: "decideChange", approve: false })} />
        </div>
      </>
    );
  }
  switch (job.status) {
    case "quoted":
      return (
        <>
          <Price job={job} />
          <When start={job.quote!.windowStart} minutes={job.quote!.windowMinutes} />
          <div className="r-btns">
            <Btn icon={Check} label="Yes" onClick={() => act({ type: "approveQuote" })} />
            <Confirm icon={X} label="No" ask="Cancel this job?" onYes={() => act({ type: "cancel" })} />
          </div>
        </>
      );
    case "scheduled":
      return (
        <>
          <When start={job.quote!.windowStart} minutes={job.quote!.windowMinutes} />
          <Price job={job} />
          <Confirm icon={CircleX} label="Cancel job" ask="Cancel this job?" onYes={() => act({ type: "cancel" })} />
        </>
      );
    case "requested":
      return <Confirm icon={CircleX} label="Cancel job" ask="Cancel this job?" onYes={() => act({ type: "cancel" })} />;
    case "review":
    case "closed":
      return (
        <>
          {wrong && <h2>Tap what’s wrong</h2>}
          <ul className="r-proof">
            {items.map((i) => {
              // eslint-disable-next-line @next/next/no-img-element -- local data URL
              const body = <><img src={i.photo} alt="" /><span>{i.text}</span></>;
              return (
                <li key={i.id}>
                  {wrong ? (
                    <button type="button" onClick={() => { if (act({ type: "raiseIssue", itemId: i.id, text: "Not right" })) setWrong(false); }}>{body}</button>
                  ) : body}
                </li>
              );
            })}
          </ul>
          <Price job={job} />
          {wrong ? (
            <Btn quiet icon={X} label="Go back" onClick={() => setWrong(false)} />
          ) : (
            <div className="r-btns">
              {job.status === "review" && <Btn icon={ThumbsUp} label="Good" onClick={() => act({ type: "accept" })} />}
              <Btn quiet icon={ThumbsDown} label="Not right" onClick={() => setWrong(true)} />
            </div>
          )}
        </>
      );
    case "referred":
      return (
        <>
          <ul className="r-pictures">{job.referral?.map((r) => <li key={r}>{r}</li>)}</ul>
          <a className="r-btn" href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/CheckLicense.aspx" target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden />Find a pro
          </a>
        </>
      );
    default:
      return <Price job={job} />;
  }
}

export function OwnerJob({ job }: { job: Job }) {
  const { attempt, error } = useAttempt();
  const act = (a: Action) => attempt(() => run(job.id, a, "owner"));
  const state = stateOf(job, "owner");
  const late = minutesLate(job);
  const Icon = thingOf(job).icon;
  return (
    <div className="r-one">
      <header className="r-title">
        <Icon aria-hidden />
        <div>
          <h1>{state.label}</h1>
          <p>{thingOf(job).label}, {roomOf(job).label.toLowerCase()}</p>
        </div>
      </header>
      <Steps job={job} />
      {late > 0 && <p className="r-reason">{late} min late</p>}
      <Answer key={job.status} job={job} act={act} />
      {error}
    </div>
  );
}

export function OwnerHouse({ home }: { home: Home }) {
  const { attempt, error } = useAttempt();
  const save = (patch: Partial<Home>) => attempt(() => updateHome({ ...home, ...patch }));
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  return (
    <>
      <h1>My house</h1>
      <label className="r-code">
        <KeyRound aria-hidden />
        <span>Gate code</span>
        <input inputMode="numeric" autoComplete="off" value={home.code} onChange={(e) => save({ code: e.target.value })} />
      </label>
      {error}
      <h2>House rules</h2>
      <Toggles options={RULES} on={(id) => home.rules.includes(id)} toggle={(id) => save({ rules: flip(home.rules, id) })} />
      <h2>Be careful with</h2>
      <Toggles options={CARE} on={(id) => home.care.includes(id)} toggle={(id) => save({ care: flip(home.care, id) })} />
    </>
  );
}
