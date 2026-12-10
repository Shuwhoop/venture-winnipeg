// Decides the order of stop kinds (food / event / drinks) for an outing,
// before any real places are picked. Pure and type-only imports, so it can
// be tested directly (tests/stop-sequence.test.mjs).
import type {
  OutingDraft,
  StopKind,
  StopMix
} from "@/lib/outings/outing-draft";

export type RequestedSlot = {
  kind: StopKind;
  // Set when this slot must be one specific listing (the anchor).
  listingKey?: string;
};

// The listing the person chose to build around.
export type RequestedAnchor = {
  kind: StopKind;
  listingKey: string;
};

type SequenceDraft = Pick<
  OutingDraft,
  | "allowedKinds"
  | "alcoholFree"
  | "buildMethod"
  | "stopMix"
  | "totalStops"
>;

export function countSequence(
  sequence: StopKind[]
): StopMix {
  return sequence.reduce<StopMix>(
    (counts, kind) => {
      if (kind === "event") {
        counts.events += 1;
      } else {
        counts[kind] += 1;
      }

      return counts;
    },
    {
      food: 0,
      events: 0,
      drinks: 0
    }
  );
}

export function buildMixSequence(
  mix: StopMix
): StopKind[] {
  let food =
    mix.food;
  let events =
    mix.events;
  let drinks =
    mix.drinks;

  const sequence:
    StopKind[] = [];

  if (food > 0) {
    sequence.push("food");
    food -= 1;
  }

  while (
    events > 0 ||
    food > 0
  ) {
    if (events > 0) {
      sequence.push("event");
      events -= 1;
    }

    if (food > 0) {
      sequence.push("food");
      food -= 1;
    }
  }

  while (drinks > 0) {
    sequence.push("drinks");
    drinks -= 1;
  }

  return sequence.slice(0, 5);
}

export function buildSurpriseSequence(
  draft: SequenceDraft,
  candidates: ReadonlyArray<{
    kind: StopKind;
  }>
): StopKind[] {
  const availableKinds =
    new Set(
      candidates.map(
        (candidate) =>
          candidate.kind
      )
    );

  let allowed =
    draft.allowedKinds.filter(
      (kind) =>
        availableKinds.has(kind) &&
        !(
          draft.alcoholFree &&
          kind === "drinks"
        )
    );

  if (allowed.length === 0) {
    allowed =
      Array.from(
        availableKinds
      ).filter(
        (kind) =>
          !(
            draft.alcoholFree &&
            kind === "drinks"
          )
      );
  }

  if (allowed.length === 0) {
    return [];
  }

  const patterns:
    Record<number, StopKind[]> = {
      1: ["food"],
      2: [
        "food",
        "event"
      ],
      3: [
        "food",
        "event",
        "drinks"
      ],
      4: [
        "food",
        "event",
        "food",
        "drinks"
      ],
      5: [
        "food",
        "event",
        "food",
        "event",
        "drinks"
      ]
    };

  const preferred =
    patterns[
      draft.totalStops
    ] ?? patterns[3];

  const sequence =
    preferred.filter(
      (kind) =>
        allowed.includes(kind)
    );

  let fillIndex = 0;

  while (
    sequence.length <
    draft.totalStops
  ) {
    sequence.push(
      allowed[
        fillIndex %
        allowed.length
      ]
    );

    fillIndex += 1;
  }

  return sequence.slice(
    0,
    draft.totalStops
  );
}

export function buildRequestedSlots(
  draft: SequenceDraft,
  candidates: ReadonlyArray<{
    kind: StopKind;
  }>,
  anchor:
    | RequestedAnchor
    | null
): RequestedSlot[] {
  if (
    draft.buildMethod ===
    "surprise"
  ) {
    return buildSurpriseSequence(
      draft,
      candidates
    ).map(
      (kind) => ({
        kind
      })
    );
  }

  const sequence =
    buildMixSequence(
      draft.stopMix
    );

  if (
    draft.buildMethod !==
      "anchor" ||
    !anchor
  ) {
    return sequence.map(
      (kind) => ({
        kind
      })
    );
  }

  const slots =
    sequence.map(
      (kind) => ({
        kind
      })
    );

  const anchorSlot:
    RequestedSlot = {
      kind:
        anchor.kind,
      listingKey:
        anchor.listingKey
    };

  if (
    anchor.kind ===
    "food"
  ) {
    slots.unshift(
      anchorSlot
    );
  } else if (
    anchor.kind ===
    "drinks"
  ) {
    slots.push(
      anchorSlot
    );
  } else {
    const firstFoodIndex =
      slots.findIndex(
        (slot) =>
          slot.kind === "food"
      );

    slots.splice(
      firstFoodIndex >= 0
        ? firstFoodIndex + 1
        : 0,
      0,
      anchorSlot
    );
  }

  return slots.slice(0, 5);
}
