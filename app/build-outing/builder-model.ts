import type {
  BudgetPreference
} from "@/lib/profile-preferences";

export const OUTING_DRAFT_KEY =
  "venture:outing-draft:v1";

export const TOTAL_STEPS = 9;
export const BUILDER_SESSION_KEY = "venture:builder-session:v1";

export const STEP_VISUALS = [
  {
    icon: "👤",
    label: "Choose your crew",
    accent: "#dc2f3b",
    soft: "#ffd9dc"
  },
  {
    icon: "🧩",
    label: "Pick a build style",
    accent: "#dc2f3b",
    soft: "#eee3ff"
  },
  {
    icon: "🗓️",
    label: "Set the time",
    accent: "#dc7a00",
    soft: "#fff0c4"
  },
  {
    icon: "🗺️",
    label: "Shape the route",
    accent: "#0f7b67",
    soft: "#ddf7ef"
  },
  {
    icon: "🎭",
    label: "Choose the mood",
    accent: "#b62572",
    soft: "#ffe1f0"
  },
  {
    icon: "✨",
    label: "Add your interests",
    accent: "#1f65a8",
    soft: "#dff1ff"
  },
  {
    icon: "💸",
    label: "Set the budget",
    accent: "#9a5b00",
    soft: "#fff0bc"
  },
  {
    icon: "🚌",
    label: "Pick the area",
    accent: "#39791d",
    soft: "#e8f7dc"
  },
  {
    icon: "🚀",
    label: "Review and launch",
    accent: "#dc2f3b",
    soft: "#fff0b9"
  }
] as const;

export type PlanningMode =
  | "solo"
  | "group";

export type BuildMethod =
  | "surprise"
  | "mix"
  | "anchor";

export type StopKind =
  | "food"
  | "event"
  | "drinks";

export type DiscoveryPreference =
  | "best"
  | "new-only"
  | "mix";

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

export type GroupPriority =
  | "everyone-happy"
  | "budget-friendly"
  | "minimal-travel";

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
  groupPriority:
    | GroupPriority
    | null;
  createdAt: string;
};

export const buildMethods = [
  {
    id:
      "surprise" as const,
    icon: "✨",
    title: "Surprise me",
    description:
      "Choose the number of stops and let Venture create a balanced route."
  },
  {
    id:
      "mix" as const,
    icon: "🧩",
    title: "Choose my mix",
    description:
      "Pick exactly how many food, event, and drinks stops you want."
  },
  {
    id:
      "anchor" as const,
    icon: "📍",
    title: "Start with a place",
    description:
      "Choose an existing restaurant, event, or drinks spot and build around it."
  }
];

export const soloVibes = [
  {
    id:
      "slow-reset" as const,
    icon: "☕",
    title: "Slow reset",
    description:
      "Quiet, comfortable, and easy to enjoy alone.",
    outingTypeId:
      "solo-outing",
    outingTypeTitle:
      "Solo Reset"
  },
  {
    id:
      "curious-explorer" as const,
    icon: "🧭",
    title: "Curious explorer",
    description:
      "Try something new and see a different side of Winnipeg.",
    outingTypeId:
      "solo-outing",
    outingTypeTitle:
      "Curious Solo Adventure"
  },
  {
    id:
      "treat-myself" as const,
    icon: "🍰",
    title: "Treat myself",
    description:
      "Good food, a memorable activity, and a little indulgence.",
    outingTypeId:
      "date-night",
    outingTypeTitle:
      "Treat Myself Outing"
  },
  {
    id:
      "social-solo" as const,
    icon: "🎶",
    title: "Social solo",
    description:
      "Be around music, comedy, markets, or lively public spaces.",
    outingTypeId:
      "nightlife",
    outingTypeTitle:
      "Social Solo Adventure"
  }
];

export const soloPaces = [
  {
    id:
      "relaxed" as const,
    title: "Relaxed",
    description:
      "More time at fewer places"
  },
  {
    id:
      "balanced" as const,
    title: "Balanced",
    description:
      "A comfortable city rhythm"
  },
  {
    id:
      "packed" as const,
    title: "Packed",
    description:
      "Fit more into the window"
  }
];

export const groupVibes = [
  {
    id:
      "friends-night" as const,
    icon: "🎉",
    title: "Friends night",
    description:
      "Food, activities, laughs, and easy group energy.",
    outingTypeId:
      "friends-night",
    outingTypeTitle:
      "Friends Night"
  },
  {
    id:
      "date-night" as const,
    icon: "💘",
    title: "Date night",
    description:
      "A thoughtful route for two people.",
    outingTypeId:
      "date-night",
    outingTypeTitle:
      "Date Night"
  },
  {
    id:
      "celebration" as const,
    icon: "🥂",
    title: "Celebration",
    description:
      "Birthday, milestone, or a night worth making louder.",
    outingTypeId:
      "friends-night",
    outingTypeTitle:
      "Celebration Night"
  },
  {
    id:
      "family-plan" as const,
    icon: "👨‍👩‍👧‍👦",
    title: "Family plan",
    description:
      "Welcoming stops with practical timing.",
    outingTypeId:
      "family-plan",
    outingTypeTitle:
      "Family Outing"
  },
  {
    id:
      "nightlife" as const,
    icon: "🌃",
    title: "Nightlife",
    description:
      "Music, drinks, entertainment, and late-night energy.",
    outingTypeId:
      "nightlife",
    outingTypeTitle:
      "Nightlife Outing"
  }
];

export const groupPriorities = [
  {
    id:
      "everyone-happy" as const,
    title: "Easy consensus",
    description:
      "Use broadly appealing, well-rated choices"
  },
  {
    id:
      "budget-friendly" as const,
    title: "Budget friendly",
    description:
      "Protect the per-person total"
  },
  {
    id:
      "minimal-travel" as const,
    title: "Keep it close",
    description:
      "Prefer less travel between stops"
  }
];

export const standardInterestOptions = [
  "Food",
  "Live music",
  "Date nights",
  "Comedy",
  "Sports",
  "Markets",
  "Arts",
  "Gaming",
  "Nightlife",
  "Outdoor activities"
];

export const discoveryPreferenceOptions: {
  id: DiscoveryPreference;
  icon: string;
  title: string;
  description: string;
}[] = [
  {
    id: "best",
    icon: "★",
    title: "Best matches",
    description:
      "Use every strong option, including places you already know."
  },
  {
    id: "new-only",
    icon: "✨",
    title: "Only somewhere new",
    description:
      "Exclude restaurants and event occurrences already in My Venture."
  },
  {
    id: "mix",
    icon: "↔",
    title: "Familiar + new",
    description:
      "Prefer a new discovery while keeping room for one reliable favourite."
  }
];

export const durationOptions = [
  "2 hours",
  "3 hours",
  "4 hours",
  "5+ hours"
];

export const transportationOptions = [
  {
    value: "Walking",
    icon: "🚶",
    description:
      "Keep every stop close"
  },
  {
    value: "Transit",
    icon: "🚌",
    description:
      "Use Winnipeg Transit"
  },
  {
    value: "Driving",
    icon: "🚗",
    description:
      "Cover more of the city"
  },
  {
    value: "Rideshare",
    icon: "🚕",
    description:
      "Flexible door-to-door travel"
  }
];

export const maxTravelOptions = [
  {
    value: 10,
    label: "10 min",
    description:
      "Very close stops"
  },
  {
    value: 20,
    label: "20 min",
    description:
      "Comfortable city hops"
  },
  {
    value: 35,
    label: "35 min",
    description:
      "More Winnipeg choices"
  },
  {
    value: 60,
    label: "60 min",
    description:
      "Distance is flexible"
  }
];

export const budgetOptions: {
  value: BudgetPreference;
  label: string;
  amount: string;
  icon: string;
  description: string;
  helper: string;
}[] = [
  {
    value: "free",
    label: "Free",
    amount: "$0",
    icon: "🌱",
    description:
      "No admission cost",
    helper:
      "Big plans, no spend."
  },
  {
    value: "under-40",
    label: "Under $40",
    amount: "$40",
    icon: "🎟️",
    description:
      "Affordable per person",
    helper:
      "A flexible everyday outing."
  },
  {
    value: "under-80",
    label: "Under $80",
    amount: "$80",
    icon: "🍽️",
    description:
      "More food and ticket choices",
    helper:
      "Room for a fuller experience."
  },
  {
    value: "flexible",
    label: "Flexible",
    amount: "∞",
    icon: "✨",
    description:
      "Prioritize the experience",
    helper:
      "Venture can use the best fit."
  }
];

export const stopKindDetails: Record<
  StopKind,
  {
    label: string;
    shortLabel: string;
    icon: string;
    description: string;
  }
> = {
  food: {
    label:
      "Food places",
    shortLabel:
      "food",
    icon: "🍽",
    description:
      "Restaurants, cafés, bakeries, and food halls"
  },
  event: {
    label: "Events",
    shortLabel:
      "events",
    icon: "🎟",
    description:
      "Shows, sports, markets, festivals, and activities"
  },
  drinks: {
    label:
      "Drinks places",
    shortLabel:
      "drinks",
    icon: "🍸",
    description:
      "Bars, breweries, cocktail spots, and nightlife"
  }
};

export function getInterestIcon(interest: string): string {
  const normalized = interest.trim().toLowerCase();

  const icons: Record<string, string> = {
    food: "🍜",
    "live music": "🎵",
    "date nights": "💘",
    comedy: "🎤",
    sports: "🏀",
    markets: "🛍️",
    arts: "🎨",
    gaming: "🎮",
    nightlife: "🌙",
    "outdoor activities": "🌿"
  };

  return icons[normalized] ?? "✨";
}

export function getTodayInputValue(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}

export function isFutureOuting(date: string, time: string): boolean {
  const now = new Date();
  const today = getTodayInputValue();
  const localTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Winnipeg", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(now);
  return date > today || (date === today && time > localTime);
}

export function toggleValue(
  currentValues: string[],
  value: string
): string[] {
  return currentValues.includes(value)
    ? currentValues.filter(
        (currentValue) =>
          currentValue !== value
      )
    : [
        ...currentValues,
        value
      ];
}

export function parsePreferenceTerms(
  value: string
): string[] {
  return Array.from(
    new Set(
      value
        .split(",")
        .map(
          (term) =>
            term.trim()
        )
        .filter(Boolean)
    )
  ).slice(0, 8);
}

export function getBudgetLabel(
  budget: BudgetPreference
): string {
  return (
    budgetOptions.find(
      (option) =>
        option.value === budget
    )?.label ?? "Flexible"
  );
}

export function getMixTotal(
  mix: StopMix
): number {
  return (
    mix.food +
    mix.events +
    mix.drinks
  );
}

export function formatMix(
  mix: StopMix
): string {
  const parts = [
    mix.food > 0
      ? `${mix.food} food`
      : "",
    mix.events > 0
      ? `${mix.events} ${
          mix.events === 1
            ? "event"
            : "events"
        }`
      : "",
    mix.drinks > 0
      ? `${mix.drinks} drinks`
      : ""
  ].filter(Boolean);

  return parts.length > 0
    ? parts.join(" • ")
    : "No extra stops";
}

export function formatAnchorTime(
  option: AnchorOption
): string {
  if (!option.startAt) {
    return option.timeOrHours;
  }

  const date =
    new Date(
      option.startAt
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return option.timeOrHours;
  }

  return new Intl.DateTimeFormat(
    "en-CA",
    {
      hour: "numeric",
      minute: "2-digit",
      timeZone:
        "America/Winnipeg"
    }
  ).format(date);
}

export function textRequestsSomewhereNew(
  ...values: string[]
) {
  const text = values
    .join(" ")
    .toLowerCase()
    .replaceAll("’", "'");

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

export function getStepContent(
  currentStep: number,
  planningMode:
    | PlanningMode
    | null,
  buildMethod:
    | BuildMethod
    | null
): {
  eyebrow: string;
  title: string;
  description: string;
} {
  const steps = [
    {
      eyebrow:
        "PLANNING MODE",
      title:
        "Who is this outing for?",
      description:
        "Venture will ask different follow-up questions for solo and group plans."
    },
    {
      eyebrow:
        "BUILD STYLE",
      title:
        "How should Venture build it?",
      description:
        "Choose a surprise route, an exact mix of stops, or a plan around somewhere you already want to go."
    },
    {
      eyebrow: "WHEN",
      title:
        "When are you heading out?",
      description:
        "Venture checks event times and business hours against this window."
    },
    {
      eyebrow:
        buildMethod ===
        "anchor"
          ? "STARTING POINT"
          : "ROUTE SHAPE",
      title:
        buildMethod ===
        "anchor"
          ? "Where does the outing begin?"
          : buildMethod ===
              "mix"
            ? "Choose your exact stop mix"
            : "How many stops should Venture surprise you with?",
      description:
        buildMethod ===
        "anchor"
          ? "Pick a published Venture listing, then choose what should be added around it."
          : "Food, events, and drinks are selected only from published Venture data."
    },
    {
      eyebrow:
        planningMode ===
        "group"
          ? "GROUP DETAILS"
          : "SOLO DETAILS",
      title:
        planningMode ===
        "group"
          ? "What kind of group night is this?"
          : "What kind of solo time do you want?",
      description:
        planningMode ===
        "group"
          ? "Set the group size, occasion, and what matters most to everyone."
          : "Choose a mood and pace that feels comfortable on your own."
    },
    {
      eyebrow: "INTERESTS",
      title:
        "What sounds good?",
      description:
        "Use broad interests plus specific must-have and avoid terms."
    },
    {
      eyebrow: "BUDGET",
      title:
        "What should the outing cost?",
      description:
        "Budget is estimated per person. Group totals are shown afterward."
    },
    {
      eyebrow:
        "AREA AND TRAVEL",
      title:
        "Where should Venture search?",
      description:
        "Choose neighbourhoods, travel mode, and the longest comfortable leg."
    },
    {
      eyebrow: "REVIEW",
      title:
        "Ready to create the outing?",
      description:
        "Review the recipe before Venture connects the route."
    }
  ];

  return steps[currentStep];
}
