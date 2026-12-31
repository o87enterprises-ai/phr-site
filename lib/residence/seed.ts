import type { Job } from "./job";

export interface Room {
  id: string;
  name: string;
  finishes: { what: string; spec: string }[];
}

export interface Home {
  name: string;
  entry: string;
  rules: string[];
  rooms: Room[];
}

export interface State {
  home: Home;
  jobs: Job[];
}

/** Fictional home and work orders, dated relative to `now`. */
export function seed(now: Date): State {
  const at = (hours: number) => new Date(now.getTime() + hours * 3600_000).toISOString();
  const tomorrowAt = (h: number, addDays = 1) => {
    const d = new Date(now);
    d.setDate(d.getDate() + addDays);
    d.setHours(h, 0, 0, 0);
    return d.toISOString();
  };
  const facts = { needsPermit: false, partOfLargerProject: false, usesHelpers: false };

  return {
    home: {
      name: "Sample residence",
      entry: "Side gate, keypad 0000. Ring once and wait in the service hall.",
      rules: ["Shoe covers past the entry", "No photos outside the work area", "Quiet before 9 am"],
      rooms: [
        {
          id: "library",
          name: "Library",
          finishes: [
            { what: "Walls", spec: "Matte, deep green. Touch-up jar in the service hall" },
            { what: "Millwork", spec: "Rift white oak, hardwax oil. No polyurethane" },
          ],
        },
        {
          id: "primary-bath",
          name: "Primary bath",
          finishes: [
            { what: "Counter", spec: "Honed marble. No acid or vinegar cleaners" },
            { what: "Fixtures", spec: "Unlacquered brass. Do not polish" },
          ],
        },
        {
          id: "entry",
          name: "Entry",
          finishes: [{ what: "Floor", spec: "Limestone, sealed yearly" }],
        },
      ],
    },
    jobs: [
      {
        id: "1042",
        title: "Pocket door drags and won’t latch",
        room: "Library",
        description: "The left door scrapes for the last foot and has to be lifted to latch.",
        care: "White oak casing is original. Nothing may be nailed into it.",
        status: "quoted",
        createdAt: at(-20),
        changes: [],
        quote: {
          ...facts,
          lines: [
            { label: "Rehang and align left door", kind: "labor", cents: 340_00 },
            { label: "Solid brass rollers, pair", kind: "material", cents: 118_00 },
            { label: "Floor and casing protection", kind: "labor", cents: 45_00 },
          ],
          checklist: [
            { id: "a", text: "Door glides full travel without touching the floor" },
            { id: "b", text: "Latch catches without lifting" },
            { id: "c", text: "Casing has no new marks" },
          ],
          windowStart: tomorrowAt(10),
          windowMinutes: 30,
        },
        log: [
          { at: at(-20), by: "owner", text: "Requested" },
          { at: at(-3), by: "technician", text: "Quoted a fixed $503" },
        ],
      },
      {
        id: "1041",
        title: "Sconce loose on the marble backsplash",
        room: "Primary bath",
        description: "The right sconce rocks when the switch is touched.",
        care: "Honed marble chips easily. Drill only in the existing holes.",
        status: "on_site",
        createdAt: at(-72),
        arrivedAt: at(-0.6),
        changes: [
          {
            id: "seed-change",
            reason: "The anchor behind the stone is cracked. Remounting on it would not hold.",
            lines: [
              { label: "Stone-rated anchor", kind: "material", cents: 22_00 },
              { label: "Extract old anchor and set new", kind: "labor", cents: 85_00 },
            ],
            status: "pending",
          },
        ],
        quote: {
          ...facts,
          lines: [{ label: "Remove, re-seat and level sconce", kind: "labor", cents: 185_00 }],
          checklist: [
            { id: "a", text: "Sconce is rigid and level with its pair" },
            { id: "b", text: "Marble has no new chips" },
          ],
          windowStart: at(-0.75),
          windowMinutes: 30,
        },
        log: [
          { at: at(-72), by: "owner", text: "Requested" },
          { at: at(-50), by: "technician", text: "Quoted a fixed $185" },
          { at: at(-48), by: "owner", text: "Approved $185" },
          { at: at(-0.6), by: "technician", text: "Arrived within the window" },
          { at: at(-0.2), by: "technician", text: "Asked to add $107: anchor behind the stone is cracked" },
        ],
      },
      {
        id: "1043",
        title: "Front door weatherstrip whistles",
        room: "Entry",
        description: "Loud whistle along the hinge side when it’s windy.",
        care: "Limestone threshold. Lay protection before kneeling on it.",
        status: "requested",
        createdAt: at(-2),
        changes: [],
        log: [{ at: at(-2), by: "owner", text: "Requested" }],
      },
    ],
  };
}
