import {
  NextResponse
} from "next/server";

import {
  protectMutationRequest,
  readProtectedJson,
  unexpectedApiError
} from "@/lib/api/production-protection";

import {
  validateGroupActionShape
} from "@/lib/api/request-validation";

import {
  requireProfileUser
} from "@/lib/profile-server";
import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";
import {
  getSupabaseServerClient
} from "@/lib/supabase/server";
import {
  consumeSharedRateLimit,
  getRequestAddress,
  rateLimitHeaders
} from "@/lib/server-rate-limit";

import {
  applyGroupAction,
  buildJoinProfile,
  buildVibeContribution,
  isRecord,
  ownAvatarPath,
  parseCollaboration,
  validStopKeys,
  type Budget,
  type GroupCollaboration,
  type GroupOutingRow,
  safeStringArray,
  type GroupVibeContribution,
  type Transport,
  type VoteChoice
} from "@/lib/outings/group-collaboration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SHARE_CODE_PATTERN = /^[a-f0-9]{12}$/;
type RouteContext = {
  params: Promise<{
    shareCode: string;
  }>;
};

type PopularValue = {
  label: string;
  count: number;
};

type BlendSummary = {
  contributorCount: number;
  memberCount: number;
  ready: boolean;
  interests: PopularValue[];
  cuisines: PopularValue[];
  neighbourhoods: PopularValue[];
  outingStyles: PopularValue[];
  budget: Budget | null;
  transportation: string | null;
  alcoholFree: boolean;
  likesFreeEvents: boolean;
  likesNightlife: boolean;
  likesOutdoors: boolean;
  likesDateIdeas: boolean;
  protectedNeedsCount: number;
  lastRemixedAt: string | null;
};

function popularValues(values: string[][], limit: number): PopularValue[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const list of values) {
    for (const rawValue of new Set(list)) {
      const label = rawValue.trim();
      if (!label) continue;
      const key = label.toLocaleLowerCase("en-CA");
      const current = counts.get(key);
      counts.set(key, {
        label: current?.label ?? label,
        count: (current?.count ?? 0) + 1
      });
    }
  }

  return Array.from(counts.values())
    .sort((first, second) => second.count - first.count || first.label.localeCompare(second.label))
    .slice(0, limit);
}

function blendedBudget(vibes: GroupVibeContribution[]): Budget | null {
  if (vibes.length === 0) return null;
  const rank: Record<Budget, number> = {
    free: 0,
    "under-40": 1,
    "under-80": 2,
    flexible: 3
  };
  return vibes
    .map((vibe) => vibe.defaultBudget)
    .sort((first, second) => rank[first] - rank[second])[0] ?? null;
}

function transportLabel(transport: Transport): string {
  if (transport === "walk") return "Walking";
  if (transport === "transit") return "Transit";
  if (transport === "bike") return "Bike";
  if (transport === "drive") return "Driving";
  if (transport === "rideshare") return "Rideshare";
  return "Any";
}

function blendedTransport(vibes: GroupVibeContribution[]): Transport | null {
  if (vibes.length === 0) return null;

  const counts = new Map<Transport, number>();
  for (const vibe of vibes) {
    if (vibe.defaultTransport === "any") continue;
    counts.set(vibe.defaultTransport, (counts.get(vibe.defaultTransport) ?? 0) + 1);
  }

  if (counts.size === 0) return "any";

  const ordered = Array.from(counts.entries()).sort((first, second) => second[1] - first[1]);
  const [winner, winnerCount] = ordered[0];
  const secondCount = ordered[1]?.[1] ?? 0;

  if (winnerCount === secondCount) return "any";
  return winner;
}

function trueForMajority(vibes: GroupVibeContribution[], key: keyof Pick<
  GroupVibeContribution,
  "likesFreeEvents" | "likesNightlife" | "likesOutdoors" | "likesDateIdeas"
>): boolean {
  if (vibes.length === 0) return false;
  return vibes.filter((vibe) => vibe[key]).length >= Math.ceil(vibes.length / 2);
}

function buildBlendSummary(collaboration: GroupCollaboration): BlendSummary {
  const vibes = collaboration.vibes;
  const ready = vibes.length >= 2;

  if (!ready) {
    return {
      contributorCount: vibes.length,
      memberCount: collaboration.members.length,
      ready: false,
      interests: [],
      cuisines: [],
      neighbourhoods: [],
      outingStyles: [],
      budget: null,
      transportation: null,
      alcoholFree: false,
      likesFreeEvents: false,
      likesNightlife: false,
      likesOutdoors: false,
      likesDateIdeas: false,
      protectedNeedsCount: 0,
      lastRemixedAt: collaboration.lastBlendRemixAt
    };
  }

  const transport = blendedTransport(vibes);
  const protectedNeeds = new Set(
    vibes.flatMap((vibe) => [
      ...vibe.dietaryNeeds.map((item) => `diet:${item.toLocaleLowerCase("en-CA")}`),
      ...vibe.accessibilityNeeds.map((item) => `access:${item.toLocaleLowerCase("en-CA")}`)
    ])
  );

  return {
    contributorCount: vibes.length,
    memberCount: collaboration.members.length,
    ready: true,
    interests: popularValues(vibes.map((vibe) => vibe.interests), 5),
    cuisines: popularValues(vibes.map((vibe) => vibe.cuisines), 4),
    neighbourhoods: popularValues(vibes.map((vibe) => vibe.preferredNeighbourhoods), 4),
    outingStyles: popularValues(vibes.map((vibe) => vibe.outingStyles), 4),
    budget: blendedBudget(vibes),
    transportation: transport ? transportLabel(transport) : null,
    alcoholFree: vibes.some((vibe) => vibe.alcoholFree),
    likesFreeEvents: trueForMajority(vibes, "likesFreeEvents"),
    likesNightlife: trueForMajority(vibes, "likesNightlife"),
    likesOutdoors: trueForMajority(vibes, "likesOutdoors"),
    likesDateIdeas: trueForMajority(vibes, "likesDateIdeas"),
    protectedNeedsCount: protectedNeeds.size,
    lastRemixedAt: collaboration.lastBlendRemixAt
  };
}

async function loadOuting(shareCode: string): Promise<GroupOutingRow | null> {
  const admin = getSupabaseAdminClient();
  const result = await admin
    .from("outings")
    .select("id, owner_id, share_code, planning_mode, visibility, status, title, budget_cad, builder_answers, generated_plan, updated_at")
    .eq("share_code", shareCode)
    .maybeSingle();

  if (result.error) throw result.error;
  const row = result.data as GroupOutingRow | null;

  if (
    !row ||
    row.planning_mode !== "group" ||
    row.visibility !== "shared" ||
    row.status !== "ready" ||
    !isRecord(row.generated_plan)
  ) {
    return null;
  }

  return row;
}

async function optionalViewerId() {
  try {
    const supabase = await getSupabaseServerClient();
    const result = await supabase.auth.getUser();
    return result.data.user?.id ?? null;
  } catch {
    return null;
  }
}

async function publicState(row: GroupOutingRow, viewerId: string | null) {
  const admin = getSupabaseAdminClient();
  const collaboration = parseCollaboration(row.generated_plan.collaboration);

  const members = await Promise.all(
    collaboration.members.map(async (member) => {
      let avatarUrl: string | null = null;
      const avatarPath = ownAvatarPath(member.avatarPath, member.userId);
      if (avatarPath) {
        const signed = await admin.storage.from("avatars").createSignedUrl(avatarPath, 60 * 20);
        avatarUrl = signed.data?.signedUrl ?? null;
      }
      return {
        displayName: member.displayName,
        avatarUrl,
        role: member.role,
        rsvp: member.rsvp,
        isViewer: viewerId === member.userId
      };
    })
  );

  const voteSummary: Record<string, { love: number; okay: number; swap: number }> = {};
  const myVotes: Record<string, VoteChoice> = {};

  for (const vote of collaboration.votes) {
    voteSummary[vote.stopKey] ??= { love: 0, okay: 0, swap: 0 };
    voteSummary[vote.stopKey][vote.choice] += 1;
    if (viewerId && vote.userId === viewerId) {
      myVotes[vote.stopKey] = vote.choice;
    }
  }

  const viewerMember = viewerId
    ? collaboration.members.find((member) => member.userId === viewerId) ?? null
    : null;

  return {
    members,
    voteSummary,
    blend: buildBlendSummary(collaboration),
    viewer: {
      authenticated: Boolean(viewerId),
      joined: Boolean(viewerMember),
      role: viewerMember?.role ?? null,
      rsvp: viewerMember?.rsvp ?? null,
      myVotes,
      contributedVibe: Boolean(
        viewerId && collaboration.vibes.some((vibe) => vibe.userId === viewerId)
      )
    }
  };
}

function validGeneratedPlan(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  if (
    typeof value.planId !== "string" ||
    typeof value.generatedAt !== "string" ||
    typeof value.title !== "string" ||
    typeof value.date !== "string" ||
    typeof value.requestedStartTime !== "string" ||
    typeof value.requestedDuration !== "string" ||
    typeof value.transportation !== "string" ||
    typeof value.alcoholFree !== "boolean" ||
    !Array.isArray(value.stops) ||
    !Array.isArray(value.warnings) ||
    typeof value.candidateCount !== "number"
  ) return false;

  return value.stops.length <= 10 && value.stops.every((stop) => {
    if (!isRecord(stop) || !isRecord(stop.listing)) return false;
    return (
      typeof stop.order === "number" &&
      typeof stop.startTime === "string" &&
      typeof stop.endTime === "string" &&
      typeof stop.reason === "string" &&
      typeof stop.listing.id === "string" &&
      typeof stop.listing.name === "string" &&
      (stop.listing.type === "event" || stop.listing.type === "restaurant")
    );
  });
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readNumber(value: unknown, fallback: number, minimum: number, maximum: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, Math.round(value)))
    : fallback;
}

function requestedStopMix(plan: Record<string, unknown>) {
  if (isRecord(plan.requestedMix)) {
    return {
      food: readNumber(plan.requestedMix.food, 1, 0, 5),
      events: readNumber(plan.requestedMix.events, 1, 0, 5),
      drinks: readNumber(plan.requestedMix.drinks, 1, 0, 5)
    };
  }
  return { food: 1, events: 1, drinks: 1 };
}

function generatorTransport(transport: Transport | null, fallback: string): string {
  if (transport === "walk") return "Walking";
  if (transport === "transit") return "Transit";
  if (transport === "bike") return "Bike";
  if (transport === "drive") return "Driving";
  if (transport === "rideshare") return "Rideshare";
  return fallback;
}

function deriveGroupVibe(vibes: GroupVibeContribution[], plan: Record<string, unknown>) {
  const majority = Math.ceil(vibes.length / 2);
  if (vibes.filter((vibe) => vibe.likesDateIdeas).length >= majority) return "date-night";
  if (vibes.filter((vibe) => vibe.likesNightlife).length >= majority) return "nightlife";
  if (vibes.filter((vibe) => vibe.outingStyles.includes("Family plans")).length >= majority) return "family-plan";
  const existing = plan.groupVibe;
  return existing === "friends-night" || existing === "date-night" || existing === "celebration" || existing === "family-plan" || existing === "nightlife"
    ? existing
    : "friends-night";
}

function buildRemixRequest(row: GroupOutingRow, collaboration: GroupCollaboration) {
  const plan = row.generated_plan;
  const answers = isRecord(row.builder_answers) ? row.builder_answers : {};
  const vibes = collaboration.vibes;
  const budget = blendedBudget(vibes) ?? "under-80";
  const transport = blendedTransport(vibes);
  const interests = popularValues(vibes.map((vibe) => vibe.interests), 8).map((item) => item.label);
  const cuisines = popularValues(vibes.map((vibe) => vibe.cuisines), 5).map((item) => item.label);
  const neighbourhoods = popularValues(vibes.map((vibe) => vibe.preferredNeighbourhoods), 5).map((item) => item.label);
  const originalInterests = safeStringArray(answers.interests, 20);
  const originalNeighbourhoods = safeStringArray(answers.neighbourhoods, 15);
  const mix = requestedStopMix(plan);
  const alcoholFree = vibes.some((vibe) => vibe.alcoholFree) || plan.alcoholFree === true;

  if (alcoholFree) {
    mix.drinks = 0;
  }

  const allowedKinds = [
    ...(mix.food > 0 ? ["food"] : []),
    ...(mix.events > 0 ? ["event"] : []),
    ...(!alcoholFree && mix.drinks > 0 ? ["drinks"] : [])
  ];

  const buildMethod = plan.buildMethod === "mix" || plan.buildMethod === "anchor"
    ? plan.buildMethod
    : "surprise";

  return {
    planningMode: "group",
    buildMethod,
    outingTypeId: readString(answers.outingTypeId, "group-night"),
    outingTypeTitle: readString(answers.outingTypeTitle, "Group outing"),
    date: readString(plan.date, readString(answers.date, "")),
    startTime: readString(plan.requestedStartTime, readString(answers.startTime, "18:00")),
    duration: readString(plan.requestedDuration, readString(answers.duration, "3 hours")),
    interests: Array.from(new Set([...interests, ...cuisines, ...originalInterests])).slice(0, 20),
    neighbourhoods: (neighbourhoods.length > 0 ? neighbourhoods : originalNeighbourhoods).slice(0, 10),
    budget,
    transportation: generatorTransport(transport, readString(plan.transportation, "Transit")),
    alcoholFree,
    partySize: Math.max(
      2,
      collaboration.members.filter((member) => member.rsvp !== "not-going").length,
      readNumber(plan.partySize, 2, 2, 12)
    ),
    maxTravelMinutes: readNumber(plan.maxTravelMinutes, 20, 5, 90),
    mustIncludeTerms: safeStringArray(plan.mustIncludeTerms, 8),
    avoidTerms: safeStringArray(plan.avoidTerms, 8),
    discoveryPreference:
      plan.discoveryPreference === "new-only" || plan.discoveryPreference === "mix"
        ? plan.discoveryPreference
        : "best",
    visitedListingKeys: [],
    visitedEventOccurrenceKeys: [],
    stopMix: mix,
    totalStops: readNumber(plan.requestedStopCount, Math.max(1, Math.min(5, Array.isArray(plan.stops) ? plan.stops.length : 3)), 1, 5),
    allowedKinds: allowedKinds.length > 0 ? allowedKinds : alcoholFree ? ["food", "event"] : ["food", "event", "drinks"],
    anchorListingKey: buildMethod === "anchor" && typeof plan.anchorListingKey === "string" ? plan.anchorListingKey : null,
    anchorListingName: buildMethod === "anchor" && typeof plan.anchorListingName === "string" ? plan.anchorListingName : null,
    soloVibe: null,
    soloPace: null,
    groupVibe: deriveGroupVibe(vibes, plan),
    groupPriority: budget === "free" || budget === "under-40" ? "budget-friendly" : "everyone-happy"
  };
}

async function remixPlan(request: Request, row: GroupOutingRow, collaboration: GroupCollaboration) {
  const generationRequest = buildRemixRequest(row, collaboration);
  const generatorUrl = new URL("/api/outings/generate", request.url);

  const response = await fetch(generatorUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Venture-Group-Blend": "1"
    },
    body: JSON.stringify(generationRequest),
    cache: "no-store"
  });

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error("REMIX_GENERATOR_INVALID");
  }

  if (!response.ok) {
    const error = isRecord(result) && typeof result.error === "string"
      ? result.error
      : "Venture could not build a fresh route from the group blend.";
    throw new Error(`REMIX_GENERATOR:${error}`);
  }

  if (!validGeneratedPlan(result)) {
    throw new Error("REMIX_GENERATOR_INVALID");
  }

  const protectedNeeds = new Set(
    collaboration.vibes.flatMap((vibe) => [
      ...vibe.dietaryNeeds.map((item) => `diet:${item.toLocaleLowerCase("en-CA")}`),
      ...vibe.accessibilityNeeds.map((item) => `access:${item.toLocaleLowerCase("en-CA")}`)
    ])
  );

  const warnings = safeStringArray(result.warnings, 20);
  if (protectedNeeds.size > 0) {
    warnings.push(
      `This group blend includes ${protectedNeeds.size} private practical ${protectedNeeds.size === 1 ? "need" : "needs"} that Venture cannot fully verify from current venue data. Confirm accessibility or dietary details before heading out.`
    );
  }

  const now = new Date().toISOString();
  const nextCollaboration: GroupCollaboration = {
    ...collaboration,
    version: 2,
    votes: [],
    lastBlendRemixAt: now
  };

  return {
    ...result,
    warnings: Array.from(new Set(warnings)),
    collaboration: nextCollaboration
  };
}

export async function GET(
  _request: Request,
  context: RouteContext
) {
  const { shareCode } = await context.params;
  if (!SHARE_CODE_PATTERN.test(shareCode)) {
    return NextResponse.json({ error: "That group plan link is not valid." }, { status: 400 });
  }

  try {
    const row = await loadOuting(shareCode);
    if (!row) {
      return NextResponse.json({ error: "This shared group plan is unavailable." }, { status: 404 });
    }
    const viewerId = await optionalViewerId();
    return NextResponse.json(await publicState(row, viewerId), {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    console.error("Unable to load Venture group collaboration:", error);
    return NextResponse.json({ error: "Venture could not load the group right now." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: RouteContext
) {
  const blocked = await protectMutationRequest(
    request,
    {
      scope: "group-action-ip",
      limit: 120,
      windowMs: 60 * 60 * 1000,
      maxBodyBytes: 32_000,
      rateLimitMessage: "Too many group updates were sent from this connection. Try again shortly."
    }
  );

  if (blocked) {
    return blocked;
  }

  const { shareCode } = await context.params;
  if (!SHARE_CODE_PATTERN.test(shareCode)) {
    return NextResponse.json({ error: "That group plan link is not valid." }, { status: 400 });
  }

  const bodyResult = await readProtectedJson(
    request,
    {
      maxBodyBytes: 32_000,
      invalidJsonMessage: "The group update was not valid JSON.",
      readErrorMessage: "The group update could not be read."
    }
  );

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const body = bodyResult.value;
  const actionShape = validateGroupActionShape(body);

  if (!actionShape.ok) {
    return NextResponse.json({ error: actionShape.error }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.action !== "string") {
    return NextResponse.json({ error: "The group update is incomplete." }, { status: 400 });
  }

  try {
    const { user, supabase } = await requireProfileUser();
    const rateLimit = await consumeSharedRateLimit({
      key: `group-plan:${shareCode}:${user.id}:${getRequestAddress(request)}`,
      limit: 60,
      windowMs: 60 * 60 * 1000
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many group-plan updates were sent. Try again shortly." },
        { status: 429, headers: rateLimitHeaders(rateLimit) }
      );
    }

    const row = await loadOuting(shareCode);
    if (!row) {
      return NextResponse.json({ error: "This shared group plan is unavailable." }, { status: 404 });
    }

    const admin = getSupabaseAdminClient();
    let collaboration = parseCollaboration(row.generated_plan.collaboration);
    const now = new Date().toISOString();
    let remixed = false;
    let nextPlan: Record<string, unknown> = row.generated_plan;

    // Only the joiner's own profile and the contributor's own preferences
    // are read, and only for the action that needs them.
    let joinProfile: { displayName: string; avatarPath: string | null } | undefined;
    if (body.action === "join") {
      const profileResult = await admin
        .from("profiles")
        .select("display_name, avatar_path")
        .eq("id", user.id)
        .maybeSingle();
      if (profileResult.error) throw profileResult.error;
      joinProfile = buildJoinProfile(profileResult.data, user.email, user.id);
    }

    let vibe: GroupVibeContribution | undefined;
    if (
      body.action === "contribute-vibe" &&
      collaboration.members.some((item) => item.userId === user.id)
    ) {
      const preferencesResult = await supabase
        .from("user_preferences")
        .select("interests, cuisines, dietary_needs, accessibility_needs, preferred_neighbourhoods, outing_styles, default_budget, default_transport, alcohol_free, likes_free_events, likes_nightlife, likes_outdoors, likes_date_ideas")
        .eq("user_id", user.id)
        .maybeSingle();
      if (preferencesResult.error) throw preferencesResult.error;
      vibe = buildVibeContribution(user.id, preferencesResult.data, now);
    }

    const decision = applyGroupAction({
      userId: user.id,
      ownerId: row.owner_id,
      collaboration,
      body,
      stopKeys: validStopKeys(row.generated_plan),
      now,
      joinProfile,
      vibe
    });

    if (!decision.ok) {
      return NextResponse.json({ error: decision.error }, { status: decision.status });
    }

    if (decision.kind === "remix") {
      const remixLimit = await consumeSharedRateLimit({
        key: `group-remix:${shareCode}:${user.id}:${getRequestAddress(request)}`,
        limit: 6,
        windowMs: 60 * 60 * 1000
      });

      if (!remixLimit.allowed) {
        return NextResponse.json(
          { error: "This group has remixed a few times already. Give it a moment before trying again." },
          { status: 429, headers: rateLimitHeaders(remixLimit) }
        );
      }

      nextPlan = await remixPlan(request, row, collaboration);
      remixed = true;
    } else {
      collaboration = decision.collaboration;
    }

    if (!remixed) {
      nextPlan = {
        ...row.generated_plan,
        collaboration: {
          ...collaboration,
          version: 2
        }
      };
    }

    const title = typeof nextPlan.title === "string" ? nextPlan.title.slice(0, 200) : row.title;
    const estimatedTotalCad = typeof nextPlan.estimatedTotalCad === "number" ? nextPlan.estimatedTotalCad : row.budget_cad;

    const updateResult = await admin
      .from("outings")
      .update({
        generated_plan: nextPlan,
        title,
        budget_cad: estimatedTotalCad
      })
      .eq("id", row.id)
      .eq("updated_at", row.updated_at)
      .select("id")
      .maybeSingle();

    if (updateResult.error) throw updateResult.error;
    if (!updateResult.data) {
      return NextResponse.json(
        { error: "Someone else updated the group at the same time. Refresh and try once more." },
        { status: 409, headers: rateLimitHeaders(rateLimit) }
      );
    }

    const refreshed = await loadOuting(shareCode);
    if (!refreshed) {
      return NextResponse.json({ error: "The group plan could not be reloaded." }, { status: 500 });
    }

    return NextResponse.json({
      ...(await publicState(refreshed, user.id)),
      remixed
    }, {
      headers: {
        ...rateLimitHeaders(rateLimit),
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Sign in with Venture before joining this group plan." }, { status: 401 });
    }
    if (error instanceof Error && error.message.startsWith("REMIX_GENERATOR:")) {
      return NextResponse.json({ error: error.message.slice("REMIX_GENERATOR:".length) }, { status: 409 });
    }
    if (error instanceof Error && error.message === "REMIX_GENERATOR_INVALID") {
      return NextResponse.json({ error: "Venture built a route, but it did not pass the shared-plan safety check." }, { status: 500 });
    }
    return unexpectedApiError(
      "group-collaboration",
      request,
      error,
      "Venture could not update the group right now.",
      { shareCode }
    );
  }
}
