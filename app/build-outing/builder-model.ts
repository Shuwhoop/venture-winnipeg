import type {
  BudgetPreference
} from "@/lib/profile-preferences";

import type {
  BuildMethod,
  GroupVibe,
  OutingDraft,
  PlanningMode,
  SoloVibe,
  StopKind,
  StopMix
} from "@/lib/outings/outing-draft";

export type {
  BuildMethod,
  OutingDraft,
  PlanningMode,
  StopKind,
  StopMix
};

export const TOTAL_STEPS = 4;
export const BUILDER_SESSION_KEY = "venture:builder-session:v2";
export const MAX_STOPS = 5;

/* ---------- Step 1: who it's for ---------- */

export type OccasionId =
  | "just-me"
  | "date"
  | "friends"
  | "family"
  | "celebration"
  | "night-out";

export type Occasion = {
  id: OccasionId;
  title: string;
  subtitle: string;
  planningMode: PlanningMode;
  soloVibe: SoloVibe | null;
  groupVibe: GroupVibe | null;
  outingTypeId: string;
  outingTypeTitle: string;
  /** Fixed party size, or null when the person chooses it. */
  fixedPartySize: number | null;
  defaultLineup: StopKind[];
};

export const OCCASIONS: readonly Occasion[] = [
  {
    id: "just-me",
    title: "Just me",
    subtitle: "A solo reset",
    planningMode: "solo",
    soloVibe: "curious-explorer",
    groupVibe: null,
    outingTypeId: "solo-outing",
    outingTypeTitle: "Solo Outing",
    fixedPartySize: 1,
    defaultLineup: ["food", "event"]
  },
  {
    id: "date",
    title: "Date night",
    subtitle: "For two",
    planningMode: "group",
    soloVibe: null,
    groupVibe: "date-night",
    outingTypeId: "date-night",
    outingTypeTitle: "Date Night",
    fixedPartySize: 2,
    defaultLineup: ["food", "event", "drinks"]
  },
  {
    id: "friends",
    title: "Friends",
    subtitle: "Easy group energy",
    planningMode: "group",
    soloVibe: null,
    groupVibe: "friends-night",
    outingTypeId: "friends-night",
    outingTypeTitle: "Friends Night",
    fixedPartySize: null,
    defaultLineup: ["food", "event", "drinks"]
  },
  {
    id: "family",
    title: "Family",
    subtitle: "Kid-friendly timing",
    planningMode: "group",
    soloVibe: null,
    groupVibe: "family-plan",
    outingTypeId: "family-plan",
    outingTypeTitle: "Family Outing",
    fixedPartySize: null,
    defaultLineup: ["food", "event"]
  },
  {
    id: "celebration",
    title: "Celebration",
    subtitle: "Birthday, big news",
    planningMode: "group",
    soloVibe: null,
    groupVibe: "celebration",
    outingTypeId: "friends-night",
    outingTypeTitle: "Celebration Night",
    fixedPartySize: null,
    defaultLineup: ["food", "event", "drinks"]
  },
  {
    id: "night-out",
    title: "Night out",
    subtitle: "Music, drinks, late",
    planningMode: "group",
    soloVibe: null,
    groupVibe: "nightlife",
    outingTypeId: "nightlife",
    outingTypeTitle: "Night Out",
    fixedPartySize: null,
    defaultLineup: ["food", "event", "drinks"]
  }
];

export function getOccasion(
  id: string | null | undefined
): Occasion | null {
  return OCCASIONS.find((occasion) => occasion.id === id) ?? null;
}

export function partySizeFor(
  occasion: Occasion,
  current: number
): number {
  if (occasion.fixedPartySize !== null) {
    return occasion.fixedPartySize;
  }

  return Math.min(12, Math.max(2, current));
}

/* ---------- Step 2: when ---------- */

/** The time slider runs from 10 a.m. to 2 a.m., in minutes after midnight. */
export const WINDOW_TRACK_START = 10 * 60;
export const WINDOW_TRACK_END = 26 * 60;
export const WINDOW_STEP = 15;
/** The route generator plans 2 to 6 hours. */
export const WINDOW_MIN_LENGTH = 2 * 60;
export const WINDOW_MAX_LENGTH = 6 * 60;
const LATEST_START = 23 * 60 + 45;

export type TimeWindow = {
  start: number;
  end: number;
};

function snap(minutes: number): number {
  return Math.round(minutes / WINDOW_STEP) * WINDOW_STEP;
}

/**
 * Keeps a time window valid after one end moves: on the track, start before
 * midnight, and 2 to 6 hours long. The end that was not moved follows along.
 */
export function clampWindow(
  window: TimeWindow,
  moved: "start" | "end"
): TimeWindow {
  let start = snap(window.start);
  let end = snap(window.end);

  if (moved === "start") {
    start = Math.min(
      Math.max(start, WINDOW_TRACK_START),
      LATEST_START,
      WINDOW_TRACK_END - WINDOW_MIN_LENGTH
    );
    end = Math.min(
      Math.max(end, start + WINDOW_MIN_LENGTH),
      start + WINDOW_MAX_LENGTH,
      WINDOW_TRACK_END
    );
  } else {
    end = Math.min(
      Math.max(end, WINDOW_TRACK_START + WINDOW_MIN_LENGTH),
      WINDOW_TRACK_END
    );
    start = Math.min(
      Math.max(start, end - WINDOW_MAX_LENGTH, WINDOW_TRACK_START),
      end - WINDOW_MIN_LENGTH,
      LATEST_START
    );
  }

  return { start, end };
}

/** "6:00 pm"; minutes past midnight wrap to the next day. */
export function formatClock(minutes: number): string {
  const dayMinutes = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(dayMinutes / 60);
  const mins = dayMinutes % 60;
  const suffix = hours < 12 ? "am" : "pm";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;

  return `${hour12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

/** "6:00 – 9:30 pm", dropping the first am/pm when both match. */
export function formatWindow(start: number, end: number): string {
  const from = formatClock(start);
  const to = formatClock(end);

  return from.slice(-2) === to.slice(-2)
    ? `${from.slice(0, -3)} – ${to}`
    : `${from} – ${to}`;
}

/** "18:00", the value a time input and the outing draft use. */
export function toTimeValue(minutes: number): string {
  const dayMinutes = ((minutes % 1440) + 1440) % 1440;

  return `${String(Math.floor(dayMinutes / 60)).padStart(2, "0")}:${String(dayMinutes % 60).padStart(2, "0")}`;
}

/** Reads "18:30" as minutes after midnight, or null. */
export function fromTimeValue(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);

  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** "3 h", "3 h 30 min". */
export function formatLength(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** The draft's duration text, e.g. "3.5 hours". */
export function toDurationText(minutes: number): string {
  const hours = Math.round((minutes / 60) * 100) / 100;

  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export type DayOption = {
  key: string;
  top: string;
  day: number;
  label: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);

  if (!match) {
    return null;
  }

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));

  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "Sat, Dec 12" for a "2026-12-12" date key. */
export function formatDayLabel(key: string): string {
  const date = parseDateKey(key);

  return date
    ? `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`
    : key;
}

/** The next `count` days starting today, for the day strip. */
export function getDayOptions(
  todayKey: string,
  count = 14
): DayOption[] {
  const today = parseDateKey(todayKey);

  if (!today) {
    return [];
  }

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getTime() + index * 86_400_000);
    const key = toDateKey(date);

    return {
      key,
      top: index === 0 ? "Today" : WEEKDAYS[date.getUTCDay()],
      day: date.getUTCDate(),
      label: index === 0 ? `Today, ${formatDayLabel(key)}` : formatDayLabel(key)
    };
  });
}

export function getTodayInputValue(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}

/** Minutes after midnight right now in Winnipeg. */
export function getWinnipegNowMinutes(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Winnipeg", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(new Date());

  return fromTimeValue(parts) ?? 0;
}

export function isFutureOuting(date: string, time: string): boolean {
  const today = getTodayInputValue();
  const now = toTimeValue(getWinnipegNowMinutes());

  return date > today || (date === today && time > now);
}

/* ---------- Step 3: the lineup ---------- */

export type LineupSlot = {
  id: string;
  kind: StopKind;
};

export type AnchorOption = {
  key: string;
  id: string;
  slug: string;
  type:
    | "event"
    | "restaurant";
  kind: StopKind;
  name: string;
  category: string;
  subtitle: string;
  neighbourhood: string;
  timeOrHours: string;
  price: string;
  startAt?: string;
};

export const stopKindDetails: Record<
  StopKind,
  {
    label: string;
    eyebrow: string;
    venturePicks: string;
    hint: string;
    addLabel: string;
  }
> = {
  food: {
    label: "Food",
    eyebrow: "SOMETHING TO EAT",
    venturePicks: "Venture picks",
    hint: "Restaurant, café or food hall",
    addLabel: "Food"
  },
  event: {
    label: "Event",
    eyebrow: "SOMETHING TO DO",
    venturePicks: "Venture picks",
    hint: "Show, game, market or activity",
    addLabel: "Event"
  },
  drinks: {
    label: "Drinks",
    eyebrow: "DRINKS AFTER",
    venturePicks: "Venture picks",
    hint: "Bar, brewery or cocktail bar",
    addLabel: "Drinks"
  }
};

export function makeLineup(kinds: readonly StopKind[]): LineupSlot[] {
  return kinds.map((kind, index) => ({ id: `${kind}-${index + 1}`, kind }));
}

/** The lineup as the draft fields the route generator already understands. */
export function lineupToDraft(
  slots: readonly LineupSlot[],
  pickedSlotId: string | null
): {
  buildMethod: BuildMethod;
  stopMix: StopMix;
  totalStops: number;
  allowedKinds: StopKind[];
} {
  const picked = slots.find((slot) => slot.id === pickedSlotId) ?? null;
  const count = (kind: StopKind) =>
    slots.filter((slot) => slot.kind === kind && slot !== picked).length;
  const allowedKinds = (["food", "event", "drinks"] as StopKind[]).filter(
    (kind) => slots.some((slot) => slot.kind === kind)
  );

  return {
    buildMethod: picked ? "anchor" : "mix",
    stopMix: {
      food: count("food"),
      events: count("event"),
      drinks: count("drinks")
    },
    totalStops: slots.length,
    allowedKinds
  };
}

export function formatAnchorTime(option: AnchorOption): string {
  if (!option.startAt) {
    return option.timeOrHours;
  }

  const date = new Date(option.startAt);

  if (Number.isNaN(date.getTime())) {
    return option.timeOrHours;
  }

  return new Intl.DateTimeFormat("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Winnipeg"
  }).format(date);
}

export const standardInterestOptions = [
  "Food",
  "Live music",
  "Comedy",
  "Arts",
  "Markets",
  "Sports",
  "Outdoor activities",
  "Gaming",
  "Nightlife"
];

/* ---------- Step 4: budget and getting there ---------- */

export const budgetOptions: {
  value: BudgetPreference;
  label: string;
  helper: string;
}[] = [
  { value: "free", label: "Free", helper: "Parks, markets" },
  { value: "under-40", label: "Under $40", helper: "Most outings" },
  { value: "under-80", label: "Under $80", helper: "Dinner + tickets" },
  { value: "flexible", label: "Any price", helper: "Best fit wins" }
];

export const transportationOptions = [
  { value: "Walking", label: "Walk", travelMinutes: 10 },
  { value: "Transit", label: "Transit", travelMinutes: 25 },
  { value: "Driving", label: "Drive", travelMinutes: 35 },
  { value: "Rideshare", label: "Ride", travelMinutes: 35 }
] as const;

export const maxTravelOptions = [10, 25, 35, 60];

export function travelMinutesFor(transportation: string): number {
  return (
    transportationOptions.find((option) => option.value === transportation)
      ?.travelMinutes ?? 25
  );
}

export function getBudgetLabel(budget: BudgetPreference): string {
  return budgetOptions.find((option) => option.value === budget)?.label ?? "Any price";
}

/* ---------- Shared helpers ---------- */

export function toggleValue(
  currentValues: string[],
  value: string
): string[] {
  return currentValues.includes(value)
    ? currentValues.filter((currentValue) => currentValue !== value)
    : [...currentValues, value];
}

export function parsePreferenceTerms(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((term) => term.trim())
        .filter(Boolean)
    )
  ).slice(0, 8);
}

export function getMixTotal(mix: StopMix): number {
  return mix.food + mix.events + mix.drinks;
}

export function formatMix(mix: StopMix): string {
  const parts = [
    mix.food > 0 ? `${mix.food} food` : "",
    mix.events > 0 ? `${mix.events} ${mix.events === 1 ? "event" : "events"}` : "",
    mix.drinks > 0 ? `${mix.drinks} drinks` : ""
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" • ") : "No extra stops";
}

export function textRequestsSomewhereNew(...values: string[]) {
  const text = values.join(" ").toLowerCase().replaceAll("’", "'");

  return [
    "new to me",
    "somewhere new",
    "somewhere i haven't gone",
    "somewhere i havent gone",
    "place i haven't been",
    "place i havent been",
    "never been",
    "not been before"
  ].some((phrase) => text.includes(phrase));
}
