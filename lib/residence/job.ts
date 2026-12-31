/**
 * Rules for a Precision Residence work order.
 *
 * Pure functions, no I/O: `apply` takes a job and an action and returns the next
 * job, or throws RuleError. Messages are shown on screen, so four words at most.
 * Each rule answers a complaint found in docs/residence-research.md.
 */

export type Role = "owner" | "technician";

export type Status =
  | "requested" // owner described the work, technician has not priced it
  | "quoted" // fixed price and window waiting on the owner
  | "scheduled" // approved
  | "on_site" // work under way
  | "review" // technician is done, owner has not signed off
  | "correction" // owner found something, technician is putting it right
  | "closed"
  | "referred" // needs a licensed contractor
  | "cancelled";

export interface Line {
  label: string;
  kind: "labor" | "material";
  cents: number;
}

export interface CheckItem {
  id: string;
  text: string;
  photo?: string; // data URL
  issue?: string; // what the owner says is wrong; cleared by a new photo
}

/** Facts that decide whether California's minor-work exemption can apply. */
export interface ScopeFacts {
  needsPermit: boolean;
  partOfLargerProject: boolean;
  usesHelpers: boolean;
}

export interface Quote extends ScopeFacts {
  lines: Line[];
  checklist: CheckItem[];
  windowStart: string; // ISO
  windowMinutes: number;
}

export interface Change {
  id: string;
  reason: string;
  lines: Line[];
  status: "pending" | "approved" | "declined";
}

export interface LogEntry {
  at: string;
  by: Role;
  text: string;
}

export interface Job {
  id: string;
  thing: string; // catalog id: what is broken
  room: string; // catalog id
  note?: string;
  photo?: string; // data URL from the owner
  status: Status;
  createdAt: string;
  quote?: Quote;
  changes: Change[];
  arrivedAt?: string;
  closedAt?: string;
  referral?: string[];
  log: LogEntry[];
}

export type Action =
  | { type: "sendQuote"; quote: Quote }
  | { type: "refer"; facts: ScopeFacts; lines: Line[] }
  | { type: "approveQuote" }
  | { type: "cancel" }
  | { type: "arrive" }
  | { type: "proposeChange"; id: string; reason: string; lines: Line[] }
  | { type: "decideChange"; approve: boolean }
  | { type: "addPhoto"; itemId: string; photo: string }
  | { type: "finish" }
  | { type: "raiseIssue"; itemId: string; text: string }
  | { type: "accept" };

export interface Context {
  now: Date;
  /** CSLB license number, or null when the business is working unlicensed. */
  licenseNumber: string | null;
}

export class RuleError extends Error {}

const ACTOR: Record<Action["type"], Role> = {
  sendQuote: "technician",
  refer: "technician",
  approveQuote: "owner",
  cancel: "owner",
  arrive: "technician",
  proposeChange: "technician",
  decideChange: "owner",
  addPhoto: "technician",
  finish: "technician",
  raiseIssue: "owner",
  accept: "owner",
};

export const sum = (lines: Line[]) => lines.reduce((n, l) => n + l.cents, 0);

/** The one price the owner owes: the quote plus changes they approved. */
export function total(job: Job): number {
  const approved = job.changes.filter((c) => c.status === "approved");
  return sum(job.quote?.lines ?? []) + approved.reduce((n, c) => n + sum(c.lines), 0);
}

export const pendingChange = (job: Job) => job.changes.find((c) => c.status === "pending");

/** Work is "less than" this, labor and materials together (Cal. BPC 7048). */
export const UNLICENSED_LIMIT_CENTS = 1000_00;

/**
 * Why this work can't be done under the minor-work exemption. Empty = allowed.
 * Holding a license clears these checks, but the license class must still cover
 * the trade and permits must still be pulled; that stays a human decision.
 */
export function licenseBlocks(
  cents: number,
  facts: ScopeFacts,
  licenseNumber: string | null,
): string[] {
  if (licenseNumber) return [];
  const blocks: string[] = [];
  if (cents >= UNLICENSED_LIMIT_CENTS)
    blocks.push("$1,000 or more");
  if (facts.needsPermit) blocks.push("Needs permit");
  if (facts.partOfLargerProject)
    blocks.push("Bigger project");
  if (facts.usesHelpers) blocks.push("Paid helper");
  return blocks;
}

export const windowEnd = (q: Quote) =>
  new Date(new Date(q.windowStart).getTime() + q.windowMinutes * 60_000);

/** Minutes past the end of the arrival window, or 0. */
export function minutesLate(job: Job): number {
  if (!job.quote || !job.arrivedAt) return 0;
  const late = new Date(job.arrivedAt).getTime() - windowEnd(job.quote).getTime();
  return Math.max(0, Math.round(late / 60_000));
}

export const ACCESS_LEAD_MINUTES = 60;

/**
 * Whether the technician may read gate codes and entry notes right now.
 * Opens an hour before the window and shuts when the work is marked finished.
 * Raising an issue opens it again for the return visit.
 */
export function entryAccess(job: Job, now: Date): boolean {
  if (job.status === "on_site" || job.status === "correction") return true;
  if (job.status !== "scheduled" || !job.quote) return false;
  const opens = new Date(job.quote.windowStart).getTime() - ACCESS_LEAD_MINUTES * 60_000;
  return now.getTime() >= opens;
}

function need(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RuleError(message);
}

function checkLines(lines: Line[]) {
  need(lines.length > 0, "Add a price");
  for (const l of lines) {
    need(l.label.trim(), "Line needs a name");
    need(Number.isInteger(l.cents) && l.cents >= 0, "Check the price");
  }
  need(sum(lines) > 0, "Add a price");
}

const usd = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
export { usd as formatCents };

export function apply(job: Job, action: Action, role: Role, ctx: Context): Job {
  need(ACTOR[action.type] === role, `Only the ${ACTOR[action.type]} can`);

  const in_ = (...s: Status[]) =>
    need(s.includes(job.status), "This job moved on");
  const next = (patch: Partial<Job>, text: string): Job => ({
    ...job,
    ...patch,
    log: [...job.log, { at: ctx.now.toISOString(), by: role, text }],
  });
  const item = (id: string) => {
    const found = job.quote?.checklist.find((i) => i.id === id);
    need(found, "Item not found");
    return found;
  };
  const withItem = (id: string, patch: Partial<CheckItem>): Quote => ({
    ...job.quote!,
    checklist: job.quote!.checklist.map((i) => (i.id === id ? { ...i, ...patch } : i)),
  });

  switch (action.type) {
    case "sendQuote": {
      in_("requested", "quoted");
      const q = action.quote;
      checkLines(q.lines);
      need(
        q.checklist.length > 0 && q.checklist.every((i) => i.text.trim()),
        "Add finished items",
      );
      const start = new Date(q.windowStart).getTime();
      need(Number.isFinite(start), "Pick a time");
      need(start > ctx.now.getTime(), "Pick a later time");
      const blocks = licenseBlocks(sum(q.lines), q, ctx.licenseNumber);
      need(blocks.length === 0, "License needed");
      return next({ status: "quoted", quote: q }, `Quoted a fixed ${usd(sum(q.lines))}`);
    }

    case "refer": {
      in_("requested", "quoted");
      const blocks = licenseBlocks(sum(action.lines), action.facts, ctx.licenseNumber);
      need(blocks.length > 0, "No license needed");
      return next(
        { status: "referred", referral: blocks, quote: undefined },
        "Referred to a licensed contractor",
      );
    }

    case "approveQuote":
      in_("quoted");
      need(
        windowEnd(job.quote!).getTime() > ctx.now.getTime(),
        "That time passed",
      );
      return next({ status: "scheduled" }, `Approved ${usd(total(job))}`);

    case "cancel":
      in_("requested", "quoted", "scheduled");
      return next({ status: "cancelled" }, "Cancelled");

    case "arrive": {
      in_("scheduled");
      need(entryAccess(job, ctx.now), "Too early");
      const arrived = { ...job, arrivedAt: ctx.now.toISOString() };
      const late = minutesLate(arrived);
      return next(
        { status: "on_site", arrivedAt: arrived.arrivedAt },
        late ? `Arrived ${late} min after the window` : "Arrived within the window",
      );
    }

    case "proposeChange": {
      in_("on_site");
      need(!pendingChange(job), "Owner must answer first");
      need(action.reason.trim(), "Pick a reason");
      checkLines(action.lines);
      const blocks = licenseBlocks(
        total(job) + sum(action.lines),
        job.quote!,
        ctx.licenseNumber,
      );
      need(
        blocks.length === 0,
        "License needed",
      );
      const change: Change = {
        id: action.id,
        reason: action.reason.trim(),
        lines: action.lines,
        status: "pending",
      };
      return next(
        { changes: [...job.changes, change] },
        `Asked to add ${usd(sum(action.lines))}: ${change.reason}`,
      );
    }

    case "decideChange": {
      const change = pendingChange(job);
      need(change, "Nothing to answer");
      const status = action.approve ? "approved" : "declined";
      return next(
        { changes: job.changes.map((c) => (c === change ? { ...c, status } : c)) },
        `${action.approve ? "Approved" : "Declined"} the ${usd(sum(change.lines))} change`,
      );
    }

    case "addPhoto": {
      in_("on_site", "correction");
      const found = item(action.itemId);
      need(action.photo.startsWith("data:image/"), "Add a photo");
      return next(
        { quote: withItem(found.id, { photo: action.photo, issue: undefined }) },
        `Photographed “${found.text}”`,
      );
    }

    case "finish": {
      in_("on_site", "correction");
      need(!pendingChange(job), "Owner must answer first");
      const missing = job.quote!.checklist.filter((i) => !i.photo).length;
      need(missing === 0, `${missing} more photo${missing === 1 ? "" : "s"}`);
      return next({ status: "review" }, "Finished, ready for sign-off");
    }

    case "raiseIssue": {
      // Closed jobs can be reopened: some faults only show up later.
      in_("review", "closed");
      const found = item(action.itemId);
      need(action.text.trim(), "Say what's wrong");
      return next(
        {
          status: "correction",
          closedAt: undefined,
          quote: withItem(found.id, { photo: undefined, issue: action.text.trim() }),
        },
        `Not right: “${found.text}”. ${action.text.trim()}`,
      );
    }

    case "accept":
      in_("review");
      return next(
        { status: "closed", closedAt: ctx.now.toISOString() },
        `Signed off. ${usd(total(job))} due`,
      );
  }
}
