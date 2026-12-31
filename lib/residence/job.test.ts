import assert from "node:assert/strict";
import { test } from "node:test";
import {
  apply, entryAccess, licenseBlocks, minutesLate, total,
  type Action, type Context, type Job, type Line, type Quote, type Role,
} from "./job.ts";

const T0 = new Date("2027-01-10T17:00:00Z");
const at = (min: number, licenseNumber: string | null = null): Context => ({
  now: new Date(T0.getTime() + min * 60_000),
  licenseNumber,
});
const labor = (cents: number): Line => ({ label: "Labor", kind: "labor", cents });
const facts = { needsPermit: false, partOfLargerProject: false, usesHelpers: false };
const quote = (over: Partial<Quote> = {}): Quote => ({
  ...facts,
  lines: [labor(400_00), { label: "Hinges", kind: "material", cents: 60_00 }],
  checklist: [{ id: "a", text: "Door closes" }, { id: "b", text: "Paint matches" }],
  windowStart: new Date(T0.getTime() + 24 * 3600_000).toISOString(),
  windowMinutes: 30,
  ...over,
});
const fresh = (): Job => ({
  id: "1", title: "Door", room: "Library", description: "", care: "",
  status: "requested", createdAt: T0.toISOString(), changes: [], log: [],
});
const DAY = 24 * 60;
const PHOTO = "data:image/jpeg;base64,x";

/** Runs [role, action, minute] steps in order. */
const run = (job: Job, ...steps: [Role, Action, number][]) =>
  steps.reduce((j, [role, action, min]) => apply(j, action, role, at(min)), job);

const onSite = () =>
  run(fresh(),
    ["technician", { type: "sendQuote", quote: quote() }, 0],
    ["owner", { type: "approveQuote" }, 5],
    ["technician", { type: "arrive" }, DAY + 10]);
const inReview = () =>
  run(onSite(),
    ["technician", { type: "addPhoto", itemId: "a", photo: PHOTO }, DAY + 60],
    ["technician", { type: "addPhoto", itemId: "b", photo: PHOTO }, DAY + 61],
    ["technician", { type: "finish" }, DAY + 62]);

test("happy path ends at exactly the approved price", () => {
  const done = run(inReview(), ["owner", { type: "accept" }, DAY + 70]);
  assert.equal(done.status, "closed");
  assert.equal(total(done), 460_00);
});

test("nobody can act for the other side", () => {
  const quoted = run(fresh(), ["technician", { type: "sendQuote", quote: quote() }, 0]);
  assert.throws(() => apply(quoted, { type: "approveQuote" }, "technician", at(1)), /Only the owner/);
  assert.throws(() => apply(inReview(), { type: "accept" }, "technician", at(1)), /Only the owner/);
});

test("work cannot start before the owner approves", () => {
  const quoted = run(fresh(), ["technician", { type: "sendQuote", quote: quote() }, 0]);
  assert.throws(() => apply(quoted, { type: "arrive" }, "technician", at(DAY)), /moved on/);
});

test("a change costs nothing unless the owner approves it", () => {
  const propose: Action = { type: "proposeChange", id: "c", reason: "Rotten jamb", lines: [labor(90_00)] };
  const waiting = run(onSite(), ["technician", propose, DAY + 20]);
  assert.equal(total(waiting), 460_00);
  assert.throws(() => apply(waiting, { type: "finish" }, "technician", at(DAY + 21)), /change to answer/);
  assert.equal(total(run(waiting, ["owner", { type: "decideChange", approve: false }, DAY + 22])), 460_00);
  assert.equal(total(run(waiting, ["owner", { type: "decideChange", approve: true }, DAY + 22])), 550_00);
});

test("unlicensed limit: under $1,000 passes, $1,000 does not", () => {
  assert.deepEqual(licenseBlocks(999_99, facts, null), []);
  assert.equal(licenseBlocks(1000_00, facts, null).length, 1);
  assert.deepEqual(licenseBlocks(5000_00, facts, "123456"), []);
});

test("permits, larger projects and paid helpers each block unlicensed work", () => {
  for (const key of ["needsPermit", "partOfLargerProject", "usesHelpers"] as const) {
    assert.equal(licenseBlocks(100_00, { ...facts, [key]: true }, null).length, 1, key);
    assert.throws(
      () => apply(fresh(), { type: "sendQuote", quote: quote({ [key]: true }) }, "technician", at(0)),
      /licensed contractor/, key);
  }
});

test("a change order cannot be used to creep past the limit", () => {
  const change: Action = { type: "proposeChange", id: "c", reason: "More", lines: [labor(540_00)] };
  assert.throws(() => apply(onSite(), change, "technician", at(DAY + 20)), /without a license/);
  assert.equal(apply(onSite(), change, "technician", at(DAY + 20, "123456")).changes.length, 1);
});

test("finishing needs a photo of every item", () => {
  const half = run(onSite(), ["technician", { type: "addPhoto", itemId: "a", photo: PHOTO }, DAY + 30]);
  assert.throws(() => apply(half, { type: "finish" }, "technician", at(DAY + 31)), /1 item still need/);
});

test("an issue clears the photo and must be re-proved, even after closing", () => {
  const closed = run(inReview(), ["owner", { type: "accept" }, DAY + 70]);
  const reopened = run(closed, ["owner", { type: "raiseIssue", itemId: "b", text: "Sheen is off" }, DAY * 60]);
  assert.equal(reopened.status, "correction");
  assert.throws(() => apply(reopened, { type: "finish" }, "technician", at(DAY * 61)), /photo/);
  const fixed = run(reopened,
    ["technician", { type: "addPhoto", itemId: "b", photo: PHOTO }, DAY * 61],
    ["technician", { type: "finish" }, DAY * 61]);
  assert.equal(fixed.status, "review");
  assert.equal(total(fixed), 460_00);
});

test("entry notes open an hour before the window and close when work is finished", () => {
  const scheduled = run(fresh(),
    ["technician", { type: "sendQuote", quote: quote() }, 0],
    ["owner", { type: "approveQuote" }, 5]);
  assert.equal(entryAccess(scheduled, at(DAY - 61).now), false);
  assert.equal(entryAccess(scheduled, at(DAY - 60).now), true);
  assert.equal(entryAccess(onSite(), at(DAY + 10).now), true);
  assert.equal(entryAccess(inReview(), at(DAY + 70).now), false);
});

test("lateness counts from the end of the window", () => {
  assert.equal(minutesLate(onSite()), 0);
  const late = run(fresh(),
    ["technician", { type: "sendQuote", quote: quote() }, 0],
    ["owner", { type: "approveQuote" }, 5],
    ["technician", { type: "arrive" }, DAY + 45]);
  assert.equal(minutesLate(late), 15);
});

test("a stale quote cannot be approved", () => {
  const quoted = run(fresh(), ["technician", { type: "sendQuote", quote: quote() }, 0]);
  assert.throws(() => apply(quoted, { type: "approveQuote" }, "owner", at(DAY + 31)), /has passed/);
});

test("bad prices are rejected", () => {
  for (const cents of [NaN, -5, 10.5])
    assert.throws(() => apply(fresh(), { type: "sendQuote", quote: quote({ lines: [labor(cents)] }) }, "technician", at(0)));
});
