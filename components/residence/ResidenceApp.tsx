"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import type { Role } from "@/lib/residence/job";
import { reset, useResidence } from "@/lib/residence/store";
import { OwnerHome, OwnerJob, OwnerList, OwnerRequest } from "./Owner";
import { TechJob, TechList } from "./Technician";

// Views live in the hash (#owner/1042) so back, forward and links work.
const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};
const useHash = () => useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => "");

export default function ResidenceApp() {
  const state = useResidence();
  const hash = useHash();
  const [first, view] = hash.split("/");
  const role: Role = first === "technician" ? "technician" : "owner";
  const job = state?.jobs.find((j) => j.id === view);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [hash]);

  let body;
  if (!state) body = <p className="r-muted">Opening…</p>;
  else if (role === "technician")
    body = job ? <TechJob key={job.id} job={job} home={state.home} /> : <TechList jobs={state.jobs} />;
  else if (view === "new") body = <OwnerRequest home={state.home} />;
  else if (view === "home") body = <OwnerHome home={state.home} />;
  else body = job ? <OwnerJob key={job.id} job={job} /> : <OwnerList home={state.home} jobs={state.jobs} />;

  const current = (on: boolean) => (on ? "page" : undefined);
  return (
    <div className="r-shell" data-role={role}>
      <div className="r-preview">
        <span>Preview with sample data, saved only in this browser.</span>
        <nav aria-label="Preview as">
          <a href="#owner" aria-current={current(role === "owner")}>Owner</a>
          <a href="#technician" aria-current={current(role === "technician")}>Technician</a>
        </nav>
        <button onClick={() => { reset(); location.hash = role; }}>Reset</button>
      </div>
      <div className="r-bar">
        <Link href="/" className="r-brand">Precision <span>Residence</span></Link>
        {role === "owner" && (
          <nav aria-label="Residence">
            <a href="#owner" aria-current={current(view !== "home")}>Work orders</a>
            <a href="#owner/home" aria-current={current(view === "home")}>Home record</a>
          </nav>
        )}
      </div>
      <div className="r-page">{body}</div>
    </div>
  );
}
