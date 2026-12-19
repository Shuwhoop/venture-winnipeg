"use client";

import { forgetStoredLocation, isLocationDenied } from "@/lib/location-privacy";
import { fetchWithTimeout } from "@/lib/request-timeout";

import {
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { OutingResultTransition } from "@/components/outing-result-transition";
import { RETURN_PATH_KEY, pickReturnPath } from "@/lib/return-path";
import {
  parseStartPoint,
  type OutingDraft,
  type StartPoint
} from "@/lib/outings/outing-draft";
import { writeOutingDraft } from "@/lib/outings/draft-storage";
import {
  defaultPreferences,
  loadPreferences,
  type BudgetPreference
} from "@/lib/profile-preferences";
import {
  getVisitedEventOccurrenceKeys,
  getVisitedListingKeys
} from "@/lib/visit-history";

import {
  BUILDER_SESSION_KEY,
  MAX_STOPS,
  TOTAL_STEPS,
  clampWindow,
  formatClock,
  formatDayLabel,
  getBudgetLabel,
  getDayOptions,
  getOccasion,
  getTodayInputValue,
  getWinnipegNowMinutes,
  isFutureOuting,
  lineupToDraft,
  makeLineup,
  maxTravelOptions,
  parsePreferenceTerms,
  partySizeFor,
  standardInterestOptions,
  stopKindDetails,
  textRequestsSomewhereNew,
  toDurationText,
  toTimeValue,
  toggleValue,
  transportationOptions,
  travelMinutesFor,
  type AnchorOption,
  type LineupSlot,
  type OccasionId,
  type StopKind,
  type TimeWindow
} from "./builder-model";
import {
  AreaPicker,
  BudgetStep,
  LineupStep,
  MoreOptions,
  OccasionStep,
  PlacePicker,
  Sheet,
  WhenStep
} from "./builder-steps";
import styles from "./builder.module.css";

const STEP_COPY = [
  { title: "Who's it for?", lead: "Pick the kind of outing. You can change it later." },
  { title: "When?", lead: "Times are in Winnipeg." },
  { title: "What's the plan?", lead: "Fill a stop yourself, or let Venture pick." },
  { title: "Budget & getting there", lead: "Filled in from your profile." }
];

const DEFAULT_WINDOW: TimeWindow = { start: 18 * 60, end: 21 * 60 };

type SheetName = "place" | "areas" | "more" | null;

type SavedSession = {
  date: string;
  step: number;
  occasionId: OccasionId | null;
  partySize: number;
  dateKey: string;
  window: TimeWindow;
  slots: LineupSlot[];
  lineupTouched: boolean;
  pickedSlotId: string | null;
  pick: AnchorOption | null;
  interests: string[];
  budget: BudgetPreference;
  transportation: string;
  maxTravelMinutes: number;
  areaMode: "anywhere" | "areas" | "near-me";
  neighbourhoods: string[];
  alcoholFree: boolean;
  newOnly: boolean;
  mustIncludeText: string;
  avoidText: string;
};

function readSession(today: string): Partial<SavedSession> | null {
  try {
    const raw = window.sessionStorage.getItem(BUILDER_SESSION_KEY);
    const value = raw ? (JSON.parse(raw) as Partial<SavedSession>) : null;

    return value && typeof value === "object" && value.date === today ? value : null;
  } catch {
    return null;
  }
}

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 50 && value.every((item) => typeof item === "string" && item.length <= 200);

const isKind = (value: unknown): value is StopKind =>
  value === "food" || value === "event" || value === "drinks";

export default function BuildOutingPage() {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStepRender = useRef(true);
  const requestedAnchorRef = useRef<string | null>(null);

  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [todayKey, setTodayKey] = useState("");
  const [nowMinutes, setNowMinutes] = useState(0);

  const [occasionId, setOccasionId] = useState<OccasionId | null>(null);
  const [partySize, setPartySize] = useState(2);
  const [dateKey, setDateKey] = useState("");
  const [timeWindow, setTimeWindow] = useState<TimeWindow>(DEFAULT_WINDOW);
  const [slots, setSlots] = useState<LineupSlot[]>(() => makeLineup(["food", "event", "drinks"]));
  const [lineupTouched, setLineupTouched] = useState(false);
  const slotsRef = useRef(slots);
  const pickRef = useRef<AnchorOption | null>(null);

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  const [pickedSlotId, setPickedSlotId] = useState<string | null>(null);
  const [pick, setPick] = useState<AnchorOption | null>(null);

  useEffect(() => {
    pickRef.current = pick;
  }, [pick]);
  const [lineupNotice, setLineupNotice] = useState("");
  const [profileInterests, setProfileInterests] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState<BudgetPreference>(defaultPreferences.budget);
  const [transportation, setTransportation] = useState("Transit");
  const [maxTravelMinutes, setMaxTravelMinutes] = useState(25);
  const [areaMode, setAreaMode] = useState<"anywhere" | "areas" | "near-me">("anywhere");
  // "Near me": rounded to ~100 m. Not kept in the builder session; it goes
  // only into this device's current draft, never into saved or shared outings.
  const [startPoint, setStartPoint] = useState<StartPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState("");
  const [neighbourhoods, setNeighbourhoods] = useState<string[]>([]);
  const [alcoholFree, setAlcoholFree] = useState(false);
  const [newOnly, setNewOnly] = useState(false);
  const [mustIncludeText, setMustIncludeText] = useState("");
  const [avoidText, setAvoidText] = useState("");

  const [sheet, setSheet] = useState<SheetName>(null);
  const [choosingSlotId, setChoosingSlotId] = useState<string | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [options, setOptions] = useState<AnchorOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState("");
  const [flowMessage, setFlowMessage] = useState("");

  /* Load profile defaults, a saved session, and a "plan around it" listing. */
  useEffect(() => {
    const today = getTodayInputValue();
    const preferences = loadPreferences();
    const requestedAnchor = new URLSearchParams(window.location.search).get("anchor");

    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only data (storage, URL, device) after the first render, so it matches the server HTML
    setTodayKey(today);
    setNowMinutes(getWinnipegNowMinutes());
    setDateKey(today);
    setProfileInterests(preferences.interests);
    setInterests(preferences.interests);
    setBudget(preferences.budget);
    setAlcoholFree(preferences.alcoholFree);
    if (preferences.neighbourhoods.length > 0) {
      setNeighbourhoods(preferences.neighbourhoods);
      setAreaMode("areas");
    }

    const saved = requestedAnchor ? null : readSession(today);

    if (saved) {
      const occasion = getOccasion(saved.occasionId);
      if (occasion) setOccasionId(occasion.id);
      if (typeof saved.step === "number" && Number.isInteger(saved.step) && saved.step >= 0 && saved.step < TOTAL_STEPS) setStep(saved.step);
      if (typeof saved.partySize === "number" && saved.partySize >= 1 && saved.partySize <= 12) setPartySize(saved.partySize);
      if (typeof saved.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(saved.dateKey) && saved.dateKey >= today) setDateKey(saved.dateKey);
      if (saved.window && typeof saved.window.start === "number" && typeof saved.window.end === "number") {
        setTimeWindow(clampWindow(saved.window, "end"));
      }
      if (Array.isArray(saved.slots) && saved.slots.length >= 1 && saved.slots.length <= MAX_STOPS && saved.slots.every((slot) => slot && typeof slot.id === "string" && isKind(slot.kind))) {
        setSlots(saved.slots);
      }
      if (typeof saved.lineupTouched === "boolean") setLineupTouched(saved.lineupTouched);
      if (saved.pick && typeof saved.pick.key === "string" && typeof saved.pickedSlotId === "string") {
        setPick(saved.pick);
        setPickedSlotId(saved.pickedSlotId);
      }
      if (isStrings(saved.interests)) setInterests(saved.interests);
      if (["free", "under-40", "under-80", "flexible"].includes(String(saved.budget))) setBudget(saved.budget as BudgetPreference);
      if (transportationOptions.some((option) => option.value === saved.transportation)) setTransportation(saved.transportation as string);
      if (typeof saved.maxTravelMinutes === "number" && maxTravelOptions.includes(saved.maxTravelMinutes)) setMaxTravelMinutes(saved.maxTravelMinutes);
      if (saved.areaMode === "anywhere" || saved.areaMode === "areas") setAreaMode(saved.areaMode);
      // "near-me" isn't restored: the location is never stored, so ask again.
      if (isStrings(saved.neighbourhoods)) setNeighbourhoods(saved.neighbourhoods);
      if (typeof saved.alcoholFree === "boolean") setAlcoholFree(saved.alcoholFree);
      if (typeof saved.newOnly === "boolean") setNewOnly(saved.newOnly);
      if (typeof saved.mustIncludeText === "string") setMustIncludeText(saved.mustIncludeText.slice(0, 200));
      if (typeof saved.avoidText === "string") setAvoidText(saved.avoidText.slice(0, 200));
      if (occasion) setFlowMessage("Welcome back. Your plan is where you left it.");
    }

    if (requestedAnchor) {
      requestedAnchorRef.current = requestedAnchor;
    }

    setReady(true);
  }, []);

  /* Hide the app header and tabs: building is a focused task. */
  useEffect(() => {
    document.body.classList.add("venture-builder-route");

    return () => document.body.classList.remove("venture-builder-route");
  }, []);

  /* Keep progress for this tab, so Back from results or a reload resumes. */
  useEffect(() => {
    if (!ready) return;

    const session: SavedSession = {
      date: todayKey, step, occasionId, partySize, dateKey, window: timeWindow, slots,
      lineupTouched, pickedSlotId, pick, interests, budget, transportation, maxTravelMinutes,
      areaMode, neighbourhoods, alcoholFree, newOnly, mustIncludeText, avoidText
    };

    try {
      window.sessionStorage.setItem(BUILDER_SESSION_KEY, JSON.stringify(session));
    } catch {
      /* Planning still works when storage is blocked. */
    }
  }, [ready, todayKey, step, occasionId, partySize, dateKey, timeWindow, slots, lineupTouched,
    pickedSlotId, pick, interests, budget, transportation, maxTravelMinutes, areaMode,
    neighbourhoods, alcoholFree, newOnly, mustIncludeText, avoidText]);

  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }

    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  /* Places and events you can pick for a stop (events depend on the day). */
  useEffect(() => {
    if (!dateKey) return;

    const controller = new AbortController();

    async function load() {
      setOptionsLoading(true);
      setOptionsError("");

      try {
        const response = await fetchWithTimeout(
          `/api/outings/options?${new URLSearchParams({ date: dateKey, limit: "120" })}`,
          { cache: "no-store", signal: controller.signal }
        );
        const result = (await response.json()) as { options?: AnchorOption[]; error?: string };

        if (!response.ok || !result.options) {
          throw new Error(result.error || "Venture couldn't load places right now.");
        }

        setOptions(result.options);

        /* A picked event belongs to one day: drop it when the day changes. */
        const current = pickRef.current;
        if (current?.type === "event" && !result.options.some((option) => option.key === current.key)) {
          setPick(null);
          setPickedSlotId(null);
          setLineupNotice(`${current.name} isn't on ${formatDayLabel(dateKey)}, so Venture will pick that stop.`);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setOptionsError(error instanceof Error ? error.message : "Venture couldn't load places right now.");
      } finally {
        setOptionsLoading(false);
      }
    }

    void load();

    return () => controller.abort();
  }, [dateKey]);

  /* "Plan around it" from a listing: put it in the lineup once it loads. */
  useEffect(() => {
    const requested = requestedAnchorRef.current;

    if (!requested || optionsLoading || options.length === 0) return;

    requestedAnchorRef.current = null;
    const option = options.find((item) => item.key === requested);

    if (!option) {
      setLineupNotice("That listing isn't available on this day. Pick another day, or choose a different stop.");
      return;
    }

    const current = slotsRef.current;
    const existing = current.find((slot) => slot.kind === option.kind);

    setLineupTouched(true);
    if (existing) {
      setPickedSlotId(existing.id);
    } else {
      const added = { id: `${option.kind}-anchor`, kind: option.kind };
      setSlots([...current, added].slice(-MAX_STOPS));
      setPickedSlotId(added.id);
    }
    setPick(option);
    setFlowMessage(`Planning around ${option.name}.`);
  }, [options, optionsLoading]);

  const occasion = getOccasion(occasionId);
  const days = useMemo(() => (todayKey ? getDayOptions(todayKey) : []), [todayKey]);
  const availableInterests = useMemo(
    () => Array.from(new Set([...standardInterestOptions, ...profileInterests])),
    [profileInterests]
  );
  const startPassed = dateKey === todayKey && timeWindow.start <= nowMinutes;
  const transportLabel =
    transportationOptions.find((option) => option.value === transportation)?.label ?? transportation;

  const canContinue =
    step === 0
      ? occasion !== null
      : step === 1
        ? Boolean(dateKey) && !startPassed
        : step === 2
          ? slots.length > 0
          : true;

  const recap = [
    occasion ? (occasion.fixedPartySize === null ? `${occasion.title} · ${partySize}` : occasion.title) : null,
    step >= 1 && dateKey ? `${formatDayLabel(dateKey)} · ${formatClock(timeWindow.start)}` : null,
    step >= 2 ? `${slots.length} ${slots.length === 1 ? "stop" : "stops"}` : null,
    step >= 3 ? getBudgetLabel(budget).toLowerCase() : null
  ]
    .filter(Boolean)
    .join(" · ");

  const moreSummary = [
    alcoholFree ? "Alcohol-free" : null,
    newOnly ? "New places only" : null,
    mustIncludeText.trim() ? `Must include: ${mustIncludeText.trim()}` : null,
    avoidText.trim() ? `Avoid: ${avoidText.trim()}` : null
  ]
    .filter(Boolean)
    .join(" · ") || "Alcohol-free, new places only, must include…";

  function selectOccasion(id: OccasionId) {
    const next = getOccasion(id);

    if (!next) return;

    setOccasionId(id);
    setPartySize((current) => partySizeFor(next, next.fixedPartySize === null && current < 2 ? 4 : current));

    if (!lineupTouched && !pick) {
      setSlots(makeLineup(next.defaultLineup.filter((kind) => !(alcoholFree && kind === "drinks"))));
    }
  }

  function changeTransportation(value: string) {
    setTransportation(value);
    setMaxTravelMinutes(travelMinutesFor(value));
  }

  function changeAlcoholFree(value: boolean) {
    setAlcoholFree(value);

    if (value) {
      setSlots((current) => {
        const kept = current.filter((slot) => slot.kind !== "drinks");
        return kept.length > 0 ? kept : makeLineup(["food"]);
      });
      if (pick?.kind === "drinks") {
        setPick(null);
        setPickedSlotId(null);
      }
    }
  }

  function addSlot(kind: StopKind) {
    setLineupTouched(true);
    setLineupNotice("");
    setSlots((current) =>
      current.length >= MAX_STOPS ? current : [...current, { id: `${kind}-${Date.now()}`, kind }]
    );
  }

  function removeSlot(slotId: string) {
    setLineupTouched(true);
    setSlots((current) => (current.length > 1 ? current.filter((slot) => slot.id !== slotId) : current));
  }

  function choosePlace(option: AnchorOption) {
    if (!choosingSlotId) return;

    setLineupTouched(true);
    setLineupNotice(
      pick && pickedSlotId !== choosingSlotId
        ? `Venture plans around one place at a time, so ${pick.name} is back to "Venture picks".`
        : ""
    );
    setPick(option);
    setPickedSlotId(choosingSlotId);
    setSheet(null);
    setChoosingSlotId(null);
    setPlaceQuery("");
  }

  const closeSheet = useCallback(() => {
    setSheet(null);
    setChoosingSlotId(null);
    setPlaceQuery("");
  }, []);

  /* "Near me": ask the browser once; keep the point in memory only. */
  function findNearMe() {
    setLocationNote("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationNote("This browser can't share your location. Pick areas instead.");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);

        const point = parseStartPoint({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });

        if (!point) {
          setLocationNote("You seem to be outside Winnipeg, so plans can't start from where you are. Pick areas instead.");
          return;
        }

        setStartPoint(point);
        setAreaMode("near-me");
      },
      (error) => {
        setLocating(false);

        if (isLocationDenied(error)) {
          forgetStoredLocation();
          setStartPoint(null);
          setAreaMode((current) => (current === "near-me" ? "anywhere" : current));
        }

        setLocationNote(
          error.code === error.PERMISSION_DENIED
            ? "Location is off for Venture. Allow it in your browser settings, or pick areas instead."
            : "Couldn't find where you are. Try again, or pick areas instead."
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  }

  function goForward() {
    setFlowMessage("");
    setLaunchError("");

    if (!canContinue) return;

    if (step === TOTAL_STEPS - 1) {
      launch();
      return;
    }

    setStep((current) => current + 1);
  }

  /* Close goes back to the page you opened the builder from (Home if none). */
  function closeBuilder(event: MouseEvent<HTMLAnchorElement>) {
    let target = "/";
    try {
      target = pickReturnPath(window.sessionStorage.getItem(RETURN_PATH_KEY));
    } catch {
      // Storage blocked: go Home.
    }
    if (target === "/") return;
    event.preventDefault();
    router.push(target);
  }

  function goBack() {
    if (step > 0) {
      setStep((current) => current - 1);
    }
  }

  function launch() {
    const startTime = toTimeValue(timeWindow.start);

    if (!occasion) {
      setStep(0);
      return;
    }

    if (!isFutureOuting(dateKey, startTime)) {
      setNowMinutes(getWinnipegNowMinutes());
      setLaunchError("That start time has passed. Pick a later time.");
      setStep(1);
      return;
    }

    const lineup = lineupToDraft(slots, pick ? pickedSlotId : null);
    const mustIncludeTerms = parsePreferenceTerms(mustIncludeText);
    const avoidTerms = parsePreferenceTerms(avoidText);
    const wantsNew = newOnly || textRequestsSomewhereNew(mustIncludeText, avoidText);
    const isSolo = occasion.planningMode === "solo";

    const draft: OutingDraft = {
      planningMode: occasion.planningMode,
      buildMethod: lineup.buildMethod,
      outingTypeId: occasion.outingTypeId,
      outingTypeTitle: occasion.outingTypeTitle,
      date: dateKey,
      startTime,
      duration: toDurationText(timeWindow.end - timeWindow.start),
      interests: Array.from(new Set([...interests, ...mustIncludeTerms])),
      neighbourhoods: areaMode === "areas" ? neighbourhoods : [],
      startPoint: areaMode === "near-me" ? startPoint : null,
      budget,
      transportation,
      alcoholFree,
      partySize: isSolo ? 1 : partySizeFor(occasion, partySize),
      maxTravelMinutes,
      mustIncludeTerms,
      avoidTerms,
      discoveryPreference: wantsNew ? "new-only" : "best",
      visitedListingKeys: getVisitedListingKeys(),
      visitedEventOccurrenceKeys: getVisitedEventOccurrenceKeys(),
      stopMix: lineup.stopMix,
      totalStops: lineup.totalStops,
      allowedKinds: lineup.allowedKinds,
      anchorListingKey: lineup.buildMethod === "anchor" ? pick?.key ?? null : null,
      anchorListingName: lineup.buildMethod === "anchor" ? pick?.name ?? null : null,
      soloVibe: occasion.soloVibe,
      soloPace: isSolo ? "balanced" : null,
      groupVibe: occasion.groupVibe,
      groupPriority: isSolo ? null : "everyone-happy",
      createdAt: new Date().toISOString()
    };

    try {
      writeOutingDraft(draft);
    } catch {
      setLaunchError("Your browser couldn't save this plan. Allow site storage, then try again.");
      return;
    }

    setLaunching(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => router.push("/build-outing/results"), reduced ? 220 : 350);
  }

  const copy = STEP_COPY[step];
  const choosingSlot = slots.find((slot) => slot.id === choosingSlotId) ?? null;

  return (
    <main className={styles.builder} data-step={step + 1}>
      <div className={styles.topBar}>
        <button type="button" className={styles.navButton} aria-label="Back" disabled={step === 0} onClick={goBack}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <span className={styles.topTitle}>Plan an outing</span>
        <Link
          href="/"
          className={styles.navButton}
          aria-label="Close"
          onClick={closeBuilder}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
      </div>

      <div
        className={styles.progress}
        role="progressbar"
        aria-label="Outing builder progress"
        aria-valuemin={1}
        aria-valuemax={TOTAL_STEPS}
        aria-valuenow={step + 1}
        aria-valuetext={`Step ${step + 1} of ${TOTAL_STEPS}: ${copy.title}`}
      >
        {Array.from({ length: TOTAL_STEPS }, (_, index) => (
          <span key={index} className={index <= step ? styles.progressOn : ""} />
        ))}
      </div>

      <header className={styles.heading}>
        <h1 ref={headingRef} tabIndex={-1}>{copy.title}</h1>
        <p>{copy.lead}</p>
        {flowMessage ? <p className={styles.flowMessage} role="status">{flowMessage}</p> : null}
      </header>

      <div className={styles.body} key={step}>
        {!ready ? null : step === 0 ? (
          <OccasionStep
            occasionId={occasionId}
            partySize={partySize}
            onSelect={selectOccasion}
            onPartySize={(next) => setPartySize(Math.min(12, Math.max(2, next)))}
          />
        ) : step === 1 ? (
          <WhenStep
            dateKey={dateKey}
            days={days}
            todayKey={todayKey}
            window={timeWindow}
            nowMinutes={nowMinutes}
            onDate={(key) => {
              setDateKey(key);
              setNowMinutes(getWinnipegNowMinutes());
            }}
            onWindow={setTimeWindow}
          />
        ) : step === 2 ? (
          <LineupStep
            slots={slots}
            pickedSlotId={pickedSlotId}
            pick={pick}
            alcoholFree={alcoholFree}
            interests={interests}
            availableInterests={availableInterests}
            notice={lineupNotice}
            onChoose={(slotId) => {
              setChoosingSlotId(slotId);
              setSheet("place");
            }}
            onRemovePick={() => {
              setPick(null);
              setPickedSlotId(null);
              setLineupNotice("");
            }}
            onRemoveSlot={removeSlot}
            onAddSlot={addSlot}
            onToggleInterest={(value) => setInterests((current) => toggleValue(current, value))}
          />
        ) : (
          <BudgetStep
            budget={budget}
            transportation={transportation}
            maxTravelMinutes={maxTravelMinutes}
            neighbourhoods={neighbourhoods}
            areaMode={areaMode}
            locating={locating}
            locationNote={locationNote}
            moreSummary={moreSummary}
            onBudget={setBudget}
            onTransportation={changeTransportation}
            onAnywhere={() => {
              setAreaMode("anywhere");
              setLocationNote("");
            }}
            onNearMe={findNearMe}
            onOpenAreas={() => setSheet("areas")}
            onOpenMore={() => setSheet("more")}
          />
        )}
      </div>

      <div className={styles.footer}>
        {launchError ? <p className={styles.warning} role="alert">{launchError}</p> : null}
        {recap ? <p className={styles.recap}>{recap}</p> : null}
        <button type="button" className={styles.primary} disabled={!canContinue || launching} onClick={goForward}>
          {launching ? "Building your outing…" : step === TOTAL_STEPS - 1 ? "Build my outing" : "Continue"}
        </button>
      </div>

      {sheet === "place" && choosingSlot ? (
        <Sheet title={`Choose ${stopKindDetails[choosingSlot.kind].label.toLowerCase() === "event" ? "an event" : stopKindDetails[choosingSlot.kind].label.toLowerCase()}`} onClose={closeSheet}>
          <PlacePicker
            kind={choosingSlot.kind}
            options={options}
            loading={optionsLoading}
            error={optionsError}
            query={placeQuery}
            dayLabel={formatDayLabel(dateKey)}
            onQuery={setPlaceQuery}
            onPick={choosePlace}
          />
        </Sheet>
      ) : null}

      {sheet === "areas" ? (
        <Sheet
          title="Pick areas"
          onClose={() => {
            setAreaMode(neighbourhoods.length > 0 ? "areas" : "anywhere");
            closeSheet();
          }}
        >
          <AreaPicker
            selected={neighbourhoods}
            query={placeQuery}
            onQuery={setPlaceQuery}
            onToggle={(value) => setNeighbourhoods((current) => toggleValue(current, value))}
            onClear={() => setNeighbourhoods([])}
          />
        </Sheet>
      ) : null}

      {sheet === "more" ? (
        <Sheet title="More options" onClose={closeSheet}>
          <MoreOptions
            alcoholFree={alcoholFree}
            newOnly={newOnly}
            maxTravelMinutes={maxTravelMinutes}
            transportationLabel={transportLabel}
            mustIncludeText={mustIncludeText}
            avoidText={avoidText}
            onAlcoholFree={changeAlcoholFree}
            onNewOnly={setNewOnly}
            onMaxTravel={setMaxTravelMinutes}
            onMustInclude={setMustIncludeText}
            onAvoid={setAvoidText}
          />
        </Sheet>
      ) : null}

      <OutingResultTransition active={launching} />
    </main>
  );
}

