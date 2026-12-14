// Group outing rules: who may do what to a shared group plan. Used by
// app/api/outings/[shareCode]/group/route.ts, which reads and writes the
// database with the admin key (database row rules don't apply there), so
// these checks are the only thing stopping one person changing another's
// part of a plan. No imports, so tests can load this file directly.

export const RSVP_VALUES = new Set(["going", "maybe", "not-going"]);
export const VOTE_VALUES = new Set(["love", "okay", "swap"]);
export const BUDGET_VALUES = new Set(["free", "under-40", "under-80", "flexible"]);
export const TRANSPORT_VALUES = new Set(["any", "walk", "transit", "bike", "drive", "rideshare"]);

export type Rsvp = "going" | "maybe" | "not-going";
export type VoteChoice = "love" | "okay" | "swap";
export type Budget = "free" | "under-40" | "under-80" | "flexible";
export type Transport = "any" | "walk" | "transit" | "bike" | "drive" | "rideshare";

export type GroupMember = {
  userId: string;
  displayName: string;
  avatarPath: string | null;
  role: "host" | "member";
  rsvp: Rsvp;
  joinedAt: string;
};

export type GroupVote = {
  userId: string;
  stopKey: string;
  choice: VoteChoice;
  updatedAt: string;
};

export type GroupVibeContribution = {
  userId: string;
  interests: string[];
  cuisines: string[];
  dietaryNeeds: string[];
  accessibilityNeeds: string[];
  preferredNeighbourhoods: string[];
  outingStyles: string[];
  defaultBudget: Budget;
  defaultTransport: Transport;
  alcoholFree: boolean;
  likesFreeEvents: boolean;
  likesNightlife: boolean;
  likesOutdoors: boolean;
  likesDateIdeas: boolean;
  updatedAt: string;
};

export type GroupCollaboration = {
  version: 2;
  members: GroupMember[];
  votes: GroupVote[];
  vibes: GroupVibeContribution[];
  lastBlendRemixAt: string | null;
};

export type GroupOutingRow = {
  id: string;
  owner_id: string | null;
  share_code: string;
  planning_mode: string;
  visibility: string;
  status: string;
  title: string;
  budget_cad: number | null;
  builder_answers: Record<string, unknown>;
  generated_plan: Record<string, unknown>;
  updated_at: string;
};


export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

// A saved group plan keeps its members, votes and shared vibes (dietary and
// accessibility needs included) under `collaboration`. The shared outing
// page sends the plan to every browser with the link, so it goes out without
// that part; the group panel gets a safe summary from the group route.
export function withoutCollaboration<T>(plan: T): T {
  if (!isRecord(plan) || !("collaboration" in plan)) {
    return plan;
  }

  const publicPlan: Record<string, unknown> = { ...plan };
  delete publicPlan.collaboration;
  return publicPlan as T;
}

export function safeStringArray(value: unknown, limit = 30): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(
    value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
  )).slice(0, limit);
}

export function parseCollaboration(value: unknown): GroupCollaboration {
  if (!isRecord(value)) {
    return {
      version: 2,
      members: [],
      votes: [],
      vibes: [],
      lastBlendRemixAt: null
    };
  }

  const rawMembers = Array.isArray(value.members) ? value.members : [];
  const rawVotes = Array.isArray(value.votes) ? value.votes : [];
  const rawVibes = Array.isArray(value.vibes) ? value.vibes : [];

  const members = rawMembers.flatMap((item): GroupMember[] => {
    if (!isRecord(item)) return [];
    const role = item.role === "host" ? "host" : "member";
    const rsvp = RSVP_VALUES.has(String(item.rsvp)) ? item.rsvp as Rsvp : "going";
    if (typeof item.userId !== "string" || typeof item.displayName !== "string") return [];
    return [{
      userId: item.userId,
      displayName: item.displayName.slice(0, 60),
      avatarPath: typeof item.avatarPath === "string" ? item.avatarPath : null,
      role,
      rsvp,
      joinedAt: typeof item.joinedAt === "string" ? item.joinedAt : new Date(0).toISOString()
    }];
  }).slice(0, 30);

  const memberIds = new Set(members.map((member) => member.userId));

  const votes = rawVotes.flatMap((item): GroupVote[] => {
    if (!isRecord(item)) return [];
    if (
      typeof item.userId !== "string" ||
      typeof item.stopKey !== "string" ||
      !VOTE_VALUES.has(String(item.choice)) ||
      !memberIds.has(item.userId)
    ) return [];
    return [{
      userId: item.userId,
      stopKey: item.stopKey.slice(0, 180),
      choice: item.choice as VoteChoice,
      updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : new Date(0).toISOString()
    }];
  }).slice(0, 500);

  const vibes = rawVibes.flatMap((item): GroupVibeContribution[] => {
    if (!isRecord(item) || typeof item.userId !== "string" || !memberIds.has(item.userId)) {
      return [];
    }

    const budget = BUDGET_VALUES.has(String(item.defaultBudget))
      ? item.defaultBudget as Budget
      : "under-80";
    const transport = TRANSPORT_VALUES.has(String(item.defaultTransport))
      ? item.defaultTransport as Transport
      : "any";

    return [{
      userId: item.userId,
      interests: safeStringArray(item.interests),
      cuisines: safeStringArray(item.cuisines),
      dietaryNeeds: safeStringArray(item.dietaryNeeds),
      accessibilityNeeds: safeStringArray(item.accessibilityNeeds),
      preferredNeighbourhoods: safeStringArray(item.preferredNeighbourhoods, 20),
      outingStyles: safeStringArray(item.outingStyles),
      defaultBudget: budget,
      defaultTransport: transport,
      alcoholFree: item.alcoholFree === true,
      likesFreeEvents: item.likesFreeEvents === true,
      likesNightlife: item.likesNightlife === true,
      likesOutdoors: item.likesOutdoors === true,
      likesDateIdeas: item.likesDateIdeas === true,
      updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : new Date(0).toISOString()
    }];
  }).slice(0, 30);

  return {
    version: 2,
    members,
    votes,
    vibes,
    lastBlendRemixAt: typeof value.lastBlendRemixAt === "string"
      ? value.lastBlendRemixAt
      : null
  };
}

export function validStopKeys(plan: Record<string, unknown>) {
  const stops = Array.isArray(plan.stops) ? plan.stops : [];
  return new Set(
    stops.flatMap((stop) => {
      if (!isRecord(stop) || !isRecord(stop.listing)) return [];
      const type = stop.listing.type;
      const id = stop.listing.id;
      const order = stop.order;
      if (typeof type !== "string" || typeof id !== "string" || typeof order !== "number") return [];
      return [`${type}:${id}:${order}`];
    })
  );
}


export const MAX_GROUP_MEMBERS = 30;

export type GroupActionResult =
  | { ok: true; kind: "updated"; collaboration: GroupCollaboration }
  | { ok: true; kind: "remix" }
  | { ok: false; status: 400 | 403 | 409; error: string };

export type GroupActionInput = {
  // The signed-in person making the change.
  userId: string;
  // Who created the outing (row.owner_id).
  ownerId: string | null;
  collaboration: GroupCollaboration;
  body: Record<string, unknown>;
  stopKeys: Set<string>;
  now: string;
  // Needed for "join": the joiner's name and photo from their profile.
  joinProfile?: { displayName: string; avatarPath: string | null };
  // Needed for "contribute-vibe": built from the person's own preferences.
  vibe?: GroupVibeContribution;
};

function refuse(status: 400 | 403 | 409, error: string): GroupActionResult {
  return { ok: false, status, error };
}

// A photo path is only used if it is in the person's own folder. Users can
// edit their own profile row directly, so a stored path could point at
// someone else's photo; group and share pages sign it with the service key.
export function ownAvatarPath(
  path: unknown,
  userId: string
): string | null {
  if (
    typeof path !== "string" ||
    !userId ||
    path.length > 260 ||
    !path.startsWith(`${userId}/`) ||
    path.split("/").some((part) => part === ".." || part === ".")
  ) {
    return null;
  }

  return path;
}

// True when a saved profile name was never really chosen: signup fills
// `display_name` with the first part of the email (or "Guest") when the
// person gives no name.
export function isPlaceholderDisplayName(name: string, email: string | null | undefined): boolean {
  const normalized = name.trim().toLowerCase();
  const emailName = email?.split("@")[0]?.trim().toLowerCase();
  return !normalized || normalized === "guest" || Boolean(emailName && normalized === emailName);
}

// Name and photo shown to a group for a member, from their profile row.
// Never shows any part of their email: a name signup copied from the email
// counts as no name, and gets a neutral default. `email` is only compared.
export function buildJoinProfile(
  profile: unknown,
  email: string | null | undefined,
  userId: string,
  fallbackName = "Venture friend"
): { displayName: string; avatarPath: string | null } {
  const row = isRecord(profile) ? profile : {};
  const savedName = typeof row.display_name === "string" ? row.display_name.trim().slice(0, 60) : "";
  return {
    displayName: isPlaceholderDisplayName(savedName, email) ? fallbackName : savedName,
    avatarPath: ownAvatarPath(row.avatar_path, userId)
  };
}

// A person's vibe for blending, from their own saved preferences.
export function buildVibeContribution(userId: string, preferencesRow: unknown, now: string): GroupVibeContribution {
  const preferences: Record<string, unknown> = isRecord(preferencesRow) ? preferencesRow : {};
  return {
    userId,
    interests: safeStringArray(preferences.interests),
    cuisines: safeStringArray(preferences.cuisines),
    dietaryNeeds: safeStringArray(preferences.dietary_needs),
    accessibilityNeeds: safeStringArray(preferences.accessibility_needs),
    preferredNeighbourhoods: safeStringArray(preferences.preferred_neighbourhoods, 20),
    outingStyles: safeStringArray(preferences.outing_styles),
    defaultBudget: BUDGET_VALUES.has(String(preferences.default_budget))
      ? preferences.default_budget as Budget
      : "under-80",
    defaultTransport: TRANSPORT_VALUES.has(String(preferences.default_transport))
      ? preferences.default_transport as Transport
      : "any",
    alcoholFree: preferences.alcohol_free === true,
    likesFreeEvents: preferences.likes_free_events !== false,
    likesNightlife: preferences.likes_nightlife === true,
    likesOutdoors: preferences.likes_outdoors === true,
    likesDateIdeas: preferences.likes_date_ideas === true,
    updatedAt: now
  };
}

// Decides one group action. Every change touches only the signed-in
// person's own entries; only the outing's creator can remix; the host can't
// leave. Returns the new collaboration, "remix" (the route then rebuilds the
// plan), or a refusal with its status and message.
export function applyGroupAction(input: GroupActionInput): GroupActionResult {
  const { userId, ownerId, body, now } = input;
  const current = input.collaboration;
  const member = current.members.find((item) => item.userId === userId) ?? null;
  const next: GroupCollaboration = {
    ...current,
    members: [...current.members],
    votes: [...current.votes],
    vibes: [...current.vibes]
  };

  switch (body.action) {
    case "join": {
      if (!member && current.members.length >= MAX_GROUP_MEMBERS) {
        return refuse(409, `This group plan is full (${MAX_GROUP_MEMBERS} people).`);
      }
      const profile = input.joinProfile ?? { displayName: "Venture friend", avatarPath: null };
      const joined: GroupMember = {
        userId,
        displayName: profile.displayName,
        avatarPath: profile.avatarPath,
        role: ownerId !== null && ownerId === userId ? "host" : "member",
        rsvp: RSVP_VALUES.has(String(body.rsvp)) ? body.rsvp as Rsvp : "going",
        joinedAt: member?.joinedAt || now
      };
      next.members = [...current.members.filter((item) => item.userId !== userId), joined];
      return { ok: true, kind: "updated", collaboration: next };
    }

    case "rsvp":
      if (!member) return refuse(409, "Join the group plan before changing your RSVP.");
      if (!RSVP_VALUES.has(String(body.rsvp))) return refuse(400, "Choose Going, Maybe, or Can't make it.");
      next.members = current.members.map((item) =>
        item.userId === userId ? { ...item, rsvp: body.rsvp as Rsvp } : item
      );
      return { ok: true, kind: "updated", collaboration: next };

    case "vote":
      if (!member) return refuse(409, "Join the group plan before voting on stops.");
      if (typeof body.stopKey !== "string" || !input.stopKeys.has(body.stopKey)) {
        return refuse(400, "That stop is not part of this itinerary.");
      }
      if (!VOTE_VALUES.has(String(body.choice))) return refuse(400, "Choose Love it, Fine, or Swap it.");
      next.votes = [
        ...current.votes.filter((vote) => !(vote.userId === userId && vote.stopKey === body.stopKey)),
        { userId, stopKey: body.stopKey, choice: body.choice as VoteChoice, updatedAt: now }
      ].slice(-500);
      return { ok: true, kind: "updated", collaboration: next };

    case "contribute-vibe":
      if (!member) return refuse(409, "Join the group plan before blending your vibe.");
      if (!input.vibe || input.vibe.userId !== userId) return refuse(400, "Your vibe could not be read.");
      next.vibes = [...current.vibes.filter((vibe) => vibe.userId !== userId), input.vibe].slice(0, MAX_GROUP_MEMBERS);
      return { ok: true, kind: "updated", collaboration: next };

    case "remove-vibe":
      if (!member) return refuse(409, "Join the group plan before changing your vibe contribution.");
      next.vibes = current.vibes.filter((vibe) => vibe.userId !== userId);
      return { ok: true, kind: "updated", collaboration: next };

    case "remix":
      if (!member || member.role !== "host" || ownerId === null || ownerId !== userId) {
        return refuse(403, "Only the host can remix the shared itinerary.");
      }
      if (current.vibes.length < 2) {
        return refuse(409, "At least two people need to share their vibe before Venture can blend the group.");
      }
      return { ok: true, kind: "remix" };

    case "leave":
      if (member?.role === "host") return refuse(409, "The host stays attached to the group plan.");
      next.members = current.members.filter((item) => item.userId !== userId);
      next.votes = current.votes.filter((vote) => vote.userId !== userId);
      next.vibes = current.vibes.filter((vibe) => vibe.userId !== userId);
      return { ok: true, kind: "updated", collaboration: next };

    default:
      return refuse(400, "That group action is not supported.");
  }
}
