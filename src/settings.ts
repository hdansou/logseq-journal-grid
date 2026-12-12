import type { SettingSchemaDesc } from "@logseq/libs/dist/LSPlugin";
import type { Tags } from "./discovery";
import type { View } from "./views/shell";

export const SETTINGS: SettingSchemaDesc[] = [
  {
    key: "view",
    type: "enum",
    enumChoices: ["grid", "calendar"],
    enumPicker: "radio",
    default: "grid",
    title: "View",
    description: "The view Journal Grid opens with; switching views in the panel updates this.",
  },
  {
    key: "habitTag",
    type: "string",
    default: "habit",
    title: "Habit tag",
    description: "Checkbox properties tagged with this become habit columns.",
  },
  {
    key: "badHabitTag",
    type: "string",
    default: "bad-habit",
    title: "Bad-habit tag",
    description: "Habits also tagged with this show orange when done, and their total counts days.",
  },
  {
    key: "sleepTag",
    type: "string",
    default: "sleep-hours",
    title: "Sleep tag",
    description: "The number property tagged with this holds hours slept.",
  },
  {
    key: "titleProperty",
    type: "string",
    default: "title",
    title: "Day title property",
    description: "A text property with this name overrides a day's title (otherwise the first block is used).",
  },
];

const str = (v: unknown, fallback: string): string => (typeof v === "string" && v.trim() ? v.trim() : fallback);

export function tagsFrom(s: Record<string, unknown> | undefined): Tags {
  return {
    habit: str(s?.habitTag, "habit"),
    badHabit: str(s?.badHabitTag, "bad-habit"),
    sleep: str(s?.sleepTag, "sleep-hours"),
    titleProp: str(s?.titleProperty, "title"),
  };
}

export const viewFrom = (s: Record<string, unknown> | undefined): View => (s?.view === "calendar" ? "calendar" : "grid");
