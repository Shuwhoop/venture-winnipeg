import type {
  StopKind,
  StopMix
} from "@/lib/outings/outing-draft";
import type {
  GeneratedOutingPlan
} from "@/lib/saved-outings";

export function formatPlanDate(
  dateValue: string
): string {
  const [
    year,
    month,
    day
  ] = dateValue
    .split("-")
    .map(Number);

  if (
    !year ||
    !month ||
    !day
  ) {
    return dateValue;
  }

  return new Intl.DateTimeFormat(
    "en-CA",
    {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone:
        "America/Winnipeg"
    }
  ).format(
    new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        12
      )
    )
  );
}

export function formatCost(
  value: number | null
): string {
  if (value === null) {
    return "Price not confirmed";
  }

  if (value === 0) {
    return "Free";
  }

  return new Intl.NumberFormat(
    "en-CA",
    {
      style: "currency",
      currency: "CAD",
      maximumFractionDigits: 0
    }
  ).format(value);
}

export function buildShareText(
  plan: GeneratedOutingPlan
): string {
  const stopLines =
    plan.stops.map(
      (stop) =>
        `${stop.order}. ${stop.startTime}–${stop.endTime}: ${stop.listing.name}`
    );

  return [
    plan.title,
    formatPlanDate(plan.date),
    "",
    ...stopLines,
    "",
    "Built with Venture Winnipeg"
  ].join("\n");
}

export function getDirectionsUrl(
  listing: GeneratedOutingPlan["stops"][number]["listing"]
): string {
  const destination = [
    listing.name,
    listing.address,
    listing.neighbourhood,
    "Winnipeg"
  ]
    .filter(Boolean)
    .join(", ");

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    destination
  )}`;
}

export function getListingSearchText(
  listing: GeneratedOutingPlan["stops"][number]["listing"]
): string {
  return [
    listing.name,
    listing.category,
    listing.subtitle,
    listing.description,
    listing.neighbourhood,
    listing.venueName ?? "",
    listing.address ?? "",
    listing.placeType ?? "",
    ...(listing.searchTerms ?? [])
  ]
    .join(" ")
    .toLowerCase();
}

export function getStopKind(
  stop:
    GeneratedOutingPlan["stops"][number]
): StopKind {
  if (stop.kind) {
    return stop.kind;
  }

  if (
    stop.listing.type ===
    "event"
  ) {
    return "event";
  }

  const text =
    getListingSearchText(
      stop.listing
    );

  return (
    stop.listing.placeType ===
      "bar_pub" ||
    stop.listing.placeType ===
      "brewery" ||
    [
      "bar",
      "pub",
      "cocktail",
      "brewery",
      "nightclub",
      "nightlife"
    ].some(
      (keyword) =>
        text.includes(keyword)
    )
  )
    ? "drinks"
    : "food";
}

export function getKindDetails(
  kind: StopKind
): {
  label: string;
} {
  if (kind === "event") {
    return { label: "EVENT" };
  }

  if (kind === "drinks") {
    return { label: "DRINKS" };
  }

  return { label: "FOOD" };
}

export function getBuildMethodLabel(
  method:
    GeneratedOutingPlan["buildMethod"]
): string {
  if (method === "anchor") {
    return "Built around a starting point";
  }

  if (method === "mix") {
    return "Your exact stop mix";
  }

  return "Venture surprise route";
}

export function formatMixSummary(
  mix:
    | StopMix
    | undefined
): string {
  if (!mix) {
    return "Flexible route";
  }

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
    : "Flexible route";
}

export function getRecipeItems(
  mix:
    | StopMix
    | undefined
): {
  key: string;
  icon: string;
  label: string;
}[] {
  if (!mix) {
    return [
      { key: "flexible", icon: "✦", label: "Flexible" }
    ];
  }

  const items: { key: string; icon: string; label: string }[] = [];

  for (let index = 0; index < mix.food; index += 1) {
    items.push({ key: `food-${index}`, icon: "🍽", label: "Food" });
  }

  for (let index = 0; index < mix.events; index += 1) {
    items.push({ key: `event-${index}`, icon: "🎟", label: "Event" });
  }

  for (let index = 0; index < mix.drinks; index += 1) {
    items.push({ key: `drinks-${index}`, icon: "🍸", label: "Drinks" });
  }

  return items.length > 0
    ? items
    : [{ key: "flexible", icon: "✦", label: "Flexible" }];
}

export function countRequestedStops(
  mix:
    | StopMix
    | undefined
): number {
  if (!mix) {
    return 0;
  }

  return (
    mix.food +
    mix.events +
    mix.drinks
  );
}

export function formatStopClock(
  time: string
): string {
  // Stop times come as "18:05" (after edits) or "6:05 PM" (from the
  // generator); honour the AM/PM when it is there.
  const match = /^(\d{1,2}):(\d{2})(?:\s*([ap])m)?$/i.exec(time.trim());

  if (!match) {
    return time;
  }

  let hours = Number(match[1]) % 24;
  const period = match[3]?.toLowerCase();

  if (period === "p" && hours < 12) {
    hours += 12;
  } else if (period === "a" && hours === 12) {
    hours = 0;
  }

  const suffix = hours >= 12 ? "pm" : "am";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;

  return `${hour12}:${match[2]} ${suffix}`;
}

export function getKindWord(
  kind: StopKind
): string {
  if (kind === "event") {
    return "Event";
  }

  if (kind === "drinks") {
    return "Drinks";
  }

  return "Food";
}
