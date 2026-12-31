"use client";

import { useState } from "react";
import { Check, Hammer, KeyRound, Lock, MapPin, Package, Send, ShieldAlert, Tag, X } from "lucide-react";
import { LICENSE_NUMBER } from "@/lib/residence/config";
import { ACCESS_LEAD_MINUTES, entryAccess, formatCents, licenseBlocks, pendingChange, sum, type Action, type Job, type Line } from "@/lib/residence/job";
import type { Home } from "@/lib/residence/seed";
import { run, useNow } from "@/lib/residence/store";
import { CARE, FACTS, REASONS, RULES } from "./catalog";
import { Btn, JobTile, PhotoButton, Pictures, Price, roomOf, stateOf, Steps, thingOf, Toggles, useAttempt, When } from "./parts";

export function TechStart({ jobs }: { jobs: Job[] }) {
  const live = jobs
    .filter((j) => !["closed", "cancelled", "referred"].includes(j.status))
    .sort((a, b) => Number(stateOf(b, "technician").turn) - Number(stateOf(a, "technician").turn));
  return (
    <>
      <h1>{live.length ? "Your jobs" : "No jobs now"}</h1>
      <div className="r-tiles">{live.map((j) => <JobTile key={j.id} job={j} role="technician" />)}</div>
    </>
  );
}

const cents = (dollars: string) => (dollars.trim() === "" ? 0 : Math.round(Number(dollars) * 100));

/** Two numbers are enough: work and parts. */
function useMoney() {
  const [work, setWork] = useState("");
  const [parts, setParts] = useState("");
  const lines: Line[] = [
    { label: "Work", kind: "labor" as const, cents: cents(work) },
    { label: "Parts", kind: "material" as const, cents: cents(parts) },
  ].filter((l) => l.cents !== 0); // NaN stays, so a bad number is refused
  const known = sum(lines.filter((l) => Number.isFinite(l.cents)));
  const inputs = (
    <div className="r-money">
      <label><Hammer aria-hidden />Work<input inputMode="decimal" placeholder="$0" value={work} onChange={(e) => setWork(e.target.value)} /></label>
      <label><Package aria-hidden />Parts<input inputMode="decimal" placeholder="$0" value={parts} onChange={(e) => setParts(e.target.value)} /></label>
      <output>{formatCents(known)}</output>
    </div>
  );
  return { lines, known, inputs };
}

const HOURS = [8, 10, 12, 14, 16];
const dayName = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const hourName = new Intl.DateTimeFormat("en-US", { hour: "numeric" });

function SetPrice({ job, now, act }: { job: Job; now: Date; act: (a: Action) => boolean }) {
  const { lines, known, inputs } = useMoney();
  const [facts, setFacts] = useState({ needsPermit: false, partOfLargerProject: false, usesHelpers: false });
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState<number>();
  const blocks = licenseBlocks(known, facts, LICENSE_NUMBER);
  const at = (d: number, h: number) => {
    const t = new Date(now);
    t.setDate(t.getDate() + d);
    t.setHours(h, 0, 0, 0);
    return t;
  };
  return (
    <>
      {inputs}
      <Toggles
        options={FACTS}
        on={(id) => facts[id as keyof typeof facts]}
        toggle={(id) => setFacts({ ...facts, [id]: !facts[id as keyof typeof facts] })}
      />
      {blocks.length > 0 ? (
        <div className="r-stop" role="status">
          <p><ShieldAlert aria-hidden />License needed</p>
          <ul className="r-pictures">{blocks.map((b) => <li key={b}>{b}</li>)}</ul>
          <Btn icon={Send} label="Tell the owner" onClick={() => act({ type: "refer", facts, lines })} />
        </div>
      ) : (
        <>
          <h2>When?</h2>
          <div className="r-chips" role="group" aria-label="Day">
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <button type="button" key={d} aria-pressed={day === d} onClick={() => setDay(d)}>
                {dayName.format(at(d, 12))}<strong>{at(d, 12).getDate()}</strong>
              </button>
            ))}
          </div>
          <div className="r-chips" role="group" aria-label="Time">
            {HOURS.map((h) => (
              <button type="button" key={h} aria-pressed={hour === h} disabled={at(day, h) <= now} onClick={() => setHour(h)}>
                {hourName.format(at(day, h))}
              </button>
            ))}
          </div>
          <Btn
            icon={Send}
            label="Send price"
            disabled={known === 0 || hour === undefined || at(day, hour) <= now}
            onClick={() => act({
              type: "sendQuote",
              quote: {
                ...facts,
                lines,
                checklist: thingOf(job).done.map((text, i) => ({ id: String(i), text })),
                windowStart: at(day, hour!).toISOString(),
                windowMinutes: 60,
              },
            })}
          />
        </>
      )}
    </>
  );
}

function ChangePrice({ act, close }: { act: (a: Action) => boolean; close: () => void }) {
  const { lines, inputs } = useMoney();
  const [reason, setReason] = useState("");
  return (
    <>
      <h2>Why more?</h2>
      <Toggles options={REASONS} on={(id) => reason === id} toggle={setReason} />
      {inputs}
      <div className="r-btns">
        <Btn icon={Send} label="Ask owner" onClick={() => { if (act({ type: "proposeChange", id: crypto.randomUUID(), reason, lines })) close(); }} />
        <Btn quiet icon={X} label="Go back" onClick={close} />
      </div>
    </>
  );
}

export function TechJob({ job, home }: { job: Job; home: Home }) {
  const { attempt, error, setError } = useAttempt();
  const [changing, setChanging] = useState(false);
  const now = useNow();
  const act = (a: Action) => attempt(() => run(job.id, a, "technician"));
  const access = entryAccess(job, now);
  const working = job.status === "on_site" || job.status === "correction";
  const change = pendingChange(job);
  const Icon = thingOf(job).icon;
  const warn = [...home.rules.map((id) => RULES[id]), ...home.care.map((id) => CARE[id])].filter(Boolean);
  const opens = job.quote && new Date(new Date(job.quote.windowStart).getTime() - ACCESS_LEAD_MINUTES * 60_000);

  return (
    <div className="r-one">
      <header className="r-title">
        <Icon aria-hidden />
        <div>
          <h1>{stateOf(job, "technician").label}</h1>
          <p>{thingOf(job).label}, {roomOf(job).label.toLowerCase()}</p>
        </div>
      </header>
      <Steps job={job} />
      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
      {!working && job.photo && <img className="r-shot" src={job.photo} alt="What’s broken" />}
      {job.note && <blockquote>{job.note}</blockquote>}

      {job.status === "requested" && <SetPrice job={job} now={now} act={act} />}
      {job.status === "scheduled" && <When start={job.quote!.windowStart} minutes={job.quote!.windowMinutes} />}
      {(job.status === "scheduled" || working) && (
        <p className="r-code">
          {access ? <KeyRound aria-hidden /> : <Lock aria-hidden />}
          <span>Gate code</span>
          <strong>{access ? home.code : `Opens ${dayName.format(opens!)} ${hourName.format(opens!)}`}</strong>
        </p>
      )}
      {job.status === "scheduled" && <Btn icon={MapPin} label="I’m here" disabled={!access} onClick={() => act({ type: "arrive" })} />}

      {working && !changing && (
        <>
          <div className="r-photos">
            {job.quote!.checklist.map((i) => (
              <PhotoButton key={i.id} label={i.issue ? `Fix: ${i.text}` : i.text} src={i.photo} onError={setError} onPhoto={(photo) => act({ type: "addPhoto", itemId: i.id, photo })} />
            ))}
          </div>
          {!change && (
            <div className="r-btns">
              <Btn icon={Check} label="All done" onClick={() => act({ type: "finish" })} />
              {job.status === "on_site" && <Btn quiet icon={Tag} label="Costs more" onClick={() => setChanging(true)} />}
            </div>
          )}
        </>
      )}
      {changing && <ChangePrice act={act} close={() => setChanging(false)} />}
      {error}
      {!["requested", "closed"].includes(job.status) && !changing && <Price job={job} />}
      {warn.length > 0 && <Pictures items={warn} />}
    </div>
  );
}
