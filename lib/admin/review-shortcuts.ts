// Keyboard shortcuts for the Review & publish queue. Pure, so
// tests/review-shortcuts.test.mjs can load it directly.

export type ReviewShortcut =
  | "next"
  | "previous"
  | "verify"
  | "verify-publish"
  | "hide"
  | "open-source"
  | "edit";

export const REVIEW_SHORTCUT_HELP: readonly (readonly [keys: string, label: string])[] = [
  ["J / ↓", "next"],
  ["K / ↑", "back"],
  ["O", "open source"],
  ["V", "verify"],
  ["P", "verify & publish (drafts)"],
  ["H", "hide"],
  ["E", "edit"]
];

export type ShortcutKeyEvent = {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  // Tag of the element the key was pressed in, e.g. "INPUT".
  targetTag?: string | null;
  targetEditable?: boolean;
};

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

// Which shortcut a key press means for the current card, or null to let
// the browser handle it. Verify and publish need an official source link,
// and publish is only offered on drafts, matching the card's buttons.
export function reviewShortcutFor(
  event: ShortcutKeyEvent,
  card: { live: boolean; hasSource: boolean } | null
): ReviewShortcut | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (event.targetEditable || TYPING_TAGS.has((event.targetTag ?? "").toUpperCase())) {
    return null;
  }

  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (key === "j" || key === "ArrowDown") return "next";
  if (key === "k" || key === "ArrowUp") return "previous";
  if (!card) return null;

  switch (key) {
    case "v":
      return card.hasSource ? "verify" : null;
    case "p":
      return card.hasSource && !card.live ? "verify-publish" : null;
    case "h":
      return "hide";
    case "o":
      return card.hasSource ? "open-source" : null;
    case "e":
      return "edit";
    default:
      return null;
  }
}

// Keeps the current card in range as cards leave the list.
export function clampReviewIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(0, Math.trunc(index) || 0), count - 1);
}
