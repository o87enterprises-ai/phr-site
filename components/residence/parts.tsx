"use client";

import { useState, type ReactNode } from "react";
import {
  CalendarDays, Camera, Check, CircleCheckBig, CircleX, Hammer, Hourglass, Package, RotateCcw,
  ShieldAlert, Tag, Wrench, type LucideIcon,
} from "lucide-react";
import { formatCents, pendingChange, sum, total, type Job, type Line, type Role } from "@/lib/residence/job";
import { ROOMS, THINGS, type Pick } from "./catalog";
import { photoToDataUrl } from "./photo";

export const thingOf = (job: Job) => THINGS[job.thing] ?? THINGS.other;
export const roomOf = (job: Job) => ROOMS[job.room] ?? ROOMS.other;

const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const hourFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric" });

export function When({ start, minutes }: { start: string; minutes: number }) {
  const from = new Date(start);
  return (
    <p className="r-when">
      <CalendarDays aria-hidden />
      <span>{dayFmt.format(from)}</span>
      <span>{hourFmt.formatRange(from, new Date(from.getTime() + minutes * 60_000))}</span>
    </p>
  );
}

/** What this person sees as the job's state, and whether it is their turn. */
export function stateOf(job: Job, role: Role): { label: string; icon: LucideIcon; turn: boolean } {
  const owner = role === "owner";
  const wait = { icon: Hourglass, turn: false };
  if (pendingChange(job))
    return owner ? { label: "Price change", icon: Tag, turn: true } : { label: "Waiting for owner", ...wait };
  switch (job.status) {
    case "requested":
      return owner ? { label: "Getting your price", ...wait } : { label: "Set the price", icon: Tag, turn: true };
    case "quoted":
      return owner ? { label: "Price ready", icon: Tag, turn: true } : { label: "Waiting for owner", ...wait };
    case "scheduled":
      return { label: owner ? "We’re coming" : "Go here", icon: CalendarDays, turn: !owner };
    case "on_site":
      return { label: "Working now", icon: Wrench, turn: !owner };
    case "correction":
      return { label: owner ? "Fixing it again" : "Fix again", icon: RotateCcw, turn: !owner };
    case "review":
      return owner ? { label: "Check the work", icon: CircleCheckBig, turn: true } : { label: "Waiting for owner", ...wait };
    case "closed":
      return { label: "All done", icon: CircleCheckBig, turn: false };
    case "referred":
      return { label: "Needs licensed pro", icon: ShieldAlert, turn: false };
    case "cancelled":
      return { label: "Cancelled", icon: CircleX, turn: false };
  }
}

type TileProps = {
  icon: LucideIcon;
  label: string;
  sub?: ReactNode;
  tone?: "main" | "plain";
  pressed?: boolean;
} & ({ href: string; onClick?: never } | { href?: never; onClick: () => void });

export function Tile({ icon: Icon, label, sub, tone = "plain", pressed, href, onClick }: TileProps) {
  const inner = (
    <>
      <Icon aria-hidden />
      <span className="r-tile-label">{label}</span>
      {sub && <span className="r-tile-sub">{sub}</span>}
      {pressed && <Check className="r-tick" aria-hidden strokeWidth={3} />}
    </>
  );
  return href ? (
    <a className="r-tile" data-tone={tone} href={href}>{inner}</a>
  ) : (
    <button type="button" className="r-tile" data-tone={tone} aria-pressed={pressed} onClick={onClick}>{inner}</button>
  );
}

export function JobTile({ job, role }: { job: Job; role: Role }) {
  const s = stateOf(job, role);
  return (
    <Tile href={`#${role}/${job.id}`} icon={thingOf(job).icon} label={s.label} sub={roomOf(job).label} tone={s.turn ? "main" : "plain"} />
  );
}

/** Picture tiles that switch on and off. */
export function Toggles({ options, on, toggle }: { options: Record<string, Pick>; on: (id: string) => boolean; toggle: (id: string) => void }) {
  return (
    <div className="r-tiles r-small">
      {Object.entries(options).map(([id, o]) => (
        <Tile key={id} icon={o.icon} label={o.label} pressed={on(id)} tone={on(id) ? "main" : "plain"} onClick={() => toggle(id)} />
      ))}
    </div>
  );
}

/** Read-only row of pictures. */
export function Pictures({ items }: { items: Pick[] }) {
  return (
    <ul className="r-pictures">
      {items.map((p) => <li key={p.label}><p.icon aria-hidden />{p.label}</li>)}
    </ul>
  );
}

const STEPS: [LucideIcon, string][] = [[Tag, "Price"], [CalendarDays, "Day"], [Wrench, "Fix"], [Check, "Done"]];
const STEP_AT: Partial<Record<Job["status"], number>> = {
  requested: 0, quoted: 0, scheduled: 1, on_site: 2, correction: 2, review: 3, closed: 4,
};

export function Steps({ job }: { job: Job }) {
  const at = STEP_AT[job.status];
  if (at === undefined) return null;
  return (
    <ol className="r-steps">
      {STEPS.map(([Icon, label], i) => (
        <li key={label} data-state={i < at ? "past" : i === at ? "now" : "next"} aria-current={i === at ? "step" : undefined}>
          <span><Icon aria-hidden /></span>{label}
        </li>
      ))}
    </ol>
  );
}

const byKind = (lines: Line[], kind: Line["kind"]) => sum(lines.filter((l) => l.kind === kind));

/** One big number, split into work and parts. */
export function Price({ job }: { job: Job }) {
  if (!job.quote) return null;
  const lines = [...job.quote.lines, ...job.changes.filter((c) => c.status === "approved").flatMap((c) => c.lines)];
  return (
    <div className="r-price">
      <strong>{formatCents(total(job))}</strong>
      <ul>
        <li><Hammer aria-hidden />Work {formatCents(byKind(lines, "labor"))}</li>
        <li><Package aria-hidden />Parts {formatCents(byKind(lines, "material"))}</li>
      </ul>
    </div>
  );
}

export function PhotoButton({ label, onPhoto, onError, src }: {
  label: string; src?: string; onPhoto: (url: string) => void; onError: (message: string) => void;
}) {
  return (
    <label className="r-photo" data-filled={!!src}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
      {src ? <img src={src} alt="" /> : <Camera aria-hidden />}
      <span>{label}{src && <Check aria-hidden strokeWidth={3} />}</span>
      <input
        type="file"
        accept="image/*"
        aria-label={`Photo: ${label}`}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            onPhoto(await photoToDataUrl(file));
          } catch {
            onError("Try another photo");
          }
        }}
      />
    </label>
  );
}

export function Btn({ icon: Icon, label, quiet, ...rest }: { icon: LucideIcon; label: string; quiet?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="r-btn" data-quiet={quiet} {...rest}><Icon aria-hidden strokeWidth={2.5} />{label}</button>
  );
}

/** Asks once more before something that can't be undone. */
export function Confirm({ icon, label, ask, onYes }: { icon: LucideIcon; label: string; ask: string; onYes: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Btn quiet icon={icon} label={label} onClick={() => setOpen(true)} />;
  return (
    <div className="r-confirm" role="group" aria-label={ask}>
      <p>{ask}</p>
      <div className="r-btns">
        <Btn icon={Check} label="Yes" onClick={() => { setOpen(false); onYes(); }} />
        <Btn quiet icon={CircleX} label="No" onClick={() => setOpen(false)} />
      </div>
    </div>
  );
}

/** Runs a store call and shows its message if a rule refuses it. */
export function useAttempt() {
  const [error, setError] = useState("");
  const attempt = (fn: () => void) => {
    try {
      fn();
      setError("");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again");
      return false;
    }
  };
  return { attempt, setError, error: error && <p role="alert" className="r-error"><ShieldAlert aria-hidden />{error}</p> };
}
