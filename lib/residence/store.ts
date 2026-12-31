"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { LICENSE_NUMBER } from "./config";
import { apply, type Action, type Job, type Role } from "./job";
import { seed, type Home, type State } from "./seed";

/**
 * Preview storage: one browser, no server. Both roles share this state, so
 * nothing here is a security boundary. Before real use, `run` moves behind an
 * authenticated API and entry notes must only leave the server when
 * `entryAccess` allows it.
 */
const KEY = "phr-residence-v1";
let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return (state = JSON.parse(raw) as State);
  } catch {
    // unreadable or blocked storage: fall through to sample data
  }
  return (state = seed(new Date()));
}

function save(next: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new Error("This browser is out of space for the preview. Reset it and try again.");
  }
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    state = null; // changed in another tab
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** null while prerendering and hydrating. */
export const useResidence = () => useSyncExternalStore(subscribe, load, () => null);

/** Re-renders twice a minute so time-based access opens without a reload. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Throws RuleError when the action isn't allowed. */
export function run(jobId: string, action: Action, role: Role) {
  const s = load();
  const ctx = { now: new Date(), licenseNumber: LICENSE_NUMBER };
  save({ ...s, jobs: s.jobs.map((j) => (j.id === jobId ? apply(j, action, role, ctx) : j)) });
}

export function request(input: Pick<Job, "title" | "room" | "description" | "care">): string {
  const s = load();
  const id = String(Math.max(1000, ...s.jobs.map((j) => Number(j.id))) + 1);
  const at = new Date().toISOString();
  const job: Job = {
    ...input,
    id,
    status: "requested",
    createdAt: at,
    changes: [],
    log: [{ at, by: "owner", text: "Requested" }],
  };
  save({ ...s, jobs: [job, ...s.jobs] });
  return id;
}

export const updateHome = (home: Home) => save({ ...load(), home });
export const reset = () => save(seed(new Date()));
