"use client";

import { useEffect, useSyncExternalStore } from "react";

export const THEME_STORAGE_KEY = "venture-theme";

type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

// Runs in <head> before first paint so the page never flashes the wrong theme.
// Saved choice wins; otherwise follow the device setting.
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})();`;

function deviceTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readChoice(): ThemeChoice {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Storage blocked: fall through to the device setting.
  }
  return "system";
}

function applyChoice(choice: ThemeChoice) {
  document.documentElement.dataset.theme = choice === "system" ? deviceTheme() : choice;
}

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match my device" }
];

const CHOICE_EVENT = "venture:theme-choice";

function subscribeChoice(onChange: () => void) {
  window.addEventListener(CHOICE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHOICE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Light / Dark / Match my device, shown inside the profile menu.
export function AppearanceChoice() {
  const choice = useSyncExternalStore<ThemeChoice>(
    subscribeChoice,
    readChoice,
    () => "system"
  );

  useEffect(() => {
    // While on "Match my device", follow the device when it changes.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readChoice() === "system") applyChoice("system");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function choose(next: ThemeChoice) {
    try {
      if (next === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
      else window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    applyChoice(next);
    window.dispatchEvent(new Event(CHOICE_EVENT));
  }

  return (
    <fieldset className="appearance-choice">
      <legend>Appearance</legend>
      {OPTIONS.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name="venture-appearance"
            value={option.value}
            checked={choice === option.value}
            onChange={() => choose(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
