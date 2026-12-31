"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ArrowLeft, HardHat, House, RotateCcw, Volume2 } from "lucide-react";
import type { Role } from "@/lib/residence/job";
import { reset, useResidence } from "@/lib/residence/store";
import { Background } from "./Background";
import { Logo } from "./Logo";
import { OwnerFix, OwnerHouse, OwnerJob, OwnerJobs, OwnerStart } from "./Owner";
import { TechJob, TechStart } from "./Technician";

// Screens live in the hash (#owner/fix/bath) so Back and links work.
const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};
const useHash = () => useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => "");

/** Reads the screen aloud for anyone who would rather listen. */
function speak() {
  const screen = document.querySelector<HTMLElement>(".r-page");
  if (!screen || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(screen.innerText.replace(/\n+/g, ". ")));
}

export default function ResidenceApp() {
  const state = useResidence();
  const hash = useHash();
  const [first, view, a, b] = hash.split("/");
  const role: Role = first === "technician" ? "technician" : "owner";
  const job = state?.jobs.find((j) => j.id === view);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }, [hash]);

  let body = null;
  if (state && role === "technician")
    body = job ? <TechJob key={job.id + job.status} job={job} home={state.home} /> : <TechStart jobs={state.jobs} />;
  else if (state) {
    if (job) body = <OwnerJob key={job.id} job={job} />;
    else if (view === "fix") body = <OwnerFix room={a} thing={b} />;
    else if (view === "jobs") body = <OwnerJobs jobs={state.jobs} />;
    else if (view === "house") body = <OwnerHouse home={state.home} />;
    else body = <OwnerStart jobs={state.jobs} />;
  }

  // One step up, so it works even when the screen was opened from a link.
  const up = view === "fix" && a ? hash.slice(0, hash.lastIndexOf("/")) : role;
  const screen = job ? job.status : (view || "start");
  const current = (on: boolean) => (on ? "page" : undefined);
  return (
    <div className="r-shell" data-role={role} data-screen={screen}>
      <Background />
      <header className="r-bar">
        {view ? <a className="r-round" href={`#${up}`} aria-label="Back"><ArrowLeft aria-hidden /></a> : <span />}
        <a className="r-logo" href={`#${role}`} aria-label="Precision Handy Repairs, start">
          <Logo />
        </a>
        <button type="button" className="r-round" onClick={speak} aria-label="Read aloud"><Volume2 aria-hidden /></button>
      </header>
      <div className="r-page">{body}</div>
      <footer className="r-demo">
        <span>Demo only</span>
        <nav aria-label="View as">
          <a href="#owner" aria-current={current(role === "owner")}><House aria-hidden />Owner</a>
          <a href="#technician" aria-current={current(role === "technician")}><HardHat aria-hidden />Worker</a>
        </nav>
        <button type="button" onClick={() => { reset(); location.hash = role; }}><RotateCcw aria-hidden />Reset</button>
      </footer>
    </div>
  );
}
