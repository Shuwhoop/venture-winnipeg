import type {
  BudgetPreference
} from "@/lib/profile-preferences";
import type {
  GeneratedOutingPlan
} from "@/lib/saved-outings";
import {
  isCalendarDate
} from "../api/request-validation.ts";

export const OUTING_DRAFT_KEY =
  "venture:outing-draft:v1";

export const GENERATED_OUTING_KEY =
  "venture:generated-outing:v1";

export type PlanningMode =
  | "solo"
  | "group";

export type BuildMethod =
  | "surprise"
  | "mix"
  | "anchor";

export type DiscoveryPreference =
  | "best"
  | "new-only"
  | "mix";

export type StopKind =
  | "food"
  | "event"
  | "drinks";

export type StopMix = {
  food: number;
  events: number;
  drinks: number;
};

export type SoloVibe =
  | "slow-reset"
  | "curious-explorer"
  | "treat-myself"
  | "social-solo";

export type SoloPace =
  | "relaxed"
  | "balanced"
  | "packed";

export type GroupVibe =
  | "friends-night"
  | "date-night"
  | "celebration"
  | "family-plan"
  | "nightlife";

/**
 * "Near me": where the person is standing when they build the plan,
 * rounded to about 100 m. Used only to build the plan; never saved with a
 * saved or shared outing (see withoutStartPoint).
 */
export type StartPoint = {
  latitude: number;
  longitude: number;
};

// Generous box around Winnipeg and nearby towns. A point outside it is
// ignored, so a plan never starts "near" someone in another city.
const WINNIPEG_AREA = {
  minLatitude: 49.6,
  maxLatitude: 50.2,
  minLongitude: -97.6,
  maxLongitude: -96.6
};

export function parseStartPoint(
  value: unknown
): StartPoint | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const { latitude, longitude } =
    value as Record<string, unknown>;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < WINNIPEG_AREA.minLatitude ||
    latitude > WINNIPEG_AREA.maxLatitude ||
    longitude < WINNIPEG_AREA.minLongitude ||
    longitude > WINNIPEG_AREA.maxLongitude
  ) {
    return null;
  }

  return {
    latitude: Math.round(latitude * 1000) / 1000,
    longitude: Math.round(longitude * 1000) / 1000
  };
}

/** The draft without the person's location, for anything that is stored. */
export function withoutStartPoint(
  draft: OutingDraft
): OutingDraft {
  return { ...draft, startPoint: null };
}

export type GroupPriority =
  | "everyone-happy"
  | "budget-friendly"
  | "minimal-travel";

/**
 * The single contract shared by the builder, generation APIs, results page,
 * mutations, and sharing. Optional `createdAt` keeps legacy saved drafts
 * readable while new drafts continue to stamp it.
 */
export type OutingDraft = {
  planningMode: PlanningMode;
  buildMethod: BuildMethod;
  outingTypeId: string;
  outingTypeTitle: string;
  date: string;
  startTime: string;
  duration: string;
  interests: string[];
  neighbourhoods: string[];
  budget: BudgetPreference;
  transportation: string;
  alcoholFree: boolean;
  partySize: number;
  maxTravelMinutes: number;
  mustIncludeTerms: string[];
  avoidTerms: string[];
  discoveryPreference: DiscoveryPreference;
  visitedListingKeys: string[];
  visitedEventOccurrenceKeys: string[];
  stopMix: StopMix;
  totalStops: number;
  allowedKinds: StopKind[];
  anchorListingKey: string | null;
  anchorListingName: string | null;
  soloVibe: SoloVibe | null;
  soloPace: SoloPace | null;
  groupVibe: GroupVibe | null;
  groupPriority: GroupPriority | null;
  /** "Near me" start; null or missing means no location. */
  startPoint?: StartPoint | null;
  createdAt?: string;
};

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return Boolean(
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isStringArray(
  value: unknown
): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "string"
    )
  );
}

function isBudgetPreference(
  value: unknown
): value is BudgetPreference {
  return (
    value === "free" ||
    value === "under-40" ||
    value === "under-80" ||
    value === "flexible"
  );
}

function isPlanningMode(
  value: unknown
): value is PlanningMode {
  return (
    value === "solo" ||
    value === "group"
  );
}

function isBuildMethod(
  value: unknown
): value is BuildMethod {
  return (
    value === "surprise" ||
    value === "mix" ||
    value === "anchor"
  );
}

function isDiscoveryPreference(
  value: unknown
): value is DiscoveryPreference {
  return (
    value === "best" ||
    value === "new-only" ||
    value === "mix"
  );
}

function isStopKind(
  value: unknown
): value is StopKind {
  return (
    value === "food" ||
    value === "event" ||
    value === "drinks"
  );
}

function readCount(
  value: unknown,
  fallback = 0
): number {
  return typeof value === "number" &&
    Number.isFinite(value)
      ? Math.min(
          5,
          Math.max(
            0,
            Math.round(value)
          )
        )
      : fallback;
}

function cleanStringList(
  value: unknown,
  maxItems: number
): string[] | null {
  if (value === undefined) {
    return [];
  }

  if (!isStringArray(value)) {
    return null;
  }

  return value
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

export function parseOutingDraft(
  value: unknown
): OutingDraft | null {
  if (!isRecord(value)) {
    return null;
  }

  const planningMode =
    isPlanningMode(value.planningMode)
      ? value.planningMode
      : "solo";

  const buildMethod =
    isBuildMethod(value.buildMethod)
      ? value.buildMethod
      : "surprise";

  const partySize =
    planningMode === "solo"
      ? 1
      : typeof value.partySize === "number" &&
          Number.isFinite(value.partySize)
        ? Math.min(
            12,
            Math.max(
              2,
              Math.round(value.partySize)
            )
          )
        : 2;

  const maxTravelMinutes =
    typeof value.maxTravelMinutes === "number" &&
    Number.isFinite(value.maxTravelMinutes)
      ? Math.min(
          90,
          Math.max(
            5,
            Math.round(value.maxTravelMinutes)
          )
        )
      : 20;

  const mustIncludeTerms =
    cleanStringList(
      value.mustIncludeTerms,
      8
    );

  const avoidTerms =
    cleanStringList(
      value.avoidTerms,
      8
    );

  const visitedListingKeys =
    cleanStringList(
      value.visitedListingKeys,
      1000
    );

  const visitedEventOccurrenceKeys =
    cleanStringList(
      value.visitedEventOccurrenceKeys,
      1000
    );

  const mixValue =
    isRecord(value.stopMix)
      ? value.stopMix
      : {};

  const stopMix: StopMix = {
    food: readCount(
      mixValue.food,
      buildMethod === "mix" ? 1 : 0
    ),
    events: readCount(
      mixValue.events,
      buildMethod === "mix" ? 1 : 0
    ),
    drinks: readCount(
      mixValue.drinks,
      buildMethod === "mix" ? 1 : 0
    )
  };

  if (value.alcoholFree === true) {
    stopMix.drinks = 0;
  }

  const totalStops =
    typeof value.totalStops === "number" &&
    Number.isFinite(value.totalStops)
      ? Math.min(
          5,
          Math.max(
            1,
            Math.round(value.totalStops)
          )
        )
      : 3;

  const allowedKinds =
    Array.isArray(value.allowedKinds)
      ? value.allowedKinds
          .filter(isStopKind)
          .filter(
            (kind) =>
              !(
                value.alcoholFree === true &&
                kind === "drinks"
              )
          )
      : value.alcoholFree === true
        ? ["food", "event"] as StopKind[]
        : ["food", "event", "drinks"] as StopKind[];

  const anchorListingKey =
    typeof value.anchorListingKey === "string" &&
    value.anchorListingKey.trim()
      ? value.anchorListingKey.trim()
      : null;

  const anchorListingName =
    typeof value.anchorListingName === "string" &&
    value.anchorListingName.trim()
      ? value.anchorListingName.trim()
      : null;

  const soloVibe =
    value.soloVibe === "slow-reset" ||
    value.soloVibe === "curious-explorer" ||
    value.soloVibe === "treat-myself" ||
    value.soloVibe === "social-solo"
      ? value.soloVibe
      : null;

  const soloPace =
    value.soloPace === "relaxed" ||
    value.soloPace === "balanced" ||
    value.soloPace === "packed"
      ? value.soloPace
      : null;

  const groupVibe =
    value.groupVibe === "friends-night" ||
    value.groupVibe === "date-night" ||
    value.groupVibe === "celebration" ||
    value.groupVibe === "family-plan" ||
    value.groupVibe === "nightlife"
      ? value.groupVibe
      : null;

  const groupPriority =
    value.groupPriority === "everyone-happy" ||
    value.groupPriority === "budget-friendly" ||
    value.groupPriority === "minimal-travel"
      ? value.groupPriority
      : null;

  if (
    typeof value.outingTypeId !== "string" ||
    typeof value.outingTypeTitle !== "string" ||
    typeof value.date !== "string" ||
    typeof value.startTime !== "string" ||
    typeof value.duration !== "string" ||
    !isStringArray(value.interests) ||
    !isStringArray(value.neighbourhoods) ||
    !isBudgetPreference(value.budget) ||
    typeof value.transportation !== "string" ||
    typeof value.alcoholFree !== "boolean" ||
    mustIncludeTerms === null ||
    avoidTerms === null ||
    visitedListingKeys === null ||
    visitedEventOccurrenceKeys === null ||
    (buildMethod === "anchor" && !anchorListingKey) ||
    (
      buildMethod === "mix" &&
      stopMix.food +
        stopMix.events +
        stopMix.drinks === 0
    ) ||
    (
      buildMethod === "surprise" &&
      allowedKinds.length === 0
    )
  ) {
    return null;
  }

  if (
    !isCalendarDate(value.date) ||
    !/^\d{2}:\d{2}$/.test(value.startTime)
  ) {
    return null;
  }

  return {
    planningMode,
    buildMethod,
    outingTypeId: value.outingTypeId,
    outingTypeTitle: value.outingTypeTitle,
    date: value.date,
    startTime: value.startTime,
    duration: value.duration,
    interests: value.interests,
    neighbourhoods: value.neighbourhoods,
    budget: value.budget,
    transportation: value.transportation,
    alcoholFree: value.alcoholFree,
    partySize,
    maxTravelMinutes,
    mustIncludeTerms,
    avoidTerms,
    discoveryPreference:
      isDiscoveryPreference(
        value.discoveryPreference
      )
        ? value.discoveryPreference
        : "best",
    visitedListingKeys,
    visitedEventOccurrenceKeys,
    stopMix,
    totalStops,
    allowedKinds:
      Array.from(
        new Set(allowedKinds)
      ),
    anchorListingKey,
    anchorListingName,
    soloVibe,
    soloPace,
    groupVibe,
    groupPriority,
    startPoint:
      parseStartPoint(value.startPoint),
    createdAt:
      typeof value.createdAt === "string"
        ? value.createdAt
        : undefined
  };
}

// Builder answers for a saved outing, so Replace / Add stop still work when
// it is reopened. Newer saves carry the original answers; older ones are
// rebuilt from what the plan itself remembers.
export function draftForSavedPlan(
  plan: GeneratedOutingPlan
): OutingDraft | null {
  const stored = parseOutingDraft(plan.sourceDraft);

  if (stored) {
    return stored;
  }

  const mix = plan.requestedMix ?? {
    food: 0,
    events: 0,
    drinks: 0
  };
  const hasMix =
    mix.food + mix.events + mix.drinks > 0;

  const buildMethod =
    plan.buildMethod === "anchor" &&
    plan.anchorListingKey
      ? "anchor"
      : plan.buildMethod === "mix" && hasMix
        ? "mix"
        : "surprise";

  const outingTypeTitle =
    plan.title.split(/ (?:in|around) /)[0]?.trim() ||
    "Your outing";

  return parseOutingDraft({
    planningMode: plan.planningMode ?? "solo",
    buildMethod,
    outingTypeId: "saved-outing",
    outingTypeTitle,
    date: plan.date,
    startTime: plan.requestedStartTime,
    duration: plan.requestedDuration,
    interests: [],
    neighbourhoods: [],
    budget: "flexible",
    transportation: plan.transportation,
    alcoholFree: plan.alcoholFree,
    partySize: plan.partySize,
    maxTravelMinutes: plan.maxTravelMinutes,
    mustIncludeTerms: plan.mustIncludeTerms ?? [],
    avoidTerms: plan.avoidTerms ?? [],
    discoveryPreference: plan.discoveryPreference,
    visitedListingKeys: [],
    visitedEventOccurrenceKeys: [],
    stopMix: mix,
    totalStops:
      plan.requestedStopCount ?? plan.stops.length,
    anchorListingKey: plan.anchorListingKey ?? null,
    anchorListingName: plan.anchorListingName ?? null,
    soloVibe: plan.soloVibe ?? null,
    soloPace: plan.soloPace ?? null,
    groupVibe: plan.groupVibe ?? null,
    groupPriority: plan.groupPriority ?? null
  });
}
