"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  formatCents, pendingChange, sum, total,
  type Job, type Line, type Role, type Status,
} from "@/lib/residence/job";

const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

export const formatWindow = (startIso: string, minutes: number) => {
  const start = new Date(startIso);
  return `${day.format(start)}, ${time.formatRange(start, new Date(start.getTime() + minutes * 60_000))}`;
};
export const formatStamp = (iso: string) => {
  const d = new Date(iso);
  return `${day.format(d)}, ${time.format(d)}`;
};

const OWNER_STATUS: Record<Status, string> = {
  requested: "Being priced",
  quoted: "Price ready for you",
  scheduled: "Scheduled",
  on_site: "Work under way",
  review: "Ready for your sign-off",
  correction: "Being put right",
  closed: "Signed off",
  referred: "Needs a licensed contractor",
  cancelled: "Cancelled",
};
const TECH_STATUS: Record<Status, string> = {
  ...OWNER_STATUS,
  requested: "Needs a price",
  quoted: "Waiting on the owner",
  review: "Waiting on sign-off",
  correction: "Put right",
};

export function statusText(job: Job, role: Role) {
  if (job.status === "on_site" && pendingChange(job))
    return role === "owner" ? "Change needs your answer" : "Waiting on the owner";
  return (role === "owner" ? OWNER_STATUS : TECH_STATUS)[job.status];
}

/** True when the next move belongs to this person. */
export function needs(job: Job, role: Role) {
  const pending = !!pendingChange(job);
  return role === "owner"
    ? job.status === "quoted" || job.status === "review" || pending
    : job.status === "requested" || job.status === "correction" ||
        job.status === "scheduled" || (job.status === "on_site" && !pending);
}

export function JobRows({ jobs, role }: { jobs: Job[]; role: Role }) {
  return (
    <ul className="r-rows">
      {jobs.map((job) => (
        <li key={job.id}>
          <a href={`#${role}/${job.id}`}>
            <span className="r-row-main">
              <strong>{job.title}</strong>
              <span className="r-muted">{job.room}</span>
            </span>
            <span className="r-row-side">
              <span className={needs(job, role) ? "r-accent" : "r-muted"}>{statusText(job, role)}</span>
              {job.quote && <span className="r-num">{formatCents(total(job))}</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Lines({ lines, footer }: { lines: Line[]; footer?: ReactNode }) {
  return (
    <table className="r-lines">
      <thead className="r-sr">
        <tr><th>Item</th><th>Price</th></tr>
      </thead>
      <tbody>
        {lines.map((l, i) => (
          <tr key={i}>
            <td>{l.label} <span className="r-muted">{l.kind}</span></td>
            <td className="r-num">{formatCents(l.cents)}</td>
          </tr>
        ))}
      </tbody>
      {footer && <tfoot>{footer}</tfoot>}
    </table>
  );
}

export function PriceSheet({ job }: { job: Job }) {
  if (!job.quote) return null;
  const approved = job.changes.filter((c) => c.status === "approved");
  return (
    <section>
      <h2>Price</h2>
      <Lines
        lines={[...job.quote.lines, ...approved.flatMap((c) => c.lines)]}
        footer={
          <tr>
            <th scope="row">{job.status === "closed" ? "Due" : "Total, nothing added later without approval"}</th>
            <td className="r-num">{formatCents(total(job))}</td>
          </tr>
        }
      />
      {job.changes.some((c) => c.status === "declined") && (
        <p className="r-muted">
          Declined changes, not charged:{" "}
          {formatCents(job.changes.filter((c) => c.status === "declined").reduce((n, c) => n + sum(c.lines), 0))}
        </p>
      )}
    </section>
  );
}

export function History({ job }: { job: Job }) {
  return (
    <section>
      <h2>History</h2>
      <ol className="r-history">
        {job.log.toReversed().map((e, i) => (
          <li key={i}>
            <span>{e.text}</span>
            <span className="r-muted">{e.by === "owner" ? "Owner" : "Technician"}, {formatStamp(e.at)}</span>
          </li>
        ))}
      </ol>
    </section>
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
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      return false;
    }
  };
  return { attempt, setError, error: error && <p role="alert" className="r-error">{error}</p> };
}

export const onSubmit = (fn: (data: FormData, form: HTMLFormElement) => void) =>
  (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    fn(new FormData(e.currentTarget), e.currentTarget);
  };

export const field = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
