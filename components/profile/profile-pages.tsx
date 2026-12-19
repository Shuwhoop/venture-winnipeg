"use client";

import { fetchWithTimeout } from "@/lib/request-timeout";

import Link from "next/link";
import {
  useRouter
} from "next/navigation";
import {
  FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState
} from "react";

import {
  ProfileAvatarEditor
} from "@/components/profile/profile-avatar-editor";
import {
  ProfileHome
} from "@/components/profile/profile-home";
import {
  useProfileData
} from "@/components/profile/use-profile-data";

import {
  ACCESSIBILITY_OPTIONS,
  CUISINE_OPTIONS,
  DIETARY_OPTIONS,
  INTEREST_OPTIONS,
  OUTING_STYLE_OPTIONS,
  dispatchProfileChanged,
  type VentureNotificationPreferences,
  type VentureProfile,
  type VentureUserPreferences
} from "@/lib/profile-system";

import {
  getSavedListingReferences,
  SAVED_LISTINGS_EVENT
} from "@/lib/saved-listings";
import {
  getSavedOutings,
  SAVED_OUTINGS_EVENT
} from "@/lib/saved-outings";
import {
  loadPreferences,
  savePreferences
} from "@/lib/profile-preferences";
import {
  getSupabaseBrowserClient
} from "@/lib/supabase/client";
import { SignOutButton } from "@/components/profile/sign-out-button";
import { ThemeSwitch } from "@/components/theme-toggle";
import {
  WINNIPEG_NEIGHBOURHOODS
} from "@/lib/winnipeg-neighbourhoods";

import styles from "@/app/profile/profile-system.module.css";

type ChoiceField =
  | "interests"
  | "cuisines"
  | "dietaryNeeds"
  | "accessibilityNeeds"
  | "preferredNeighbourhoods"
  | "outingStyles";

function LoadingProfile() {
  return (
    <section className={styles.stateCard} aria-busy="true">
      <span className={styles.loadingMark} aria-hidden="true" />
      <h1>Loading your profile</h1>
      <p>One moment.</p>
    </section>
  );
}

function ErrorProfile({
  message,
  onRetry
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <section className={styles.stateCard}>
      <span className={styles.errorMark} aria-hidden="true">!</span>
      <h1>Your profile didn&apos;t load</h1>
      <p>{message}</p>
      <button type="button" className={styles.primaryButton} onClick={onRetry}>
        Try again
      </button>
    </section>
  );
}

function GuestProfile() {
  const [preferences, setPreferences] = useState(loadPreferences);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  const [counts, setCounts] = useState({ listings: 0, outings: 0 });
  useEffect(() => {
    const refresh = () => setCounts({
      listings: getSavedListingReferences().length,
      outings: getSavedOutings().length
    });
    refresh();
    window.addEventListener(SAVED_LISTINGS_EVENT, refresh);
    window.addEventListener(SAVED_OUTINGS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(SAVED_LISTINGS_EVENT, refresh);
      window.removeEventListener(SAVED_OUTINGS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  function saveGuestPreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const next = { ...preferences, updatedAt: new Date().toISOString() };
      savePreferences(next);
      setPreferences(next);
      setSaved(true);
      setMessage("Saved in this browser. Your next outing starts with these choices.");
    } catch {
      setMessage("Your browser could not save these choices. You can still choose them in the outing builder.");
    }
  }
  const savedTotal = counts.listings + counts.outings;
  const name = preferences.displayName === "Guest" ? "" : preferences.displayName.trim();

  return (
    <div className={styles.guestDashboard}>
      <section className={styles.guestHero}>
        <span className={styles.guestAvatar} aria-hidden="true">
          {name ? name.charAt(0).toUpperCase() : (
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="8.5" r="3.6" />
              <path d="M5 19.5c1.4-3.4 4-5 7-5s5.6 1.6 7 5" />
            </svg>
          )}
        </span>
        <h1>{name ? `Hi, ${name}` : "Make Venture yours"}</h1>
        <p>Sign in to keep your saves and plans on every device.</p>
        <Link className={styles.primaryButton} href="/sign-in?next=/profile">
          Sign in or create an account
        </Link>
        <small>Not signed in. Saves stay on this device for now.</small>
      </section>

      <nav className={styles.guestMenu} aria-label="Your stuff">
        <Link href="/saved">
          <span>Saved</span>
          <em>{savedTotal}</em>
          <GuestChevron />
        </Link>
        <Link href="/build-outing">
          <span>Build an outing</span>
          <GuestChevron />
        </Link>
      </nav>

      <form className={styles.formCard} onSubmit={saveGuestPreferences} onChange={() => { setSaved(false); setMessage(""); }}>
        <div>
          <h2>What are you into?</h2>
          <p>Pick a few. Venture shows these first, and you still see everything else.</p>
        </div>
        <InterestPicker selected={preferences.interests}
          onToggle={(value) => { setSaved(false); setMessage(""); setPreferences({ ...preferences, interests: toggleArray(preferences.interests, value) }); }} />
        <label className={styles.guestField}>What should we call you?
          <input value={name ? preferences.displayName : ""}
            maxLength={60} autoComplete="given-name" placeholder="First name (optional)"
            onChange={(event) => setPreferences({ ...preferences, displayName: event.target.value })} />
        </label>
        <label className={styles.guestField}>Usual budget per person
          <select value={preferences.budget} onChange={(event) => setPreferences({
            ...preferences, budget: event.target.value as typeof preferences.budget
          })}>
            <option value="free">Free</option><option value="under-40">Under $40</option>
            <option value="under-80">Under $80</option><option value="flexible">Flexible</option>
          </select>
        </label>
        <label className={styles.guestCheck}>
          <span><strong>Alcohol-free</strong><small>Leave out places that are mainly about drinking.</small></span>
          <input type="checkbox" role="switch" checked={preferences.alcoholFree}
            onChange={(event) => setPreferences({ ...preferences, alcoholFree: event.target.checked })} />
        </label>
        <button type="submit" className={styles.primaryButton}>{saved ? "Saved" : "Save"}</button>
        {message ? <p role="status">{message}</p> : null}
      </form>

      <nav className={styles.guestMenu} aria-label="App settings">
        <ThemeSwitch />
        <Link href="/support">
          <span>Help &amp; feedback</span>
          <GuestChevron />
        </Link>
        <Link href="/privacy">
          <span>Privacy Policy</span>
          <GuestChevron />
        </Link>
        <Link href="/terms">
          <span>Terms of Use</span>
          <GuestChevron />
        </Link>
      </nav>
    </div>
  );
}

// Privacy and terms, reachable from the profile (app stores ask for this).
function LegalLinks() {
  return (
    <nav className={styles.legalLinks} aria-label="Legal">
      <Link href="/privacy">Privacy Policy</Link>
      <Link href="/terms">Terms of Use</Link>
    </nav>
  );
}

function GuestChevron() {
  return (
    <svg className={styles.guestChevron} viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

// One small line icon per interest, so the picker reads as a set of
// tiles rather than a wall of words.
const INTEREST_ICONS: Record<string, ReactNode> = {
  Food: <><path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10" /><path d="M17 21V3c-2 1.5-3 4-3 7v3h3" /></>,
  "Live music": <><circle cx="7" cy="17" r="3" /><circle cx="17" cy="15" r="3" /><path d="M10 17V5l10-2v12" /></>,
  Comedy: <><circle cx="12" cy="12" r="9" /><path d="M8 14c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4M9 9.5h.01M15 9.5h.01" /></>,
  Sports: <><circle cx="12" cy="12" r="9" /><path d="M3.5 9.5c4 1 13 1 17 0M3.5 14.5c4-1 13-1 17 0M12 3c-3 5-3 13 0 18M12 3c3 5 3 13 0 18" /></>,
  Markets: <><path d="M4 9h16l-1.5 11h-13z" /><path d="M8.5 9 12 4l3.5 5" /></>,
  "Arts and culture": <><path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 1.5-2.2-.6-1.3.3-2.8 1.8-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10z" /><path d="M7.5 11h.01M10 7h.01M14.5 7h.01" /></>,
  Gaming: <><rect x="2.5" y="7" width="19" height="11" rx="5" /><path d="M7 10.5v4M5 12.5h4M15.5 12h.01M18 13.5h.01" /></>,
  Nightlife: <><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></>,
  "Outdoor activities": <><path d="m3 20 6.5-11 4 6.5 2.5-4L21 20z" /><circle cx="17" cy="5.5" r="1.8" /></>,
  "Free activities": <><path d="M3.5 12.5 11 5h8.5v8.5L12 21z" /><circle cx="15.5" cy="9" r="1.3" /></>,
  "Date ideas": <><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" /></>,
  "Family-friendly": <><circle cx="8" cy="7" r="2.5" /><circle cx="16.5" cy="9" r="2" /><path d="M3.5 20c.4-4 2-6.5 4.5-6.5s4.1 2.5 4.5 6.5M13 20c.3-3 1.5-5 3.5-5s3.2 2 3.5 5" /></>
};

function InterestPicker({
  selected,
  onToggle
}: {
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const picked = selected.filter((value) => INTEREST_OPTIONS.includes(value)).length;

  return (
    <div className={styles.interestPicker} role="group" aria-label="Interests">
      <p className={styles.interestCount} aria-live="polite">
        {picked === 0 ? "None picked yet" : `${picked} picked`}
      </p>
      <div className={styles.interestGrid}>
        {INTEREST_OPTIONS.map((option) => {
          const active = selected.includes(option);

          return (
            <button
              key={option}
              type="button"
              className={active ? styles.interestTileActive : styles.interestTile}
              aria-pressed={active}
              onClick={() => onToggle(option)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {INTEREST_ICONS[option] ?? <circle cx="12" cy="12" r="8" />}
              </svg>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProfilePageHeader({
  eyebrow,
  title,
  description,
  backHref = "/profile"
}: {
  eyebrow: string;
  title: string;
  description: string;
  backHref?: string;
}) {
  return (
    <header className={styles.pageHeader}>
      <Link href={backHref} className={styles.backLink} aria-label="Back to profile">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m14.5 5-7 7 7 7" />
        </svg>
      </Link>
      <div>
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}

function OptionChips({
  options,
  selected,
  onToggle
}: {
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className={styles.chips}>
      {options.map((option) => {
        const active = selected.includes(option);

        return (
          <button
            key={option}
            type="button"
            className={active ? styles.chipActive : styles.chip}
            aria-pressed={active}
            onClick={() => onToggle(option)}
          >
            {active ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m5 12.5 4 4L19 6.5" />
              </svg>
            ) : null}
            {option}
          </button>
        );
      })}
    </div>
  );
}

function toggleArray(
  values: string[],
  value: string
) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function writeLegacyProfilePreferences({
  displayName,
  preferences
}: {
  displayName: string;
  preferences: VentureUserPreferences;
}) {
  const current = loadPreferences();

  savePreferences({
    ...current,
    displayName: displayName.trim() || "Guest",
    interests: preferences.interests,
    neighbourhoods: preferences.preferredNeighbourhoods,
    outingStyles: preferences.outingStyles,
    budget: preferences.defaultBudget,
    alcoholFree: preferences.alcoholFree,
    updatedAt: new Date().toISOString()
  });
}

export function ProfileDashboard() {
  const {
    state,
    payload,
    error,
    refresh
  } = useProfileData();

  if (state === "loading") {
    return <LoadingProfile />;
  }

  if (state === "error") {
    return <ErrorProfile message={error} onRetry={() => void refresh()} />;
  }

  if (state === "guest" || !payload.user) {
    return <GuestProfile />;
  }

  return (
    <ProfileHome
      profile={payload.profile}
      preferences={payload.preferences}
      email={payload.user.email}
    />
  );
}

export function ProfileEditor() {
  const {
    state,
    payload,
    error,
    refresh,
    update
  } = useProfileData();
  const [form, setForm] = useState<VentureProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [nameError, setNameError] = useState("");

  useEffect(() => {
    if (state === "ready") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- copies the loaded profile into an editable form once it arrives
      setForm(payload.profile);
    }
  }, [payload.profile, state]);

  if (state === "loading" || !form && state === "ready") {
    return <LoadingProfile />;
  }

  if (state === "error") {
    return <ErrorProfile message={error} onRetry={() => void refresh()} />;
  }

  if (state === "guest" || !payload.user || !form) {
    return <GuestProfile />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form) {
      return;
    }

    if (!form.displayName.trim()) {
      setNameError("Add a name before saving.");
      return;
    }

    setNameError("");
    setSaving(true);
    setMessage("");

    try {
      // Only the name changes here; other stored profile fields are sent back unchanged.
      const result = await update({ profile: form });
      setForm(result.profile);
      writeLegacyProfilePreferences({
        displayName: result.profile.displayName,
        preferences: result.preferences
      });
      setMessage("Name saved.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not save your name.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ProfilePageHeader
        eyebrow="NAME & PHOTO"
        title="Name & photo"
        description="Only friends in a group plan see these."
      />

      <ProfileAvatarEditor
        userId={payload.user.id}
        email={payload.user.email}
        profile={form}
        onChanged={refresh}
      />

      <form className={`${styles.formCard} ${styles.profileDetailForm}`} onSubmit={handleSubmit}>
        <label>
          Your name
          <input
            value={form.displayName}
            maxLength={60}
            autoComplete="name"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "profile-display-name-error" : undefined}
            onChange={(event) => {
              setForm({ ...form, displayName: event.target.value });
              setNameError("");
            }}
          />
          {nameError ? (
            <small id="profile-display-name-error" className={styles.fieldError}>
              {nameError}
            </small>
          ) : null}
        </label>

        <button type="submit" className={styles.primaryButton} disabled={saving}>
          {saving ? "Saving…" : "Save name"}
        </button>

        {message ? <p className={styles.formMessage} role="status">{message}</p> : null}
      </form>
    </>
  );
}

export function ProfilePreferencesEditor() {
  const {
    state,
    payload,
    error,
    refresh,
    update
  } = useProfileData();
  const [form, setForm] = useState<VentureUserPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (state === "ready") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- copies the loaded profile into an editable form once it arrives
      setForm(payload.preferences);
    }
  }, [payload.preferences, state]);

  if (state === "loading" || !form && state === "ready") {
    return <LoadingProfile />;
  }

  if (state === "error") {
    return <ErrorProfile message={error} onRetry={() => void refresh()} />;
  }

  if (state === "guest" || !form) {
    return <GuestProfile />;
  }

  function toggle(field: ChoiceField, value: string) {
    setForm((current) => current
      ? { ...current, [field]: toggleArray(current[field], value) }
      : current
    );
    setMessage("");
  }

  async function handleSave() {
    setSaving(true);
    setMessage("");

    if (!form) {
      return;
    }

    try {
      const result = await update({ preferences: form });
      setForm(result.preferences);
      writeLegacyProfilePreferences({
        displayName: result.profile.displayName,
        preferences: result.preferences
      });
      setMessage("Preferences saved.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not save these preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ProfilePageHeader
        eyebrow="MY PREFERENCES"
        title="My preferences"
        description="Venture shows these first. You can change them anytime."
      />

      <section className={styles.vibeAccordion}>
        <details className={styles.profileDisclosure} open>
          <summary>
            <span><strong>What you like</strong><small>Interests and kinds of outings</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <PreferenceSection title="Interests" description="Pick a few. They're shown first; you still see everything else.">
              <InterestPicker selected={form.interests} onToggle={(value) => toggle("interests", value)} />
            </PreferenceSection>
            <PreferenceSection title="Kinds of outings" description="The plans you make most often.">
              <OptionChips options={OUTING_STYLE_OPTIONS} selected={form.outingStyles} onToggle={(value) => toggle("outingStyles", value)} />
            </PreferenceSection>
          </div>
        </details>

        <details className={styles.profileDisclosure}>
          <summary>
            <span><strong>Budget & area</strong><small>Where you go and what you spend</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <label>
              Usual budget per person
              <select value={form.defaultBudget} onChange={(event) => setForm({ ...form, defaultBudget: event.target.value as VentureUserPreferences["defaultBudget"] })}>
                <option value="free">Free</option>
                <option value="under-40">Under $40</option>
                <option value="under-80">Under $80</option>
                <option value="flexible">Flexible</option>
              </select>
            </label>

            <label>
              Favourite neighbourhoods
              <select
                value=""
                onChange={(event) => {
                  if (event.target.value) {
                    toggle("preferredNeighbourhoods", event.target.value);
                  }
                }}
              >
                <option value="">Add a neighbourhood</option>
                {WINNIPEG_NEIGHBOURHOODS.filter((item) => !form.preferredNeighbourhoods.includes(item)).map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            {form.preferredNeighbourhoods.length > 0 ? (
              <OptionChips options={form.preferredNeighbourhoods} selected={form.preferredNeighbourhoods} onToggle={(value) => toggle("preferredNeighbourhoods", value)} />
            ) : null}

            <ToggleRow label="Alcohol-free" description="Leave out places that are mainly about drinking." checked={form.alcoholFree} onChange={(checked) => setForm({ ...form, alcoholFree: checked })} />
          </div>
        </details>

        <details className={styles.profileDisclosure}>
          <summary>
            <span><strong>For group outings</strong><small>Optional · used when planning with friends</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <PreferenceSection title="Food you like" description="Cuisines to favour.">
              <OptionChips options={CUISINE_OPTIONS} selected={form.cuisines} onToggle={(value) => toggle("cuisines", value)} />
            </PreferenceSection>
            <PreferenceSection title="Dietary needs" description="So the group's food picks work for you.">
              <OptionChips options={DIETARY_OPTIONS} selected={form.dietaryNeeds} onToggle={(value) => toggle("dietaryNeeds", value)} />
            </PreferenceSection>
            <PreferenceSection title="Accessibility" description="Needs the group plan should respect.">
              <OptionChips options={ACCESSIBILITY_OPTIONS} selected={form.accessibilityNeeds} onToggle={(value) => toggle("accessibilityNeeds", value)} />
            </PreferenceSection>
            <label>
              How you usually get around
              <select value={form.defaultTransport} onChange={(event) => setForm({ ...form, defaultTransport: event.target.value as VentureUserPreferences["defaultTransport"] })}>
                <option value="any">Any</option>
                <option value="walk">Walk</option>
                <option value="transit">Transit</option>
                <option value="bike">Bike</option>
                <option value="drive">Drive</option>
                <option value="rideshare">Rideshare</option>
              </select>
            </label>
            <ToggleRow label="Free events" description="Lean towards free things to do." checked={form.likesFreeEvents} onChange={(checked) => setForm({ ...form, likesFreeEvents: checked })} />
            <ToggleRow label="Nightlife" description="Open to late nights, bars and dancing." checked={form.likesNightlife} onChange={(checked) => setForm({ ...form, likesNightlife: checked })} />
            <ToggleRow label="Outdoors" description="Parks, walks, markets and seasonal activities." checked={form.likesOutdoors} onChange={(checked) => setForm({ ...form, likesOutdoors: checked })} />
            <ToggleRow label="Date ideas" description="Plans that work for a date." checked={form.likesDateIdeas} onChange={(checked) => setForm({ ...form, likesDateIdeas: checked })} />
          </div>
        </details>

        <button type="button" className={styles.primaryButton} disabled={saving} onClick={handleSave}>
          {saving ? "Saving…" : "Save preferences"}
        </button>
        {message ? <p className={styles.formMessage} role="status">{message}</p> : null}
      </section>
    </>
  );
}

function PreferenceSection({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={styles.preferenceSection}>
      <legend>{title}</legend>
      <p>{description}</p>
      {children}
    </fieldset>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={styles.toggleRow}>
      <span><strong>{label}</strong><small>{description}</small></span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

export function ProfileSettings() {
  const router = useRouter();
  const {
    state,
    payload,
    error,
    refresh
  } = useProfileData();
  const [notifications, setNotifications] = useState<VentureNotificationPreferences | null>(null);
  const [email, setEmail] = useState("");
  const [deleteText, setDeleteText] = useState("");
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (state === "ready" && payload.user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- copies the loaded profile into an editable form once it arrives
      setNotifications(payload.notifications);
      setEmail(payload.user.email);
    }
  }, [payload.notifications, payload.user, state]);

  if (state === "loading" || !notifications && state === "ready") {
    return <LoadingProfile />;
  }

  if (state === "error") {
    return <ErrorProfile message={error} onRetry={() => void refresh()} />;
  }

  if (state === "guest" || !payload.user || !notifications) {
    return <GuestProfile />;
  }

  async function updateEmail() {
    const nextEmail = email.trim().toLowerCase();
    if (!nextEmail.includes("@")) {
      setMessage("Enter a valid email address.");
      return;
    }

    setWorking("email");
    setMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const result = await supabase.auth.updateUser({ email: nextEmail });
      if (result.error) {
        throw result.error;
      }
      setMessage("Check both inboxes if Supabase asks you to confirm the email change.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not start the email change.");
    } finally {
      setWorking("");
    }
  }

  async function joinNewsletter() {
    setWorking("newsletter");
    setMessage("");
    const newsletterEmail = payload.user?.email;

    if (!newsletterEmail) {
      return;
    }

    try {
      const response = await fetchWithTimeout("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: payload.profile.displayName.split(/\\s+/)[0] || "Venture reader",
          email: newsletterEmail,
          consent: true,
          source: "profile-settings",
          website: ""
        })
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        throw new Error(result.error || "Venture could not start newsletter confirmation.");
      }
      setMessage(result.message || "Check your inbox to confirm.");
      await refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not update the newsletter.");
    } finally {
      setWorking("");
    }
  }

  async function leaveNewsletter() {
    setWorking("newsletter");
    setMessage("");
    try {
      const response = await fetchWithTimeout("/api/profile/newsletter", { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        throw new Error(result.error || "Venture could not unsubscribe this account.");
      }
      setMessage("You are unsubscribed from The Thursday Venture.");
      await refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not update the newsletter.");
    } finally {
      setWorking("");
    }
  }

  async function signOutEverywhere() {
    setWorking("signout");
    setMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const result = await supabase.auth.signOut({ scope: "global" });
      if (result.error) {
        throw result.error;
      }
      dispatchProfileChanged();
      router.push("/");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not sign out every session.");
      setWorking("");
    }
  }

  async function deleteAccount() {
    setWorking("delete");
    setMessage("");
    try {
      const response = await fetchWithTimeout("/api/profile/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteText })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        throw new Error(result.error || "Venture could not delete the profile.");
      }
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut({ scope: "local" });
      window.localStorage.clear();
      router.push("/?account=deleted");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not delete the profile.");
      setWorking("");
    }
  }

  const newsletterAction = notifications.newsletterStatus === "active"
    ? { label: "Unsubscribe", action: leaveNewsletter }
    : notifications.newsletterStatus === "pending"
      ? { label: "Resend confirmation", action: joinNewsletter }
      : { label: "Join The Thursday Venture", action: joinNewsletter };

  return (
    <>
      <ProfilePageHeader
        eyebrow="ACCOUNT"
        title="Account"
        description="Email, newsletter and account controls."
      />

      <section className={styles.settingsAccordion}>
        <details className={styles.profileDisclosure} open>
          <summary>
            <span><strong>Email</strong><small>The address you sign in with</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <label>
              Email address
              <input value={email} type="email" onChange={(event) => setEmail(event.target.value)} />
            </label>
            <p className={styles.settingsHint}>
              Deleting Venture never touches your Google account.
            </p>
            <button type="button" className={styles.secondaryButton} disabled={working === "email"} onClick={updateEmail}>
              {working === "email" ? "Starting change…" : "Change email"}
            </button>
          </div>
        </details>

        <details className={styles.profileDisclosure}>
          <summary>
            <span><strong>Newsletter</strong><small>The Thursday Venture · {notifications.newsletterStatus.replace("-", " ")}</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <p>Weekly Winnipeg picks by email, every Thursday. Only sent if you join and confirm.</p>
            <button type="button" className={notifications.newsletterActive ? styles.secondaryButton : styles.primaryButton} disabled={working === "newsletter"} onClick={newsletterAction.action}>
              {working === "newsletter" ? "Updating…" : newsletterAction.label}
            </button>
          </div>
        </details>

        <details className={styles.profileDisclosure}>
          <summary>
            <span><strong>Your data & devices</strong><small>Download your data or sign out on every device</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <a className={styles.secondaryButton} href="/api/profile/export">Download my Venture data</a>
            <button type="button" className={styles.secondaryButton} disabled={working === "signout"} onClick={signOutEverywhere}>
              {working === "signout" ? "Signing out…" : "Sign out on every device"}
            </button>
          </div>
        </details>

        <details className={`${styles.profileDisclosure} ${styles.deleteDisclosure}`}>
          <summary>
            <span><strong>Delete account</strong><small>Permanently removes your Venture account</small></span>
            <b aria-hidden="true">+</b>
          </summary>
          <div className={styles.disclosureBody}>
            <div className={styles.deleteWarning}>
              <strong>This cannot be undone.</strong>
              <p>
                Venture will remove your profile, preferences, synced saves, visit history, avatar,
                and shared group itineraries you host. Places you suggested stay listed, but your name,
                email and phone are removed from them. Newsletter delivery is stopped. Your Google account itself is untouched.
              </p>
            </div>
            <label>
              Type DELETE to confirm
              <input value={deleteText} autoComplete="off" onChange={(event) => setDeleteText(event.target.value)} />
            </label>
            <button type="button" className={styles.dangerButton} disabled={working === "delete" || deleteText !== "DELETE"} onClick={deleteAccount}>
              {working === "delete" ? "Deleting profile…" : "Delete my Venture profile permanently"}
            </button>
          </div>
        </details>
      </section>

      <SignOutButton className={`${styles.secondaryButton} ${styles.signOutButton}`} />

      <LegalLinks />

      {message ? <p className={styles.globalMessage} role="status">{message}</p> : null}
    </>
  );
}

export function ProfileOnboarding() {
  const router = useRouter();
  const {
    state,
    payload,
    error,
    refresh,
    update
  } = useProfileData();
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<VentureProfile | null>(null);
  const [preferences, setPreferences] = useState<VentureUserPreferences | null>(null);
  const [notifications, setNotifications] = useState<VentureNotificationPreferences | null>(null);
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (state === "ready") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- copies the loaded profile into an editable form once it arrives
      setProfile(payload.profile);
      setPreferences(payload.preferences);
      setNotifications(payload.notifications);
    }
  }, [payload, state]);

  const progress = useMemo(() => `${step} of 3`, [step]);

  if (state === "loading" || state === "ready" && (!profile || !preferences || !notifications)) {
    return <LoadingProfile />;
  }

  if (state === "error") {
    return <ErrorProfile message={error} onRetry={() => void refresh()} />;
  }

  if (state === "guest" || !payload.user || !profile || !preferences || !notifications) {
    return <GuestProfile />;
  }

  function togglePreference(field: ChoiceField, value: string) {
    setPreferences((current) => current
      ? { ...current, [field]: toggleArray(current[field], value) }
      : current
    );
  }

  async function finish(skip = false) {
    setSaving(true);
    setMessage("");

    if (!payload.user || !profile || !preferences || !notifications) {
      setMessage("Your profile data is still loading. Please try again.");
      setSaving(false);
      return;
    }

    const currentUser = payload.user;
    const currentProfile = profile;
    const currentPreferences = preferences;
    const currentNotifications = notifications;

    try {
      const updated = await update({
        profile: {
          ...currentProfile,
          displayName: currentProfile.displayName.trim() || "Venture explorer",
          onboardingCompleted: true
        },
        preferences: currentPreferences,
        notifications: currentNotifications
      });

      writeLegacyProfilePreferences({
        displayName: updated.profile.displayName,
        preferences: updated.preferences
      });

      if (newsletterOptIn && !currentNotifications.newsletterActive) {
        const response = await fetchWithTimeout("/api/newsletter/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: currentProfile.displayName.split(/\s+/)[0] || "Venture reader",
            email: currentUser.email,
            consent: true,
            source: skip ? "profile-onboarding-skip" : "profile-onboarding",
            website: ""
          })
        });

        if (!response.ok) {
          const result = await response.json() as { error?: string };
          throw new Error(
            result.error ||
              "Your profile is saved, but the newsletter confirmation needs another try."
          );
        }
      }

      router.push("/profile?onboarding=complete");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Venture could not finish profile setup.");
      setSaving(false);
    }
  }

  return (
    <section className={styles.onboardingShell}>
      <header className={styles.onboardingHeader}>
        <div>
          <span>SET UP · {progress}</span>
          <h1>
            {step === 1 ? "What should we call you?" :
             step === 2 ? "What do you like doing?" :
             "Budget and newsletter"}
          </h1>
        </div>
        <div className={styles.progressTrack} aria-label={`Step ${step} of 3`}>
          <i style={{ width: `${Math.round(step / 3 * 100)}%` }} />
        </div>
      </header>

      <div className={styles.onboardingCard}>
        {step === 1 ? (
          <>
            <label>Your name<input value={profile.displayName} maxLength={60} autoComplete="name" onChange={(event) => setProfile({ ...profile, displayName: event.target.value })} /></label>
            <p className={styles.consentNote}>Friends see this when you join their group outing. Nobody else does.</p>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <PreferenceSection title="What are you into?" description="Pick a few. Venture shows these first, and you still see everything else."><InterestPicker selected={preferences.interests} onToggle={(value) => togglePreference("interests", value)} /></PreferenceSection>
            <PreferenceSection title="Kinds of outings" description="The plans you make most often."><OptionChips options={OUTING_STYLE_OPTIONS} selected={preferences.outingStyles} onToggle={(value) => togglePreference("outingStyles", value)} /></PreferenceSection>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <label>Usual budget per person<select value={preferences.defaultBudget} onChange={(event) => setPreferences({ ...preferences, defaultBudget: event.target.value as VentureUserPreferences["defaultBudget"] })}><option value="free">Free</option><option value="under-40">Under $40</option><option value="under-80">Under $80</option><option value="flexible">Flexible</option></select></label>
            <ToggleRow label="Alcohol-free" description="Leave out places that are mainly about drinking." checked={preferences.alcoholFree} onChange={(checked) => setPreferences({ ...preferences, alcoholFree: checked })} />
            <ToggleRow label="The Thursday Venture" description="Weekly Winnipeg picks by email, with an unsubscribe link." checked={newsletterOptIn || notifications.newsletterActive} onChange={(checked) => setNewsletterOptIn(checked)} />
            <p className={styles.consentNote}>Ticking the newsletter sends you a confirmation email. You are not subscribed until you confirm it.</p>
          </>
        ) : null}
      </div>

      <footer className={styles.onboardingFooter}>
        {step > 1 ? <button type="button" className={styles.textButton} onClick={() => setStep(step - 1)}>Back</button> : <button type="button" className={styles.textButton} disabled={saving} onClick={() => void finish(true)}>Skip for now</button>}
        {step < 3 ? <button type="button" className={styles.primaryButton} onClick={() => setStep(step + 1)}>Continue</button> : <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void finish(false)}>{saving ? "Saving…" : "Finish setup"}</button>}
      </footer>

      {message ? <p className={styles.globalMessage} role="status">{message}</p> : null}
    </section>
  );
}
