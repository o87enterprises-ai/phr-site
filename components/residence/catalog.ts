import {
  AppWindow, Bath, BedDouble, Blocks, BrickWall, CameraOff, CookingPot, Dog, DoorOpen, Droplets,
  Ellipsis, FileCheck, Footprints, Frame, Gem, Grid2x2, Hammer, Lamp, Lightbulb, Lock, PackagePlus,
  PhoneCall, Plug, Sofa, TreePine, Trees, TriangleAlert, Users, VolumeX, type LucideIcon,
} from "lucide-react";

/** Everything a person can pick by picture. Labels: four words at most. */
export interface Pick {
  label: string;
  icon: LucideIcon;
}

export const ROOMS: Record<string, Pick> = {
  kitchen: { label: "Kitchen", icon: CookingPot },
  bath: { label: "Bathroom", icon: Bath },
  bed: { label: "Bedroom", icon: BedDouble },
  living: { label: "Living room", icon: Sofa },
  outside: { label: "Outside", icon: Trees },
  other: { label: "Other", icon: Ellipsis },
};

/** `done` is what the technician photographs and the owner signs off. */
export const THINGS: Record<string, Pick & { done: string[] }> = {
  door: { label: "Door", icon: DoorOpen, done: ["Opens smoothly", "Shuts tight", "No new marks"] },
  light: { label: "Light", icon: Lightbulb, done: ["Turns on", "Held tight", "No new marks"] },
  water: { label: "Water", icon: Droplets, done: ["No leaks", "Water runs", "Left clean"] },
  wall: { label: "Wall", icon: BrickWall, done: ["Looks smooth", "Color matches", "Left clean"] },
  window: { label: "Window", icon: AppWindow, done: ["Opens smoothly", "Shuts tight", "No new marks"] },
  floor: { label: "Floor", icon: Grid2x2, done: ["Sits flat", "Color matches", "Left clean"] },
  outlet: { label: "Outlet", icon: Plug, done: ["Has power", "Held tight", "No new marks"] },
  lock: { label: "Lock", icon: Lock, done: ["Locks", "Key works", "No new marks"] },
  other: { label: "Other", icon: Hammer, done: ["Works", "Looks right", "Left clean"] },
};

export const RULES: Record<string, Pick> = {
  shoes: { label: "Shoes off", icon: Footprints },
  photos: { label: "Work photos only", icon: CameraOff },
  quiet: { label: "Stay quiet", icon: VolumeX },
  pets: { label: "Watch for pets", icon: Dog },
  call: { label: "Call first", icon: PhoneCall },
};

export const CARE: Record<string, Pick> = {
  stone: { label: "Stone", icon: Gem },
  wood: { label: "Wood", icon: TreePine },
  art: { label: "Art", icon: Frame },
  antiques: { label: "Antiques", icon: Lamp },
};

export const REASONS: Record<string, Pick> = {
  damage: { label: "More damage", icon: TriangleAlert },
  part: { label: "Needs new part", icon: PackagePlus },
  extra: { label: "Extra work", icon: Hammer },
};

export const FACTS = {
  needsPermit: { label: "Needs permit", icon: FileCheck },
  partOfLargerProject: { label: "Bigger project", icon: Blocks },
  usesHelpers: { label: "Paid helper", icon: Users },
} satisfies Record<string, Pick>;
