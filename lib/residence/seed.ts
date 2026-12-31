import type { Job } from "./job";

export interface Home {
  code: string;
  rules: string[]; // catalog ids
  care: string[]; // catalog ids
}

export interface State {
  home: Home;
  jobs: Job[];
}

/** Fictional home and jobs, dated relative to `now`. */
export function seed(now: Date): State {
  const at = (hours: number) => new Date(now.getTime() + hours * 3600_000).toISOString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);
  const facts = { needsPermit: false, partOfLargerProject: false, usesHelpers: false };

  return {
    home: { code: "0000", rules: ["shoes", "photos"], care: ["stone", "wood"] },
    jobs: [
      {
        id: "1042",
        thing: "door",
        room: "living",
        status: "quoted",
        createdAt: at(-20),
        changes: [],
        quote: {
          ...facts,
          lines: [
            { label: "Work", kind: "labor", cents: 385_00 },
            { label: "Parts", kind: "material", cents: 118_00 },
          ],
          checklist: [
            { id: "0", text: "Opens smoothly" },
            { id: "1", text: "Shuts tight" },
            { id: "2", text: "No new marks" },
          ],
          windowStart: tomorrow.toISOString(),
          windowMinutes: 60,
        },
        log: [
          { at: at(-20), by: "owner", text: "Requested" },
          { at: at(-3), by: "technician", text: "Quoted a fixed $503" },
        ],
      },
      {
        id: "1041",
        thing: "light",
        room: "bath",
        status: "on_site",
        createdAt: at(-72),
        arrivedAt: at(-0.6),
        changes: [
          {
            id: "seed-change",
            reason: "damage",
            lines: [
              { label: "Work", kind: "labor", cents: 85_00 },
              { label: "Parts", kind: "material", cents: 22_00 },
            ],
            status: "pending",
          },
        ],
        quote: {
          ...facts,
          lines: [{ label: "Work", kind: "labor", cents: 185_00 }],
          checklist: [
            { id: "0", text: "Turns on" },
            { id: "1", text: "Held tight" },
            { id: "2", text: "No new marks" },
          ],
          windowStart: at(-0.75),
          windowMinutes: 60,
        },
        log: [
          { at: at(-72), by: "owner", text: "Requested" },
          { at: at(-50), by: "technician", text: "Quoted a fixed $185" },
          { at: at(-48), by: "owner", text: "Approved $185" },
          { at: at(-0.6), by: "technician", text: "Arrived within the window" },
          { at: at(-0.2), by: "technician", text: "Asked to add $107" },
        ],
      },
      {
        id: "1043",
        thing: "window",
        room: "bed",
        status: "requested",
        createdAt: at(-2),
        changes: [],
        log: [{ at: at(-2), by: "owner", text: "Requested" }],
      },
    ],
  };
}
