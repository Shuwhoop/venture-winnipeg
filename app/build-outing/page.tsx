"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties
} from "react";

import { OutingResultTransition } from "@/components/outing-result-transition";

import {
  BuilderStepContent
} from "./builder-step-content";

import {
  TOTAL_STEPS,
  BUILDER_SESSION_KEY,
  STEP_VISUALS,
  soloVibes,
  groupVibes,
  groupPriorities,
  standardInterestOptions,
  durationOptions,
  getTodayInputValue,
  isFutureOuting,
  toggleValue,
  parsePreferenceTerms,
  getMixTotal,
  textRequestsSomewhereNew,
  getStepContent,
  type PlanningMode,
  type BuildMethod,
  type StopKind,
  type DiscoveryPreference,
  type StopMix,
  type SoloVibe,
  type SoloPace,
  type GroupVibe,
  type GroupPriority,
  type AnchorOption,
  type OutingDraft
} from "./builder-model";

import {
  OUTING_DRAFT_KEY
} from "@/lib/outings/outing-draft";

import styles from "./build-outing-experience.module.css";

import {
  defaultPreferences,
  loadPreferences,
  type BudgetPreference,
  type VenturePreferences
} from "@/lib/profile-preferences";

import {
  getVisitedEventOccurrenceKeys,
  getVisitedListingKeys
} from "@/lib/visit-history";

export default function BuildOutingPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStepRender = useRef(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [flowMessage, setFlowMessage] = useState("");
  const [launchError, setLaunchError] = useState("");
  const [reviewReturn, setReviewReturn] = useState(false);
  const [
    currentStep,
    setCurrentStep
  ] = useState(0);

  const [
    isLaunchingResults,
    setIsLaunchingResults
  ] = useState(false);

  const [
    planningMode,
    setPlanningMode
  ] =
    useState<PlanningMode | null>(
      null
    );

  const [
    buildMethod,
    setBuildMethod
  ] =
    useState<BuildMethod | null>(
      null
    );

  const [
    profilePreferences,
    setProfilePreferences
  ] =
    useState<VenturePreferences>(
      defaultPreferences
    );

  const [
    selectedInterests,
    setSelectedInterests
  ] = useState<string[]>(
    defaultPreferences.interests
  );

  const [
    selectedNeighbourhoods,
    setSelectedNeighbourhoods
  ] = useState<string[]>(
    defaultPreferences.neighbourhoods
  );

  const [
    budget,
    setBudget
  ] = useState<BudgetPreference>(
    defaultPreferences.budget
  );

  const [
    alcoholFree,
    setAlcoholFree
  ] = useState(
    defaultPreferences.alcoholFree
  );

  const [
    outingDate,
    setOutingDate
  ] = useState("");

  const [
    startTime,
    setStartTime
  ] = useState("18:00");

  const [
    duration,
    setDuration
  ] = useState("3 hours");

  const [
    transportation,
    setTransportation
  ] = useState("Transit");

  const [
    partySize,
    setPartySize
  ] = useState(2);

  const [
    maxTravelMinutes,
    setMaxTravelMinutes
  ] = useState(20);

  const [
    mustIncludeText,
    setMustIncludeText
  ] = useState("");

  const [
    avoidText,
    setAvoidText
  ] = useState("");

  const [
    discoveryPreference,
    setDiscoveryPreference
  ] = useState<DiscoveryPreference>("best");

  const [
    stopMix,
    setStopMix
  ] = useState<StopMix>({
    food: 1,
    events: 1,
    drinks: 1
  });

  const [
    totalStops,
    setTotalStops
  ] = useState(3);

  const [
    allowedKinds,
    setAllowedKinds
  ] = useState<StopKind[]>([
    "food",
    "event",
    "drinks"
  ]);

  const [
    soloVibe,
    setSoloVibe
  ] =
    useState<SoloVibe | null>(
      null
    );

  const [
    soloPace,
    setSoloPace
  ] =
    useState<SoloPace | null>(
      "balanced"
    );

  const [
    groupVibe,
    setGroupVibe
  ] =
    useState<GroupVibe | null>(
      null
    );

  const [
    groupPriority,
    setGroupPriority
  ] =
    useState<GroupPriority | null>(
      "everyone-happy"
    );

  const [
    anchorOptions,
    setAnchorOptions
  ] = useState<AnchorOption[]>(
    []
  );

  const [
    anchorListingKey,
    setAnchorListingKey
  ] = useState<string | null>(
    null
  );

  const [
    anchorLoading,
    setAnchorLoading
  ] = useState(false);

  const [
    anchorError,
    setAnchorError
  ] = useState("");

  const [
    anchorQuery,
    setAnchorQuery
  ] = useState("");

  const [
    anchorKindFilter,
    setAnchorKindFilter
  ] = useState<
    StopKind | "all"
  >("all");

  useEffect(() => {
    const loadedPreferences =
      loadPreferences();

    setProfilePreferences(
      loadedPreferences
    );

    setSelectedInterests(
      loadedPreferences.interests
    );

    setSelectedNeighbourhoods(
      loadedPreferences.neighbourhoods
    );

    setBudget(
      loadedPreferences.budget
    );

    setAlcoholFree(
      loadedPreferences.alcoholFree
    );

    setOutingDate(
      getTodayInputValue()
    );

    const requestedAnchor =
      new URLSearchParams(
        window.location.search
      ).get("anchor");

    if (requestedAnchor) {
      setBuildMethod("anchor");
      setAnchorListingKey(
        requestedAnchor
      );
    }

    if (!requestedAnchor) {
      try {
        const raw = window.sessionStorage.getItem(BUILDER_SESSION_KEY);
        const draft = raw ? JSON.parse(raw) as Record<string, unknown> : null;
        const strings = (value: unknown): value is string[] =>
          Array.isArray(value) && value.length <= 50 && value.every(item => typeof item === "string" && item.length <= 200);
        if (draft && typeof draft === "object" && draft.date === getTodayInputValue()) {
          if (draft.planningMode === "solo" || draft.planningMode === "group") setPlanningMode(draft.planningMode);
          if (draft.buildMethod === "surprise" || draft.buildMethod === "mix" || draft.buildMethod === "anchor") setBuildMethod(draft.buildMethod);
          if (typeof draft.currentStep === "number" && Number.isInteger(draft.currentStep) && draft.currentStep >= 0 && draft.currentStep < TOTAL_STEPS) setCurrentStep(draft.currentStep);
          if (typeof draft.reviewReturn === "boolean") setReviewReturn(draft.reviewReturn);
          if (strings(draft.interests)) setSelectedInterests(draft.interests);
          if (strings(draft.neighbourhoods)) setSelectedNeighbourhoods(draft.neighbourhoods);
          if (typeof draft.outingDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(draft.outingDate)) setOutingDate(draft.outingDate);
          if (typeof draft.startTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(draft.startTime)) setStartTime(draft.startTime);
          if (typeof draft.duration === "string" && durationOptions.includes(draft.duration)) setDuration(draft.duration);
          if (["free", "under-40", "under-80", "flexible"].includes(String(draft.budget))) setBudget(draft.budget as BudgetPreference);
          if (typeof draft.alcoholFree === "boolean") setAlcoholFree(draft.alcoholFree);
          if (typeof draft.transportation === "string" && ["Walking", "Transit", "Driving", "Rideshare"].includes(draft.transportation)) setTransportation(draft.transportation);
          if (typeof draft.partySize === "number" && Number.isInteger(draft.partySize) && draft.partySize >= 2 && draft.partySize <= 20) setPartySize(draft.partySize);
          if (typeof draft.maxTravelMinutes === "number" && [10,20,35,60].includes(draft.maxTravelMinutes)) setMaxTravelMinutes(draft.maxTravelMinutes);
          if (typeof draft.totalStops === "number" && Number.isInteger(draft.totalStops) && draft.totalStops >= 1 && draft.totalStops <= 5) setTotalStops(draft.totalStops);
          if (strings(draft.allowedKinds) && draft.allowedKinds.every(kind => ["food","event","drinks"].includes(kind))) setAllowedKinds(draft.allowedKinds as StopKind[]);
          if (draft.stopMix && typeof draft.stopMix === "object") {
            const mix = draft.stopMix as StopMix;
            if ([mix.food, mix.events, mix.drinks].every(n => Number.isInteger(n) && n >= 0) && getMixTotal(mix) <= 5) setStopMix(mix);
          }
          if (typeof draft.soloVibe === "string" && soloVibes.some(option => option.id === draft.soloVibe)) setSoloVibe(draft.soloVibe as SoloVibe);
          if (typeof draft.soloPace === "string" && ["relaxed","balanced","packed"].includes(draft.soloPace)) setSoloPace(draft.soloPace as SoloPace);
          if (typeof draft.groupVibe === "string" && groupVibes.some(option => option.id === draft.groupVibe)) setGroupVibe(draft.groupVibe as GroupVibe);
          if (typeof draft.groupPriority === "string" && groupPriorities.some(option => option.id === draft.groupPriority)) setGroupPriority(draft.groupPriority as GroupPriority);
          if (typeof draft.mustIncludeText === "string") setMustIncludeText(draft.mustIncludeText.slice(0,500));
          if (typeof draft.avoidText === "string") setAvoidText(draft.avoidText.slice(0,500));
          if (["best","new-only","mix"].includes(String(draft.discoveryPreference))) setDiscoveryPreference(draft.discoveryPreference as DiscoveryPreference);
          if (typeof draft.anchorListingKey === "string") setAnchorListingKey(draft.anchorListingKey);
          if (draft.planningMode === "solo" || draft.planningMode === "group") {
            setFlowMessage("Welcome back. Your plan is right where you left it.");
          }
        }
      } catch { /* A damaged or unavailable session must not block planning. */ }
    }
    setSessionReady(true);
  }, []);

  useEffect(() => {
    if (
      buildMethod !==
        "anchor" ||
      !outingDate
    ) {
      return;
    }

    const controller =
      new AbortController();

    async function loadOptions() {
      setAnchorLoading(true);
      setAnchorError("");

      try {
        const parameters =
          new URLSearchParams({
            date:
              outingDate,
            limit: "120"
          });

        const response =
          await fetch(
            `/api/outings/options?${parameters.toString()}`,
            {
              cache:
                "no-store",
              signal:
                controller.signal
            }
          );

        const result =
          (await response.json()) as {
            options?:
              AnchorOption[];
            error?: string;
          };

        if (
          !response.ok ||
          !result.options
        ) {
          throw new Error(
            result.error ||
              "Venture could not load published listings."
          );
        }

        setAnchorOptions(
          result.options
        );

        const queryAnchor =
          new URLSearchParams(
            window.location.search
          ).get("anchor");

        if (
          queryAnchor &&
          result.options.some(
            (option) =>
              option.key ===
              queryAnchor
          )
        ) {
          setAnchorListingKey(
            queryAnchor
          );
        }
      } catch (error) {
        if (
          error instanceof
            DOMException &&
          error.name ===
            "AbortError"
        ) {
          return;
        }

        setAnchorError(
          error instanceof Error
            ? error.message
            : "Venture could not load published listings."
        );
      } finally {
        setAnchorLoading(false);
      }
    }

    void loadOptions();

    return () => {
      controller.abort();
    };
  }, [
    buildMethod,
    outingDate
  ]);

  useEffect(() => {
    if (!alcoholFree) {
      return;
    }

    setStopMix(
      (current) => ({
        ...current,
        drinks: 0
      })
    );

    setAllowedKinds(
      (current) =>
        current.filter(
          (kind) =>
            kind !== "drinks"
        )
    );
  }, [alcoholFree]);

  useEffect(() => {
    if (
      groupPriority ===
      "minimal-travel"
    ) {
      setMaxTravelMinutes(
        (current) =>
          Math.min(
            current,
            10
          )
      );
    }

    if (
      groupPriority ===
      "budget-friendly" &&
      budget === "flexible"
    ) {
      setBudget("under-40");
    }
  }, [
    budget,
    groupPriority
  ]);

  const availableInterests =
    useMemo(
      () =>
        Array.from(
          new Set([
            ...standardInterestOptions,
            ...profilePreferences.interests
          ])
        ),
      [
        profilePreferences.interests
      ]
    );

  const mustIncludeTerms =
    useMemo(
      () =>
        parsePreferenceTerms(
          mustIncludeText
        ),
      [mustIncludeText]
    );

  const avoidTerms =
    useMemo(
      () =>
        parsePreferenceTerms(
          avoidText
        ),
      [avoidText]
    );

  const effectiveDiscoveryPreference =
    useMemo(
      () =>
        textRequestsSomewhereNew(
          mustIncludeText,
          avoidText
        )
          ? "new-only" as const
          : discoveryPreference,
      [
        avoidText,
        discoveryPreference,
        mustIncludeText
      ]
    );

  const selectedAnchor =
    useMemo(
      () =>
        anchorOptions.find(
          (option) =>
            option.key ===
            anchorListingKey
        ) ?? null,
      [
        anchorListingKey,
        anchorOptions
      ]
    );

  const filteredAnchorOptions =
    useMemo(
      () => {
        const query =
          anchorQuery
            .trim()
            .toLowerCase();

        return anchorOptions
          .filter(
            (option) =>
              anchorKindFilter ===
                "all" ||
              option.kind ===
                anchorKindFilter
          )
          .filter(
            (option) =>
              !query ||
              [
                option.name,
                option.category,
                option.subtitle,
                option.neighbourhood
              ]
                .join(" ")
                .toLowerCase()
                .includes(query)
          )
          .slice(0, 30);
      },
      [
        anchorKindFilter,
        anchorOptions,
        anchorQuery
      ]
    );

  const selectedSoloExperience =
    useMemo(
      () =>
        soloVibes.find(
          (option) =>
            option.id ===
            soloVibe
        ) ?? null,
      [soloVibe]
    );


  useEffect(() => {
    if (!sessionReady) return;
    try {
      window.sessionStorage.setItem(BUILDER_SESSION_KEY, JSON.stringify({
        date: getTodayInputValue(), currentStep, planningMode, buildMethod, reviewReturn,
        interests: selectedInterests, neighbourhoods: selectedNeighbourhoods,
        budget, alcoholFree, outingDate, startTime, duration, transportation,
        partySize, maxTravelMinutes, mustIncludeText, avoidText, discoveryPreference,
        stopMix, totalStops, allowedKinds, soloVibe, soloPace, groupVibe,
        groupPriority, anchorListingKey
      }));
    } catch { /* Planning remains available when browser storage is restricted. */ }
  }, [sessionReady, currentStep, planningMode, buildMethod, reviewReturn, selectedInterests,
    selectedNeighbourhoods, budget, alcoholFree, outingDate, startTime, duration,
    transportation, partySize, maxTravelMinutes, mustIncludeText, avoidText,
    discoveryPreference, stopMix, totalStops, allowedKinds, soloVibe, soloPace,
    groupVibe, groupPriority, anchorListingKey]);

  useEffect(() => {
    if (firstStepRender.current) { firstStepRender.current = false; return; }
    headingRef.current?.focus({ preventScroll: true });
  }, [currentStep]);

  function editReviewStep(step: number) {
    setReviewReturn(step !== 0 && step !== 1);
    setCurrentStep(step);
    setLaunchError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const selectedGroupExperience =
    useMemo(
      () =>
        groupVibes.find(
          (option) =>
            option.id ===
            groupVibe
        ) ?? null,
      [groupVibe]
    );

  const selectedExperience =
    planningMode === "solo"
      ? selectedSoloExperience
      : selectedGroupExperience;

  const content =
    getStepContent(
      currentStep,
      planningMode,
      buildMethod
    );

  const stepVisual =
    STEP_VISUALS[currentStep];

  const progress =
    ((currentStep + 1) /
      TOTAL_STEPS) *
    100;

  const additionalStopLimit =
    buildMethod === "anchor"
      ? 4
      : 5;

  const canContinue =
    currentStep === 0
      ? planningMode !== null
      : currentStep === 1
        ? buildMethod !== null
        : currentStep === 2
          ? Boolean(
              isFutureOuting(outingDate, startTime) &&
              startTime &&
              duration
            )
          : currentStep === 3
            ? buildMethod ===
              "mix"
              ? getMixTotal(
                  stopMix
                ) > 0
              : buildMethod ===
                  "anchor"
                ? selectedAnchor !==
                  null
                : totalStops > 0 &&
                  allowedKinds.length >
                    0
            : currentStep === 4
              ? planningMode ===
                "solo"
                ? Boolean(
                    soloVibe &&
                    soloPace
                  )
                : Boolean(
                    groupVibe &&
                    groupPriority &&
                    partySize >= 2
                  )
              : true;

  function updateMix(
    key: keyof StopMix,
    nextValue: number
  ) {
    setStopMix(
      (current) => {
        const currentTotal =
          getMixTotal(current);

        const difference =
          nextValue -
          current[key];

        if (
          difference > 0 &&
          currentTotal >=
            additionalStopLimit
        ) {
          return current;
        }

        const availableIncrease =
          Math.max(
            0,
            additionalStopLimit -
              currentTotal
          );

        const safeValue =
          difference > 0
            ? current[key] +
              Math.min(
                difference,
                availableIncrease
              )
            : Math.max(
                0,
                nextValue
              );

        return {
          ...current,
          [key]:
            safeValue
        };
      }
    );
  }

  function toggleAllowedKind(
    kind: StopKind
  ) {
    if (
      kind === "drinks" &&
      alcoholFree
    ) {
      return;
    }

    setAllowedKinds(
      (current) =>
        current.includes(kind)
          ? current.filter(
              (currentKind) =>
                currentKind !== kind
            )
          : [
              ...current,
              kind
            ]
    );
  }

  function goForward() {
    setLaunchError("");
    setFlowMessage("");
    if (!canContinue) {
      return;
    }

    if (
      currentStep ===
      TOTAL_STEPS - 1
    ) {
      handlePrepareOuting();
      return;
    }

    if (reviewReturn) {
      setCurrentStep(TOTAL_STEPS - 1);
      setReviewReturn(false);
    } else {
      setCurrentStep(current => current + 1);
    }

    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
    });
  }

  function goBack() {
    if (currentStep === 0) {
      return;
    }

    setCurrentStep(
      (current) =>
        current - 1
    );

    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
    });
  }

  function resetInterests() {
    setSelectedInterests(
      profilePreferences.interests
    );
  }

  function handlePrepareOuting() {
    if (!isFutureOuting(outingDate, startTime)) {
      setLaunchError("Choose a start time that is still ahead of you. Times are in Winnipeg.");
      setCurrentStep(2);
      setReviewReturn(true);
      return;
    }
    if (
      !planningMode ||
      !buildMethod ||
      !selectedExperience ||
      !outingDate ||
      !startTime
    ) {
      return;
    }

    const draft: OutingDraft = {
      planningMode,
      buildMethod,

      outingTypeId:
        selectedExperience.outingTypeId,

      outingTypeTitle:
        selectedExperience.outingTypeTitle,

      date:
        outingDate,
      startTime,
      duration,

      interests:
        Array.from(
          new Set([
            ...selectedInterests,
            ...mustIncludeTerms
          ])
        ),

      neighbourhoods:
        selectedNeighbourhoods,

      budget,
      transportation,
      alcoholFree,

      partySize:
        planningMode === "solo"
          ? 1
          : partySize,

      maxTravelMinutes,
      mustIncludeTerms,
      avoidTerms,
      discoveryPreference:
        effectiveDiscoveryPreference,
      visitedListingKeys:
        getVisitedListingKeys(),
      visitedEventOccurrenceKeys:
        getVisitedEventOccurrenceKeys(),
      stopMix,
      totalStops,
      allowedKinds,

      anchorListingKey:
        selectedAnchor?.key ??
        null,

      anchorListingName:
        selectedAnchor?.name ??
        null,

      soloVibe:
        planningMode === "solo"
          ? soloVibe
          : null,

      soloPace:
        planningMode === "solo"
          ? soloPace
          : null,

      groupVibe:
        planningMode === "group"
          ? groupVibe
          : null,

      groupPriority:
        planningMode === "group"
          ? groupPriority
          : null,

      createdAt:
        new Date().toISOString()
    };

    try {
      window.localStorage.setItem(OUTING_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      setLaunchError("Your browser could not save this plan. Allow site storage, then try again. Your choices are still here.");
      return;
    }

    setIsLaunchingResults(true);

    const prefersReducedMotion =
      window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

    window.setTimeout(
      () => {
        window.location.assign(
          "/build-outing/results"
        );
      },
      prefersReducedMotion
        ? 220
        : 350
    );
  }

  return (
    <main
      className={`outing-wizard outing-wizard-v3 ${styles.wizardV4}`}
      data-step={currentStep}
      style={{
        "--outing-accent": stepVisual.accent,
        "--outing-soft": stepVisual.soft
      } as CSSProperties}
    >
      {flowMessage ? <p className="outing-flow-message" role="status">{flowMessage}</p> : null}
      <div className="outing-wizard-progress" role="progressbar" aria-label="Outing builder progress"
        aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={currentStep + 1}
        aria-valuetext={"Step " + (currentStep + 1) + " of " + TOTAL_STEPS + ": " + content.title}>
        <div>
          <span>
            STEP {currentStep + 1} OF{" "}
            {TOTAL_STEPS}
          </span>

          <strong>
            {Math.round(progress)}%
          </strong>
        </div>

        <div className="outing-wizard-progress-track">
          <span
            style={{
              width: `${progress}%`
            }}
          />
        </div>
      </div>

      <details className="outing-restart">
        <summary>Start a new plan</summary>
        <p>This clears the current setup in this tab. Saved outings stay in My saves.</p>
        <button type="button" onClick={() => {
          try { window.sessionStorage.removeItem(BUILDER_SESSION_KEY); }
          catch { setLaunchError("This browser could not reset the plan. Try reloading the page."); return; }
          window.location.assign("/build-outing");
        }}>Clear setup and start again</button>
      </details>
      <section className="outing-wizard-screen">
        <header className="outing-wizard-heading">
          <div className={styles.stepBadge}>
            <span aria-hidden="true">
              {stepVisual.icon}
            </span>

            <small>
              {stepVisual.label}
            </small>
          </div>

          <span>
            {content.eyebrow}
          </span>

          <h1 ref={headingRef} tabIndex={-1}>
            {content.title}
          </h1>

          <p>
            {content.description}
          </p>

          <div
            className={styles.stepDots}
            aria-label={`Step ${currentStep + 1} of ${TOTAL_STEPS}`}
          >
            {Array.from({
              length: TOTAL_STEPS
            }).map((_, index) => (
              <i
                key={index}
                className={
                  index <= currentStep
                    ? styles.completeDot
                    : ""
                }
              />
            ))}
          </div>
        </header>

        <div
          className="outing-wizard-content"
          key={currentStep}
        >
          <BuilderStepContent
            currentStep={currentStep}
            state={{
              planningMode,
              buildMethod,
              outingDate,
              startTime,
              duration,
              totalStops,
              allowedKinds,
              stopMix,
              alcoholFree,
              anchorQuery,
              anchorKindFilter,
              anchorLoading,
              anchorError,
              anchorListingKey,
              soloVibe,
              soloPace,
              groupVibe,
              groupPriority,
              partySize,
              selectedInterests,
              discoveryPreference,
              mustIncludeText,
              avoidText,
              budget,
              selectedNeighbourhoods,
              transportation,
              maxTravelMinutes
            }}
            derived={{
              filteredAnchorOptions,
              selectedAnchor,
              profileDisplayName:
                profilePreferences.displayName,
              availableInterests,
              effectiveDiscoveryPreference,
              mustIncludeTerms,
              avoidTerms,
              selectedExperienceTitle:
                selectedExperience?.outingTypeTitle ?? null
            }}
            actions={{
              selectPlanningMode: (mode) => {
                setPlanningMode(mode);
                if (mode === "solo") {
                  setPartySize(1);
                } else {
                  setPartySize((current) =>
                    Math.max(current, 2)
                  );
                }
              },
              selectBuildMethod: (method) => {
                setBuildMethod(method);
                if (method === "anchor") {
                  setStopMix({
                    food: 1,
                    events: 0,
                    drinks: 1
                  });
                }
              },
              setOutingDate,
              setStartTime,
              setDuration,
              changeTotalStops: (difference) =>
                setTotalStops((current) =>
                  Math.min(
                    5,
                    Math.max(
                      1,
                      current + difference
                    )
                  )
                ),
              toggleAllowedKind,
              updateMix,
              setAnchorQuery,
              setAnchorKindFilter,
              setAnchorListingKey,
              setSoloVibe,
              setSoloPace,
              changePartySize: (difference) =>
                setPartySize((current) =>
                  Math.min(
                    12,
                    Math.max(
                      2,
                      current + difference
                    )
                  )
                ),
              selectGroupVibe: (value) => {
                setGroupVibe(value);
                if (
                  value === "date-night" &&
                  partySize > 2
                ) {
                  setPartySize(2);
                }
              },
              setGroupPriority,
              resetInterests,
              toggleInterest: (value) =>
                setSelectedInterests((current) =>
                  toggleValue(current, value)
                ),
              setDiscoveryPreference,
              setMustIncludeText,
              setAvoidText,
              setBudget,
              toggleNeighbourhood: (value) =>
                setSelectedNeighbourhoods((current) =>
                  toggleValue(current, value)
                ),
              setTransportation,
              setMaxTravelMinutes,
              setAlcoholFree,
              editReviewStep
            }}
          />
        </div>
      </section>

      {launchError ? <p className="outing-flow-error" role="alert">{launchError}</p> : null}
      <div className="outing-wizard-actions">
        {currentStep > 0 ? (
          <button
            type="button"
            className="outing-wizard-back"
            onClick={goBack}
          >
            ← Back
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          className="outing-wizard-next"
          disabled={
            !canContinue ||
            isLaunchingResults
          }
          onClick={goForward}
        >
          {isLaunchingResults
            ? "Building your route"
            : currentStep ===
                TOTAL_STEPS - 1
              ? "Create my outing"
              : reviewReturn ? "Back to review" : currentStep === 5 ? "Continue · interests optional" : "Continue"}

          <span aria-hidden="true">
            →
          </span>
        </button>
      </div>

      <OutingResultTransition
        active={isLaunchingResults}
      />
    </main>
  );
}
