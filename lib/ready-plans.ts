/* Ready-made plans on the home page. Each card is a preset for the outing
   builder: tapping it saves a draft and opens the results page, where the
   real route generator picks the stops. Pure helpers (type-only imports) so
   they run in the Node tests. */

import type { OutingDraft, StopKind } from "@/lib/outings/outing-draft";
import type { BudgetPreference } from "@/lib/profile-preferences";

export type ReadyPlanId = "date-night" | "friends-night" | "cozy-and-cheap";

export type ReadyPlan = {
  id: ReadyPlanId;
  /** Builder occasion whose illustration the card shows. */
  art: "date" | "friends" | "just-me";
  title: string;
  stopsLine: string;
  /** One honest line about what the generator does, for the featured card. */
  blurb: string;
  budget: BudgetPreference;
  budgetLabel: string;
  lineup: StopKind[];
  /** Planned length in minutes (the generator plans 2 to 6 hours). */
  lengthMinutes: number;
  draft: Pick<
    OutingDraft,
    | "planningMode"
    | "outingTypeId"
    | "outingTypeTitle"
    | "partySize"
    | "soloVibe"
    | "soloPace"
    | "groupVibe"
    | "groupPriority"
  >;
};

export const READY_PLANS: readonly ReadyPlan[] = [
  {
    id: "date-night",
    art: "date",
    title: "Date night",
    stopsLine: "Dinner, a show, then a nightcap",
    blurb: "A table, something on tonight and a bar close by, all a short ride apart.",
    budget: "under-80",
    budgetLabel: "Under $80 each",
    lineup: ["food", "event", "drinks"],
    lengthMinutes: 240,
    draft: {
      planningMode: "group",
      outingTypeId: "date-night",
      outingTypeTitle: "Date Night",
      partySize: 2,
      soloVibe: null,
      soloPace: null,
      groupVibe: "date-night",
      groupPriority: "everyone-happy"
    }
  },
  {
    id: "friends-night",
    art: "friends",
    title: "Friends night out",
    stopsLine: "Shared plates, something fun, one more round",
    blurb: "Somewhere to eat together, something to do, then a round, at a price everyone's fine with.",
    budget: "under-40",
    budgetLabel: "Under $40 each",
    lineup: ["food", "event", "drinks"],
    lengthMinutes: 240,
    draft: {
      planningMode: "group",
      outingTypeId: "friends-night",
      outingTypeTitle: "Friends Night",
      partySize: 4,
      soloVibe: null,
      soloPace: null,
      groupVibe: "friends-night",
      groupPriority: "budget-friendly"
    }
  },
  {
    id: "cozy-and-cheap",
    art: "just-me",
    title: "Cozy and cheap",
    stopsLine: "A warm bite, then something low-key",
    blurb: "A good meal and an easy, quiet thing to do after. No rush.",
    budget: "under-40",
    budgetLabel: "Under $40",
    lineup: ["food", "event"],
    lengthMinutes: 180,
    draft: {
      planningMode: "solo",
      outingTypeId: "solo-outing",
      outingTypeTitle: "Solo Outing",
      partySize: 1,
      soloVibe: "slow-reset",
      soloPace: "relaxed",
      groupVibe: null,
      groupPriority: null
    }
  }
];

const EVENING_START = 18 * 60;
/** After this, tonight's plans start too late to fill a few hours. */
const LATEST_TONIGHT_START = 21 * 60 + 30;
/** Time to get ready and get there. */
const LEAD_MINUTES = 45;

export type ReadyPlanStart = {
  /** "2026-12-09" */
  date: string;
  /** Minutes after midnight. */
  minutes: number;
  isTonight: boolean;
};

function nextDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);

  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/**
 * When a ready-made plan starts: 6 p.m. tonight, or a little after now if
 * the evening has begun, or 6 p.m. tomorrow when it is too late tonight.
 */
export function getReadyPlanStart(todayKey: string, nowMinutes: number): ReadyPlanStart {
  const soonest = Math.ceil((nowMinutes + LEAD_MINUTES) / 15) * 15;
  const start = Math.max(EVENING_START, soonest);

  if (start <= LATEST_TONIGHT_START) {
    return { date: todayKey, minutes: start, isTonight: true };
  }

  return { date: nextDateKey(todayKey), minutes: EVENING_START, isTonight: false };
}

/** "6 p.m.", "7:45 p.m." */
export function formatPlanClock(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;

  const time = mins === 0 ? `${hour12}` : `${hour12}:${String(mins).padStart(2, "0")}`;

  return `${time} ${hours < 12 ? "a.m." : "p.m."}`;
}

/** "Tonight · 6 p.m." */
export function describeReadyPlan(start: ReadyPlanStart): string {
  return [
    start.isTonight ? "Tonight" : "Tomorrow",
    formatPlanClock(start.minutes)
  ].join(" · ");
}

export type ReadyPlanContext = {
  start: ReadyPlanStart;
  interests: string[];
  neighbourhoods: string[];
  alcoholFree: boolean;
  visitedListingKeys: string[];
  visitedEventOccurrenceKeys: string[];
  createdAt: string;
};

function toTimeValue(minutes: number): string {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The builder draft for a ready-made plan, in the shape the results page reads. */
export function buildReadyPlanDraft(plan: ReadyPlan, context: ReadyPlanContext): OutingDraft {
  const count = (kind: StopKind) => plan.lineup.filter((item) => item === kind).length;
  const hours = plan.lengthMinutes / 60;

  return {
    ...plan.draft,
    buildMethod: "mix",
    date: context.start.date,
    startTime: toTimeValue(context.start.minutes),
    duration: `${hours} ${hours === 1 ? "hour" : "hours"}`,
    interests: context.interests,
    neighbourhoods: context.neighbourhoods,
    budget: plan.budget,
    transportation: "Transit",
    alcoholFree: context.alcoholFree,
    maxTravelMinutes: 25,
    mustIncludeTerms: [],
    avoidTerms: [],
    discoveryPreference: "best",
    visitedListingKeys: context.visitedListingKeys,
    visitedEventOccurrenceKeys: context.visitedEventOccurrenceKeys,
    stopMix: { food: count("food"), events: count("event"), drinks: count("drinks") },
    totalStops: plan.lineup.length,
    allowedKinds: (["food", "event", "drinks"] as StopKind[]).filter((kind) => plan.lineup.includes(kind)),
    anchorListingKey: null,
    anchorListingName: null,
    createdAt: context.createdAt
  };
}
