"use client";

import { fetchWithTimeout } from "@/lib/request-timeout";

import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent
} from "react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import {
  OutingRouteMap
} from "@/components/outing-route-map";
import { LineIcon } from "@/components/line-icon";
import {
  VisitButton
} from "@/components/visit-button";
import Link from "next/link";
import { createPortal } from "react-dom";

import { getMinutesFromStartPoint } from "@/lib/outings/travel-estimate";
import styles from "./results-refresh.module.css";
import v from "./results-v5.module.css";
import { PlanSummaryCard } from "./plan-summary-card";

import {
  trackBetaEvent
} from "@/lib/beta/client";

import {
  draftForSavedPlan,
  GENERATED_OUTING_KEY,
  OUTING_DRAFT_KEY,
  parseOutingDraft,
  withoutStartPoint,
  type OutingDraft,
  type StopKind
} from "@/lib/outings/outing-draft";

import {
  FEATURED_OUTING_PLAN_KEY
} from "@/lib/outings/featured-plan";

import {
  getOutingStopKey,
  reorderOutingPlan
} from "@/lib/outing-reorder";

import {
  repairOutingSchedule,
  validateOutingSchedule
} from "@/lib/outing-schedule-validation";

import {
  getSavedOutings,
  isOutingSaved,
  isGeneratedOutingPlan,
  removeSavedOuting,
  SAVED_OUTINGS_EVENT,
  saveOuting,
  type GeneratedOutingPlan
} from "@/lib/saved-outings";

import {
  ACCOUNT_SYNC_STATUS_EVENT
} from "@/lib/account-sync-storage";

import {
  addVisits,
  getVisitHistory,
  getVisitedEventOccurrenceKeys,
  getVisitedListingKeys,
  VISIT_HISTORY_EVENT
} from "@/lib/visit-history";

import {
  formatCost,
  buildShareText,
  getDirectionsUrl,
  getListingSearchText,
  getStopKind,
  countRequestedStops,
  formatStopClock,
  getKindWord
} from "./results-helpers";

import {
  SaveRouteIcon,
  RefreshRouteIcon,
  AddStopIcon,
  DetailChevron,
  TravelModeIcon,
  StopFactIcon,
  LockRouteIcon,
  CompleteRouteIcon,
  DragGripIcon,
  InfoNoteIcon,
  MoreDotsIcon,
  ShareRouteIcon,
  SparkleIcon
} from "./results-icons";
import {
  shareOuting
} from "./share-outing";
import { ArrowIcon } from "@/components/arrow-icon";

type AddStopOption = {
  key: string;
  kind: StopKind;
  name: string;
  category: string;
  subtitle: string;
  neighbourhood: string;
  startTime: string;
  endTime: string;
  insertionIndex: number;
  positionLabel: string;
  estimatedCostCad: number | null;
  travelMinutes: number;
  fitReason: string;
};

type ReplacementOption = {
  key: string;
  previousListingKey: string;
  kind: StopKind;
  name: string;
  category: string;
  subtitle: string;
  neighbourhood: string;
  startTime: string;
  endTime: string;
  estimatedCostCad: number | null;
  travelMinutes: number | null;
  fitReason: string;
  plan: GeneratedOutingPlan;
};

type DragState = {
  key: string;
  fromIndex: number;
  overIndex: number;
  deltaY: number;
  slot: number;
};

type DragTracking = DragState & {
  pointerId: number;
  startY: number;
  startScroll: number;
  mids: number[];
  lastClientY: number;
};

type PageStatus =
  | "loading"
  | "ready"
  | "missing"
  | "error";

function getStopDomId(
  stop: GeneratedOutingPlan["stops"][number]
): string {
  return `outing-stop-${getOutingStopKey(stop).replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

export default function OutingResultsPage() {
  const [showRouteMap, setShowRouteMap] = useState(false);

  const [
    status,
    setStatus
  ] =
    useState<PageStatus>(
      "loading"
    );

  const [
    plan,
    setPlan
  ] =
    useState<GeneratedOutingPlan | null>(
      null
    );

  const [
    errorMessage,
    setErrorMessage
  ] = useState("");

  const [
    saved,
    setSaved
  ] = useState(false);

  const [
    actionMessage,
    setActionMessage
  ] = useState("");

  const [
    sharing,
    setSharing
  ] = useState(false);

  const [
    removedStopUndo,
    setRemovedStopUndo
  ] = useState<{
    previousPlan: GeneratedOutingPlan;
    stopName: string;
  } | null>(null);

  const undoTimerRef =
    useRef<number | null>(null);

  const [
    completionSheetOpen,
    setCompletionSheetOpen
  ] = useState(false);

  const [
    completionSelections,
    setCompletionSelections
  ] = useState<string[]>([]);

  const [
    loggingCompletion,
    setLoggingCompletion
  ] = useState(false);

  const [
    draft,
    setDraft
  ] =
    useState<OutingDraft | null>(
      null
    );

  const [
    lockedOrders,
    setLockedOrders
  ] = useState<number[]>([]);

  const [
    replacingOrder,
    setReplacingOrder
  ] =
    useState<number | null>(
      null
    );

  const [
    refreshingUnlocked,
    setRefreshingUnlocked
  ] = useState(false);

  const [
    excludedListingKeys,
    setExcludedListingKeys
  ] = useState<string[]>([]);

  const [
    addingKind,
    setAddingKind
  ] =
    useState<StopKind | null>(
      null
    );

  const [
    addStopSheetKind,
    setAddStopSheetKind
  ] = useState<StopKind | null>(null);

  const [
    addStopOptions,
    setAddStopOptions
  ] = useState<AddStopOption[]>([]);

  const [
    loadingAddStopOptions,
    setLoadingAddStopOptions
  ] = useState(false);

  const [
    removingOrder,
    setRemovingOrder
  ] = useState<number | null>(null);

  const [
    replacementSheetOrder,
    setReplacementSheetOrder
  ] = useState<number | null>(null);

  const [
    replacementOptions,
    setReplacementOptions
  ] = useState<ReplacementOption[]>([]);

  const [
    loadingReplacementOptions,
    setLoadingReplacementOptions
  ] = useState(false);

  const [
    applyingReplacementKey,
    setApplyingReplacementKey
  ] = useState<string | null>(null);

  const [
    openStopMenuOrder,
    setOpenStopMenuOrder
  ] = useState<number | null>(null);

  const [
    dismissedScheduleSignature,
    setDismissedScheduleSignature
  ] = useState("");

  const [
    expandedOrders,
    setExpandedOrders
  ] = useState<number[]>([]);

  // Drag to reorder: the card follows the finger and the others slide out
  // of the way; the route is only recalculated once, on drop.
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragTracking | null>(null);

  // Set while showing a saved outing (opened from Saved).
  const savedOutingIdRef = useRef<string | null>(null);
  const [viewingSaved, setViewingSaved] = useState(false);

  const planRef =
    useRef<GeneratedOutingPlan | null>(null);

  function resetEditingState() {
    setLockedOrders([]);
    setExcludedListingKeys([]);
    setReplacingOrder(null);
    setRefreshingUnlocked(false);
    setAddingKind(null);
    setAddStopSheetKind(null);
    setAddStopOptions([]);
    setLoadingAddStopOptions(false);
    setRemovingOrder(null);
    setReplacementSheetOrder(null);
    setReplacementOptions([]);
    setLoadingReplacementOptions(false);
    setApplyingReplacementKey(null);
    setOpenStopMenuOrder(null);
    setDismissedScheduleSignature("");
    setExpandedOrders([]);
    dragRef.current = null;
    setDrag(null);
  }

  const generateOuting =
    useCallback(async () => {
      const storedDraft =
        window.localStorage.getItem(
          OUTING_DRAFT_KEY
        );

      if (!storedDraft) {
        setStatus("missing");
        setPlan(null);
        return;
      }

      let parsedValue: unknown;

      try {
        parsedValue =
          JSON.parse(
            storedDraft
          );
      } catch {
        setStatus("error");

        setErrorMessage(
          "The saved outing setup could not be read."
        );

        return;
      }

      const parsedDraft =
        parseOutingDraft(
          parsedValue
        );

      if (!parsedDraft) {
        setStatus("error");
        setErrorMessage(
          "The saved outing setup is incomplete or no longer supported."
        );
        return;
      }

      const personalizedDraft: OutingDraft = {
        ...parsedDraft,
        visitedListingKeys:
          getVisitedListingKeys(),
        visitedEventOccurrenceKeys:
          getVisitedEventOccurrenceKeys()
      };

      setDraft(
        personalizedDraft
      );

      window.localStorage.setItem(
        OUTING_DRAFT_KEY,
        JSON.stringify(personalizedDraft)
      );

      setStatus("loading");
      setErrorMessage("");
      setActionMessage("");
      setSharing(false);
      setRemovedStopUndo(null);
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
      setCompletionSheetOpen(false);
      setCompletionSelections([]);
      setLoggingCompletion(false);

      try {
        const response =
          await fetchWithTimeout(
            "/api/outings/generate",
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify(
                  personalizedDraft
                )
            }
          );

        const result =
          (await response.json()) as
            | GeneratedOutingPlan
            | {
                error?: string;
              };

        if (!response.ok) {
          throw new Error(
            "error" in result &&
            result.error
              ? result.error
              : "Venture could not generate this outing."
          );
        }

        const generatedPlan =
          result as GeneratedOutingPlan;

        setPlan(generatedPlan);
        setSaved(
          isOutingSaved(
            generatedPlan.planId
          )
        );

        resetEditingState();
        setStatus("ready");

        window.localStorage.setItem(
          GENERATED_OUTING_KEY,
          JSON.stringify(
            generatedPlan
          )
        );
      } catch (error) {
        setStatus("error");

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Venture could not generate this outing."
        );
      }
    }, []);

  // Opening a saved outing (?saved=<planId>) shows it here, in the same view
  // used right after building, instead of generating a new one.
  const openSavedOuting = useCallback(
    (planId: string) => {
      const savedPlan = getSavedOutings().find(
        (outing) => outing.planId === planId
      );

      if (!savedPlan) {
        return false;
      }

      savedOutingIdRef.current = planId;
      setViewingSaved(true);
      planRef.current = savedPlan;
      setPlan(savedPlan);
      setDraft(draftForSavedPlan(savedPlan));
      setSaved(true);
      setErrorMessage("");
      setActionMessage("");
      setRemovedStopUndo(null);
      setCompletionSheetOpen(false);
      setCompletionSelections([]);
      resetEditingState();
      setStatus("ready");
      return true;
    },
    []
  );

  // Opening a featured outing (?featured=1) shows the fixed stops the Today
  // card prepared, instead of generating new ones.
  const openFeaturedOuting = useCallback(() => {
    let featuredPlan: unknown = null;

    try {
      featuredPlan = JSON.parse(
        window.localStorage.getItem(FEATURED_OUTING_PLAN_KEY) ?? "null"
      );
    } catch {
      featuredPlan = null;
    }

    if (!isGeneratedOutingPlan(featuredPlan)) {
      return false;
    }

    const featuredDraft = draftForSavedPlan(featuredPlan);

    planRef.current = featuredPlan;
    setPlan(featuredPlan);
    setDraft(
      featuredDraft
        ? { ...featuredDraft, outingTypeTitle: "Featured outing" }
        : null
    );
    setSaved(isOutingSaved(featuredPlan.planId));
    setErrorMessage("");
    setActionMessage("");
    setRemovedStopUndo(null);
    setCompletionSheetOpen(false);
    setCompletionSelections([]);
    resetEditingState();
    setStatus("ready");
    return true;
  }, []);

  useEffect(() => {
    const params =
      new URLSearchParams(window.location.search);
    const savedId = params.get("saved");

    if (params.get("featured")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only data (storage, URL, device) after the first render, so it matches the server HTML
      if (!openFeaturedOuting()) {
        setStatus("missing");
      }
      return;
    }

    if (!savedId) {
      void generateOuting();
      return;
    }

    if (openSavedOuting(savedId)) {
      return;
    }

    // Signed in on a new device: the outing may still be syncing down.
    const onPossibleSync = () => {
      openSavedOuting(savedId);
    };

    window.addEventListener(SAVED_OUTINGS_EVENT, onPossibleSync);
    window.addEventListener(ACCOUNT_SYNC_STATUS_EVENT, onPossibleSync);

    const fallback = window.setTimeout(() => {
      if (!openSavedOuting(savedId)) {
        setViewingSaved(true);
        setStatus("missing");
      }
    }, 4500);

    return () => {
      window.clearTimeout(fallback);
      window.removeEventListener(SAVED_OUTINGS_EVENT, onPossibleSync);
      window.removeEventListener(ACCOUNT_SYNC_STATUS_EVENT, onPossibleSync);
    };
  }, [generateOuting, openFeaturedOuting, openSavedOuting]);

  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  useEffect(() => {
    if (!actionMessage || removedStopUndo) {
      return;
    }

    const timer = window.setTimeout(() => {
      setActionMessage("");
    }, 4800);

    return () => {
      window.clearTimeout(timer);
    };
  }, [actionMessage, removedStopUndo]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    function refreshVisitKeys() {
      setDraft((current) => {
        if (!current) {
          return current;
        }

        const nextDraft: OutingDraft = {
          ...current,
          visitedListingKeys:
            getVisitedListingKeys(),
          visitedEventOccurrenceKeys:
            getVisitedEventOccurrenceKeys()
        };

        if (!savedOutingIdRef.current) {
          window.localStorage.setItem(
            OUTING_DRAFT_KEY,
            JSON.stringify(nextDraft)
          );
        }

        return nextDraft;
      });
    }

    window.addEventListener(
      VISIT_HISTORY_EVENT,
      refreshVisitKeys
    );

    return () => {
      window.removeEventListener(
        VISIT_HISTORY_EVENT,
        refreshVisitKeys
      );
    };
  }, []);

  useEffect(() => {
    if (
      !addStopSheetKind &&
      replacementSheetOrder === null &&
      !completionSheetOpen
    ) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        addingKind === null &&
        applyingReplacementKey === null
      ) {
        setAddStopSheetKind(null);
        setAddStopOptions([]);
        setReplacementSheetOrder(null);
        setReplacementOptions([]);
      }
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    addStopSheetKind,
    addingKind,
    applyingReplacementKey,
    completionSheetOpen,
    replacementSheetOrder
  ]);

  const partySize =
    Math.max(
      1,
      Math.min(
        12,
        draft?.partySize ??
          1
      )
    );

  const maxTravelMinutes =
    Math.max(
      5,
      Math.min(
        90,
        draft?.maxTravelMinutes ??
          20
      )
    );

  const actualStopCount =
    plan?.stops.length ?? 0;

  const requestedStopCount =
    Math.max(
      actualStopCount,
      plan?.requestedStopCount ??
      (
        countRequestedStops(
          plan?.requestedMix
        ) ||
        draft?.totalStops ||
        actualStopCount
      )
    );

  const missingStopCount =
    Math.max(
      0,
      requestedStopCount -
        actualStopCount
    );

  const planStatus =
    actualStopCount === 0
      ? "empty"
      : missingStopCount > 0
        ? "partial"
        : "complete";

  const preferenceWarnings =
    useMemo(
      () => {
        if (!plan) {
          return [];
        }

        const warnings:
          string[] = [];

        const longLegs =
          plan.stops.filter(
            (stop) =>
              stop
                .travelFromPreviousMinutes !==
                null &&
              stop
                .travelFromPreviousMinutes >
                maxTravelMinutes
          );

        if (
          longLegs.length >
          0
        ) {
          warnings.push(
            `${longLegs.length} travel ${
              longLegs.length === 1
                ? "leg is"
                : "legs are"
            } longer than your ${maxTravelMinutes}-minute comfort limit.`
          );
        }

        const mustIncludeTerms =
          draft
            ?.mustIncludeTerms ??
          [];

        if (
          mustIncludeTerms.length >
          0
        ) {
          const combinedText =
            plan.stops
              .map(
                (stop) =>
                  getListingSearchText(
                    stop.listing
                  )
              )
              .join(" ");

          const missingTerms =
            mustIncludeTerms.filter(
              (term) =>
                !combinedText.includes(
                  term.toLowerCase()
                )
            );

          if (
            missingTerms.length >
            0
          ) {
            warnings.push(
              `Venture could not confidently include: ${missingTerms.join(", ")}.`
            );
          }
        }

        return warnings;
      },
      [
        draft,
        maxTravelMinutes,
        plan
      ]
    );

  const allWarnings =
    useMemo(
      () =>
        Array.from(
          new Set([
            ...(plan?.warnings ?? []),
            ...preferenceWarnings
          ])
        ),
      [
        plan,
        preferenceWarnings
      ]
    );

  const scheduleIssues = useMemo(
    () => (plan ? validateOutingSchedule(plan) : []),
    [plan]
  );

  const scheduleIssueSignature = useMemo(
    () => scheduleIssues.map((issue) => issue.id).join("|"),
    [scheduleIssues]
  );

  const visibleScheduleIssues =
    scheduleIssueSignature &&
    scheduleIssueSignature !== dismissedScheduleSignature
      ? scheduleIssues
      : [];

  const estimatedGroupTotal =
    plan?.estimatedTotalCad ===
      null ||
    plan?.estimatedTotalCad ===
      undefined
      ? null
      : plan.estimatedTotalCad *
        partySize;

  function applyPlanUpdate(
    nextPlan: GeneratedOutingPlan,
    message: string,
    resetLocks = true
  ) {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setRemovedStopUndo(null);

    planRef.current = nextPlan;
    setPlan(nextPlan);

    if (resetLocks) {
      setLockedOrders([]);
    }

    if (saved) {
      saveOuting({
        ...nextPlan,
        sourceDraft: nextPlan.sourceDraft ?? (draft ? withoutStartPoint(draft) : undefined)
      });
      setSaved(true);
    } else {
      setSaved(false);
    }

    window.localStorage.setItem(
      GENERATED_OUTING_KEY,
      JSON.stringify(nextPlan)
    );

    setOpenStopMenuOrder(null);
    setDismissedScheduleSignature("");
    setActionMessage(message);
  }

  function handleSaveOuting() {
    if (!plan) {
      return;
    }

    if (saved) {
      removeSavedOuting(
        plan.planId
      );

      trackBetaEvent({
        eventName:
          "outing_unsaved",
        pagePath:
          "/build-outing/results",
        properties: {
          planId:
            plan.planId,
          planStatus:
            plan.planStatus ||
            "unknown",
          recommendationVersion:
            plan.recommendationVersion ||
            "legacy"
        }
      });

      setSaved(false);
      setActionMessage(
        "Outing removed from Saved."
      );

      return;
    }

    saveOuting({
      ...plan,
      sourceDraft: plan.sourceDraft ?? (draft ? withoutStartPoint(draft) : undefined)
    });

    trackBetaEvent({
      eventName:
        "outing_saved",
      pagePath:
        "/build-outing/results",
      properties: {
        planId:
          plan.planId,
        planStatus:
          plan.planStatus ||
          "unknown",
        stopCount:
          plan.stops.length,
        recommendationVersion:
          plan.recommendationVersion ||
          "legacy"
      }
    });

    setSaved(true);

    setActionMessage(
      "Outing saved."
    );
  }

  function toggleLock(
    stopOrder: number
  ) {
    setLockedOrders(
      (current) =>
        current.includes(
          stopOrder
        )
          ? current.filter(
              (order) =>
                order !==
                stopOrder
            )
          : [
              ...current,
              stopOrder
            ]
    );
  }

  async function requestReplacement(
    currentPlan:
      GeneratedOutingPlan,
    stopOrder: number,
    exclusions: string[],
    previewOnly = false
  ): Promise<{
    plan:
      GeneratedOutingPlan;
    previousListingKey:
      string;
    replacementListingKey:
      string;
  }> {
    if (!draft) {
      throw new Error(
        "The outing setup could not be found."
      );
    }

    const response =
      await fetchWithTimeout(
        "/api/outings/generate/replace-stop",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json"
          },

          body:
            JSON.stringify({
              draft,
              plan:
                currentPlan,
              stopOrder,

              excludedListingKeys:
                exclusions,
              previewOnly
            })
        }
      );

    const result =
      (await response.json()) as {
        plan?:
          GeneratedOutingPlan;
        previousListingKey?:
          string;
        replacementListingKey?:
          string;
        error?: string;
      };

    if (
      !response.ok ||
      !result.plan ||
      !result.previousListingKey ||
      !result.replacementListingKey
    ) {
      throw new Error(
        result.error ||
        "No suitable replacement was found."
      );
    }

    return {
      plan:
        result.plan,

      previousListingKey:
        result.previousListingKey,
      replacementListingKey:
        result.replacementListingKey
    };
  }

  async function openReplacementOptions(
    stopOrder: number
  ) {
    if (
      !plan ||
      replacingOrder !== null ||
      refreshingUnlocked ||
      loadingReplacementOptions ||
      removingOrder !== null ||
      addingKind !== null
    ) {
      return;
    }

    const currentStop = plan.stops.find(
      (stop) => stop.order === stopOrder
    );

    if (!currentStop) {
      return;
    }

    setOpenStopMenuOrder(null);
    setReplacementSheetOrder(stopOrder);
    setReplacementOptions([]);
    setLoadingReplacementOptions(true);
    setActionMessage(
      `Finding alternatives for ${currentStop.listing.name}...`
    );

    const options: ReplacementOption[] = [];
    let workingExclusions = [...excludedListingKeys];

    try {
      for (let index = 0; index < 4; index += 1) {
        try {
          const result = await requestReplacement(
            plan,
            stopOrder,
            workingExclusions,
            true
          );
          const replacementStop = result.plan.stops.find(
            (stop) => stop.order === stopOrder
          );

          if (!replacementStop) {
            break;
          }

          options.push({
            key: result.replacementListingKey,
            previousListingKey: result.previousListingKey,
            kind: getStopKind(replacementStop),
            name: replacementStop.listing.name,
            category: replacementStop.listing.category,
            subtitle: replacementStop.listing.subtitle,
            neighbourhood:
              replacementStop.listing.neighbourhood || "Winnipeg",
            startTime: replacementStop.startTime,
            endTime: replacementStop.endTime,
            estimatedCostCad: replacementStop.estimatedCostCad,
            travelMinutes: replacementStop.travelFromPreviousMinutes,
            fitReason: replacementStop.reason,
            plan: result.plan
          });

          workingExclusions = Array.from(
            new Set([
              ...workingExclusions,
              result.replacementListingKey
            ])
          );
        } catch {
          break;
        }
      }

      if (options.length === 0) {
        throw new Error(
          "No other listing fits this exact time, budget, and travel window."
        );
      }

      setReplacementOptions(options);
      setActionMessage(
        `${options.length} replacement ${
          options.length === 1 ? "option fits" : "options fit"
        } this time slot.`
      );
    } catch (error) {
      setReplacementSheetOrder(null);
      setReplacementOptions([]);
      setActionMessage(
        error instanceof Error
          ? error.message
          : "No suitable replacement was found."
      );
    } finally {
      setLoadingReplacementOptions(false);
    }
  }

  function applyReplacementOption(option: ReplacementOption) {
    if (replacementSheetOrder === null || applyingReplacementKey !== null) {
      return;
    }

    const stopOrder = replacementSheetOrder;
    setApplyingReplacementKey(option.key);
    setReplacingOrder(stopOrder);

    setExcludedListingKeys((current) =>
      Array.from(
        new Set([
          ...current,
          option.previousListingKey,
          option.key
        ])
      )
    );

    trackBetaEvent({
      eventName: "outing_stop_replaced",
      pagePath: "/build-outing/results",
      properties: {
        stopOrder,
        previousListingKey: option.previousListingKey,
        replacementListingKey: option.key,
        recommendationVersion:
          option.plan.recommendationVersion || "route-score-v1"
      }
    });

    applyPlanUpdate(
      option.plan,
      `Stop ${stopOrder} is now ${option.name}.`,
      false
    );
    setExpandedOrders([stopOrder]);
    setReplacementSheetOrder(null);
    setReplacementOptions([]);
    setApplyingReplacementKey(null);
    setReplacingOrder(null);
  }

  function handleFixSchedule() {
    if (!plan) {
      return;
    }

    const repairedPlan = repairOutingSchedule(plan);
    applyPlanUpdate(
      repairedPlan,
      "Timing adjusted around fixed events and route travel.",
      false
    );
  }

  async function handleRefreshUnlocked() {
    if (
      !plan ||
      !draft ||
      refreshingUnlocked ||
      replacingOrder !==
        null
    ) {
      return;
    }

    const unlockedOrders =
      plan.stops
        .map(
          (stop) =>
            stop.order
        )
        .filter(
          (order) =>
            !lockedOrders.includes(
              order
            )
        );

    if (
      unlockedOrders.length ===
      0
    ) {
      setActionMessage(
        "Every stop is locked. Unlock at least one stop first."
      );

      return;
    }

    setRefreshingUnlocked(
      true
    );

    setActionMessage(
      `Refreshing ${unlockedOrders.length} unlocked ${
        unlockedOrders.length ===
        1
          ? "stop"
          : "stops"
      }...`
    );

    let workingPlan =
      plan;

    let workingExclusions = [
      ...excludedListingKeys
    ];

    let replacedCount =
      0;

    try {
      for (
        const stopOrder
        of unlockedOrders
      ) {
        try {
          const result =
            await requestReplacement(
              workingPlan,
              stopOrder,
              workingExclusions
            );

          workingPlan =
            result.plan;

          workingExclusions =
            Array.from(
              new Set([
                ...workingExclusions,
                result
                  .previousListingKey
              ])
            );

          replacedCount += 1;
        } catch {
          /*
           * Keep the current stop when
           * no trustworthy replacement
           * fits its exact window.
           */
        }
      }

      if (
        replacedCount ===
        0
      ) {
        setActionMessage(
          "No other listings fit the unlocked time slots."
        );

        return;
      }

      setExcludedListingKeys(
        workingExclusions
      );

      applyPlanUpdate(
        workingPlan,
        `Refreshed ${replacedCount} ${
          replacedCount === 1
            ? "stop"
            : "stops"
        }.`,
        false
      );
    } finally {
      setRefreshingUnlocked(
        false
      );
    }
  }

  async function openAddStopOptions(
    requestedKind: StopKind
  ) {
    if (
      !plan ||
      !draft ||
      addingKind !== null ||
      replacingOrder !== null ||
      refreshingUnlocked ||
      removingOrder !== null ||
      replacementSheetOrder !== null
    ) {
      return;
    }

    if (plan.stops.length >= 5) {
      setActionMessage(
        "This outing already has the current maximum of five stops."
      );
      return;
    }

    setAddStopSheetKind(requestedKind);
    setAddStopOptions([]);
    setLoadingAddStopOptions(true);
    setActionMessage(
      `Finding ${requestedKind} options...`
    );

    try {
      const response = await fetchWithTimeout(
        "/api/outings/generate/add-stop",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            draft,
            plan,
            requestedKind,
            excludedListingKeys,
            previewOnly: true
          })
        }
      );

      const result = (await response.json()) as {
        options?: AddStopOption[];
        error?: string;
      };

      if (
        !response.ok ||
        !result.options ||
        result.options.length === 0
      ) {
        throw new Error(
          result.error ||
          `No additional ${requestedKind} stop fits this outing.`
        );
      }

      setAddStopOptions(result.options);
      setActionMessage(
        `${result.options.length} ${requestedKind} ${
          result.options.length === 1
            ? "option fits"
            : "options fit"
        } this route.`
      );
    } catch (error) {
      setAddStopSheetKind(null);
      setAddStopOptions([]);
      setActionMessage(
        error instanceof Error
          ? error.message
          : "No suitable additional stop was found."
      );
    } finally {
      setLoadingAddStopOptions(false);
    }
  }

  async function handleAddStop(
    requestedKind: StopKind,
    selectedListingKey: string
  ) {
    if (
      !plan ||
      !draft ||
      addingKind !== null ||
      replacingOrder !== null ||
      refreshingUnlocked ||
      removingOrder !== null
    ) {
      return;
    }

    setAddingKind(requestedKind);
    setActionMessage(
      `Adding your selected ${requestedKind} stop...`
    );

    try {
      const response = await fetchWithTimeout(
        "/api/outings/generate/add-stop",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            draft,
            plan,
            requestedKind,
            selectedListingKey,
            excludedListingKeys
          })
        }
      );

      const result = (await response.json()) as {
        plan?: GeneratedOutingPlan;
        addedListingKey?: string;
        error?: string;
      };

      if (!response.ok || !result.plan) {
        throw new Error(
          result.error ||
          `No additional ${requestedKind} stop fits this outing.`
        );
      }

      if (result.addedListingKey) {
        setExcludedListingKeys(
          (current) =>
            Array.from(
              new Set([
                ...current,
                result.addedListingKey!
              ])
            )
        );
      }

      const addedOrder =
        result.addedListingKey
          ? result.plan.stops.find(
              (stop) =>
                `${stop.listing.type}-${stop.listing.id}` ===
                result.addedListingKey
            )?.order
          : undefined;

      if (addedOrder) {
        setExpandedOrders([addedOrder]);
      }

      applyPlanUpdate(
        result.plan,
        `Added ${
          result.plan.stops.find(
            (stop) => stop.order === addedOrder
          )?.listing.name || `another ${requestedKind} stop`
        }. Your outing now has ${result.plan.stops.length} stops.`
      );

      setAddStopSheetKind(null);
      setAddStopOptions([]);
    } catch (error) {
      setActionMessage(
        error instanceof Error
          ? error.message
          : "The stop could not be added."
      );
    } finally {
      setAddingKind(null);
    }
  }

  async function handleRemoveStop(
    stopOrder: number
  ) {
    if (
      !plan ||
      !draft ||
      removingOrder !== null ||
      replacingOrder !== null ||
      refreshingUnlocked ||
      addingKind !== null
    ) {
      return;
    }

    const stop = plan.stops.find(
      (item) => item.order === stopOrder
    );

    if (!stop) {
      return;
    }

    if (plan.stops.length <= 1) {
      setActionMessage(
        "An outing needs at least one stop."
      );
      return;
    }

    const previousPlan = plan;

    setRemovedStopUndo(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }

    setRemovingOrder(stopOrder);
    setActionMessage(
      `Removing ${stop.listing.name}...`
    );

    try {
      const response = await fetchWithTimeout(
        "/api/outings/generate/remove-stop",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            draft,
            plan,
            stopOrder
          })
        }
      );

      const result = (await response.json()) as {
        plan?: GeneratedOutingPlan;
        removedListingName?: string;
        error?: string;
      };

      if (!response.ok || !result.plan) {
        throw new Error(
          result.error ||
          "The stop could not be removed."
        );
      }

      const removedName =
        result.removedListingName ||
        stop.listing.name;

      setExpandedOrders([]);
      applyPlanUpdate(
        result.plan,
        `${removedName} was removed.`
      );

      setRemovedStopUndo({
        previousPlan,
        stopName: removedName
      });

      undoTimerRef.current = window.setTimeout(() => {
        setRemovedStopUndo(null);
        setActionMessage("");
        undoTimerRef.current = null;
      }, 8000);
    } catch (error) {
      setActionMessage(
        error instanceof Error
          ? error.message
          : "The stop could not be removed."
      );
    } finally {
      setRemovingOrder(null);
    }
  }

  function handleUndoRemove() {
    if (!removedStopUndo) {
      return;
    }

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }

    const { previousPlan, stopName } = removedStopUndo;
    setRemovedStopUndo(null);
    setExpandedOrders([]);
    applyPlanUpdate(
      previousPlan,
      `${stopName} is back in your route.`
    );
  }

  function toggleStopDetails(
    stopOrder: number
  ) {
    setExpandedOrders(
      (current) =>
        current.includes(
          stopOrder
        )
          ? current.filter(
              (order) =>
                order !==
                stopOrder
            )
          : [
              ...current,
              stopOrder
            ]
    );
  }

  function moveStopToTarget(
    sourceKey: string,
    targetKey: string,
    announce = false
  ) {
    const currentPlan = planRef.current;

    if (!currentPlan || sourceKey === targetKey) {
      return;
    }

    const lockedKeys = new Set(
      currentPlan.stops
        .filter((stop) =>
          lockedOrders.includes(stop.order)
        )
        .map(getOutingStopKey)
    );
    const expandedKeys = new Set(
      currentPlan.stops
        .filter((stop) =>
          expandedOrders.includes(stop.order)
        )
        .map(getOutingStopKey)
    );

    const nextPlan = reorderOutingPlan(
      currentPlan,
      sourceKey,
      targetKey
    );

    if (nextPlan === currentPlan) {
      return;
    }

    applyPlanUpdate(
      nextPlan,
      announce
        ? "New order set. Times and travel updated."
        : "",
      false
    );

    setLockedOrders(
      nextPlan.stops
        .filter((stop) =>
          lockedKeys.has(getOutingStopKey(stop))
        )
        .map((stop) => stop.order)
    );
    setExpandedOrders(
      nextPlan.stops
        .filter((stop) =>
          expandedKeys.has(getOutingStopKey(stop))
        )
        .map((stop) => stop.order)
    );
  }

  function moveStopByDirection(
    stopKey: string,
    direction: -1 | 1
  ) {
    if (!plan) {
      return;
    }

    const currentIndex = plan.stops.findIndex(
      (stop) => getOutingStopKey(stop) === stopKey
    );
    const targetIndex = currentIndex + direction;

    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= plan.stops.length
    ) {
      return;
    }

    moveStopToTarget(
      stopKey,
      getOutingStopKey(plan.stops[targetIndex]),
      true
    );
  }

  function getStopElements() {
    return Array.from(
      document.querySelectorAll<HTMLElement>(
        "[data-venture-stop-key]"
      )
    );
  }

  function updateDragPosition(clientY: number) {
    const tracking = dragRef.current;

    if (!tracking) {
      return;
    }

    const deltaY =
      clientY -
      tracking.startY +
      (window.scrollY - tracking.startScroll);
    const draggedMid =
      tracking.mids[tracking.fromIndex] + deltaY;

    let overIndex = tracking.fromIndex;

    tracking.mids.forEach((mid, index) => {
      if (index > tracking.fromIndex && draggedMid > mid) {
        overIndex = Math.max(overIndex, index);
      }

      if (index < tracking.fromIndex && draggedMid < mid) {
        overIndex = Math.min(overIndex, index);
      }
    });

    tracking.deltaY = deltaY;
    tracking.overIndex = overIndex;
    tracking.lastClientY = clientY;

    setDrag({
      key: tracking.key,
      fromIndex: tracking.fromIndex,
      overIndex,
      deltaY,
      slot: tracking.slot
    });
  }

  function handleStopDragStart(
    event: ReactPointerEvent<HTMLButtonElement>,
    stopKey: string
  ) {
    if (
      (event.pointerType === "mouse" && event.button !== 0) ||
      !plan ||
      plan.stops.length < 2
    ) {
      return;
    }

    const elements = getStopElements();
    const fromIndex = elements.findIndex(
      (element) => element.dataset.ventureStopKey === stopKey
    );

    if (fromIndex < 0) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const rects = elements.map((element) =>
      element.getBoundingClientRect()
    );
    const scroll = window.scrollY;
    const mids = rects.map(
      (rect) => rect.top + scroll + rect.height / 2
    );
    const neighbour =
      rects[fromIndex + 1] ?? rects[fromIndex - 1];
    const slot = neighbour
      ? Math.abs(neighbour.top - rects[fromIndex].top)
      : rects[fromIndex].height;

    dragRef.current = {
      key: stopKey,
      fromIndex,
      overIndex: fromIndex,
      deltaY: 0,
      slot,
      pointerId: event.pointerId,
      startY: event.clientY,
      startScroll: scroll,
      mids,
      lastClientY: event.clientY
    };

    setOpenStopMenuOrder(null);
    setDrag({
      key: stopKey,
      fromIndex,
      overIndex: fromIndex,
      deltaY: 0,
      slot
    });
    document.body.classList.add("venture-route-reordering");
  }

  function handleStopDragMove(
    event: ReactPointerEvent<HTMLButtonElement>
  ) {
    const tracking = dragRef.current;

    if (!tracking || tracking.pointerId !== event.pointerId) {
      return;
    }

    if (event.clientY < 90) {
      window.scrollBy({ top: -10, behavior: "auto" });
    } else if (event.clientY > window.innerHeight - 150) {
      window.scrollBy({ top: 10, behavior: "auto" });
    }

    updateDragPosition(event.clientY);
  }

  function handleStopDragEnd(
    event: ReactPointerEvent<HTMLButtonElement>
  ) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const tracking = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    document.body.classList.remove("venture-route-reordering");

    const currentPlan = planRef.current;

    if (
      !tracking ||
      !currentPlan ||
      event.type === "pointercancel" ||
      tracking.overIndex === tracking.fromIndex
    ) {
      return;
    }

    const target = currentPlan.stops[tracking.overIndex];

    if (target) {
      moveStopToTarget(
        tracking.key,
        getOutingStopKey(target),
        true
      );
    }
  }

  function handleDragHandleKey(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    stopKey: string
  ) {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      moveStopByDirection(
        stopKey,
        event.key === "ArrowUp" ? -1 : 1
      );
      // Keep focus on the moved stop's handle after the list re-renders.
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLButtonElement>(
            `[data-venture-stop-key="${CSS.escape(stopKey)}"] [data-drag-handle]`
          )
          ?.focus();
      });
    }
  }

  function getDragOffset(index: number): number {
    if (!drag) {
      return 0;
    }

    if (index === drag.fromIndex) {
      return drag.deltaY;
    }

    if (
      drag.overIndex > drag.fromIndex &&
      index > drag.fromIndex &&
      index <= drag.overIndex
    ) {
      return -drag.slot;
    }

    if (
      drag.overIndex < drag.fromIndex &&
      index >= drag.overIndex &&
      index < drag.fromIndex
    ) {
      return drag.slot;
    }

    return 0;
  }

  function openCompletionSheet() {
    if (!plan) {
      return;
    }

    setCompletionSelections(
      plan.stops.map(
        (stop) =>
          `${stop.listing.type}-${stop.listing.id}`
      )
    );
    setCompletionSheetOpen(true);
  }

  function toggleCompletionStop(
    listingKey: string
  ) {
    setCompletionSelections(
      (current) =>
        current.includes(listingKey)
          ? current.filter(
              (key) => key !== listingKey
            )
          : [...current, listingKey]
    );
  }

  function getCompletionVisitedAt(
    dateKey: string
  ) {
    const parsed = new Date(
      `${dateKey}T12:00:00`
    );

    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  }

  function handleConfirmCompletion() {
    if (
      !plan ||
      completionSelections.length === 0
    ) {
      setActionMessage(
        "Choose at least one stop you made it to."
      );
      return;
    }

    setLoggingCompletion(true);

    const existing = getVisitHistory();
    const selectedStops = plan.stops.filter(
      (stop) =>
        completionSelections.includes(
          `${stop.listing.type}-${stop.listing.id}`
        )
    );

    const newEntries = selectedStops
      .filter((stop) =>
        !existing.some(
          (visit) =>
            visit.outingId === plan.planId &&
            visit.listingKey ===
              `${stop.listing.type}-${stop.listing.id}`
        )
      )
      .map((stop) => ({
        listing: stop.listing,
        options: {
          source: "outing_complete" as const,
          outingId: plan.planId,
          fallbackEventDate: plan.date,
          visitedAt:
            getCompletionVisitedAt(plan.date)
        }
      }));

    if (newEntries.length > 0) {
      addVisits(newEntries);
    }

    setLoggingCompletion(false);
    setCompletionSheetOpen(false);
    setActionMessage(
      newEntries.length > 0
        ? `${newEntries.length} ${
            newEntries.length === 1
              ? "visit"
              : "visits"
          } added to My Venture.`
        : "Those stops are already in your Venture history."
    );

    trackBetaEvent({
      eventName: "outing_completed",
      pagePath: "/build-outing/results",
      properties: {
        planId: plan.planId,
        confirmedStopCount:
          selectedStops.length,
        newVisitCount:
          newEntries.length
      }
    });
  }

  function handleFreshVersion() {
    // A fresh version of a saved outing is a new plan built from its answers.
    if (savedOutingIdRef.current && draft) {
      window.localStorage.setItem(
        OUTING_DRAFT_KEY,
        JSON.stringify(draft)
      );
      savedOutingIdRef.current = null;
      setViewingSaved(false);
      window.history.replaceState(null, "", "/build-outing/results");
    }

    void generateOuting();
  }

  async function handleShareOuting() {
    if (!plan || sharing) {
      return;
    }

    try {
      const message =
        await shareOuting(plan, {
          storedDraft: draft
            ? JSON.stringify(draft)
            : window.localStorage.getItem(
                OUTING_DRAFT_KEY
              ),
          parseDraft: parseOutingDraft,
          shareText: buildShareText(plan),
          fetchShareLink: (input, init) =>
            fetchWithTimeout(input, init),
          nativeShare:
            typeof navigator.share ===
            "function"
              ? (data) => navigator.share(data)
              : undefined,
          copyText: (text) =>
            navigator.clipboard.writeText(text),
          onStart: () => {
            setSharing(true);
            setActionMessage(
              "Creating your share link..."
            );
          }
        });

      setActionMessage(message);
    } finally {
      setSharing(false);
    }
  }
  return (
    <main
      className={`outing-results-page outing-results-v3 ${styles.refreshRoot} ${v.page}`}
      data-plan-status={
        status === "ready"
          ? planStatus
          : status
      }
    >
      <header className={v.hero}>
        <small className={v.eyebrow}>
          {status === "ready" && plan
            ? viewingSaved
              ? "SAVED OUTING"
              : planStatus === "complete"
              ? "YOUR OUTING IS READY"
              : planStatus === "partial"
                ? "ALMOST READY"
                : "NO ROUTE YET"
            : viewingSaved
              ? "OPENING YOUR OUTING"
              : "BUILDING YOUR OUTING"}
        </small>

        <h1>{plan ? plan.title : "Building your outing"}</h1>

        {status === "ready" && plan ? (
          <p className={v.heroNote}>
            {planStatus === "complete"
              ? plan.anchorListingName
                ? `Built around ${plan.anchorListingName}. Times and travel are checked.`
                : `${actualStopCount} ${actualStopCount === 1 ? "stop" : "stops"}, with times and travel checked.`
              : planStatus === "partial"
                ? `${actualStopCount} of ${requestedStopCount} stops fit your time window.`
                : "No stops fit yet. Try a wider area, a longer window or a bigger budget."}
            {planStatus !== "complete" ? (
              <>
                {" "}
                <Link href="/build-outing">Edit search</Link>
              </>
            ) : null}
          </p>
        ) : null}
      </header>

      {status === "ready" && plan ? (
        <PlanSummaryCard
          date={plan.date}
          startTime={plan.requestedStartTime}
          duration={plan.requestedDuration}
          partySize={partySize}
          occasionTitle={draft?.outingTypeTitle ?? "Your outing"}
          perPerson={formatCost(plan.estimatedTotalCad)}
          groupTotal={partySize > 1 && plan.estimatedTotalCad ? formatCost(estimatedGroupTotal) : null}
          transportation={plan.transportation}
          maxTravelMinutes={maxTravelMinutes}
        />
      ) : null}

      {status === "loading" ? (
        <section className="outing-loading-card">
          <span
            className="outing-loading-spinner"
            aria-hidden="true"
          />

          <div>
            <strong>
              Connecting the outing
            </strong>

            <p>
              Checking event times,
              opening hours, requested
              categories, prices, and
              travel between stops.
            </p>
          </div>
        </section>
      ) : null}

      {status === "missing" ? (
        <section className="outing-state-card">
          <span aria-hidden="true">
            ?
          </span>

          <h2>
            {viewingSaved
              ? "Saved outing not found"
              : "No outing setup found"}
          </h2>

          <p>
            {viewingSaved
              ? "It may have been removed, or this device may still need to sync."
              : "Choose how Venture should build the route before generating a plan."}
          </p>

          <Link href="/build-outing">
            Build an outing
          </Link>
        </section>
      ) : null}

      {status === "error" ? (
        <section className="outing-state-card error">
          <span aria-hidden="true">
            !
          </span>

          <h2>
            The plan hit a pothole
          </h2>

          <p>{errorMessage}</p>

          <div className="outing-state-actions">
            <button
              type="button"
              onClick={() => {
                void generateOuting();
              }}
            >
              Try again
            </button>

            <Link href="/build-outing">
              Edit outing
            </Link>
          </div>
        </section>
      ) : null}

      {status === "ready" &&
      plan ? (
        <>
          {allWarnings.length > 0 ? (
            <section className={v.notes} aria-label="Good to know">
              <span className={v.notesIcon} aria-hidden="true">
                <InfoNoteIcon />
              </span>
              <div>
                <strong>Good to know</strong>
                {allWarnings.length === 1 ? (
                  <p>{allWarnings[0]}</p>
                ) : (
                  <ul>
                    {allWarnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : null}

          {visibleScheduleIssues.length > 0 ? (
            <section
              className={`${v.check} ${
                visibleScheduleIssues.some(
                  (issue) => issue.severity === "critical"
                )
                  ? v.checkCritical
                  : ""
              }`}
              aria-live="polite"
            >
              <strong>
                <span aria-hidden="true"><StopFactIcon kind="time" /></span>
                {visibleScheduleIssues.some(
                  (issue) => issue.severity === "critical"
                )
                  ? "This order needs a look"
                  : "Timing tip"}
              </strong>

              <ul>
                {visibleScheduleIssues.slice(0, 4).map((issue) => (
                  <li
                    key={issue.id}
                    className={issue.severity === "critical" ? v.critical : undefined}
                  >
                    <b>{issue.title}</b> {issue.message}
                  </li>
                ))}
              </ul>

              <div className={v.checkActions}>
                <button type="button" onClick={handleFixSchedule}>
                  Adjust times for me
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDismissedScheduleSignature(scheduleIssueSignature)
                  }
                >
                  Keep this order
                </button>
              </div>
            </section>
          ) : null}

          {plan.stops.length > 0 ? (
            <section className={v.route} aria-label="Your stops">
              <div className={v.toolbar}>
                <h2>Your stops</h2>

                <button
                  type="button"
                  className={v.toolButton}
                  aria-expanded={showRouteMap}
                  aria-controls="outing-route-map"
                  onClick={() => setShowRouteMap((value) => !value)}
                >
                  {showRouteMap ? "Hide map" : "Map"}
                </button>
              </div>

              <div id="outing-route-map" className={showRouteMap ? v.map : undefined}>
                {showRouteMap ? <OutingRouteMap plan={plan} /> : null}
              </div>

              {plan.stops.length > 1 ? (
                <p className={v.dragHint}>
                  <span aria-hidden="true"><DragGripIcon /></span>
                  Hold the grip and drag a stop to change the order.
                </p>
              ) : null}

              <ol className={`${v.timeline} ${drag ? v.timelineDragging : ""}`}>
                {plan.stops.map((stop, stopIndex) => {
                  const kind = getStopKind(stop);
                  const expanded = expandedOrders.includes(stop.order);
                  const locked = lockedOrders.includes(stop.order);
                  const stopKey = getOutingStopKey(stop);
                  const isDragged = drag?.key === stopKey;
                  const dragOffset = getDragOffset(stopIndex);
                  // "Near me": the start point lives only in this device's
                  // draft, never in the plan, so saved/shared plans skip it.
                  const firstStopMinutesFromYou =
                    stopIndex === 0
                      ? getMinutesFromStartPoint(
                          draft?.startPoint,
                          stop.listing,
                          plan.transportation
                        )
                      : null;
                  const menuOpen = openStopMenuOrder === stop.order;
                  const busy =
                    replacingOrder !== null ||
                    refreshingUnlocked ||
                    addingKind !== null ||
                    removingOrder !== null ||
                    loadingReplacementOptions;

                  return (
                    <li
                      id={getStopDomId(stop)}
                      className={`${v.stop} ${v[`kind-${kind}`]} ${
                        isDragged ? v.stopDragged : ""
                      } ${menuOpen ? v.stopMenuOpen : ""}`}
                      key={stopKey}
                      data-venture-stop-key={stopKey}
                      style={{
                        animationDelay: `${Math.min(stopIndex, 6) * 70}ms`,
                        translate: dragOffset
                          ? `0 ${dragOffset}px`
                          : undefined
                      }}
                    >
                      {stop.travelFromPreviousMinutes !== null ? (
                        <p className={v.leg}>
                          <span aria-hidden="true">
                            <TravelModeIcon mode={plan.transportation} />
                          </span>
                          {stop.travelFromPreviousMinutes} min {plan.transportation.toLowerCase()}
                        </p>
                      ) : stopIndex === 0 && firstStopMinutesFromYou !== null ? (
                        <p className={v.leg}>
                          <span aria-hidden="true">
                            <TravelModeIcon mode={plan.transportation} />
                          </span>
                          {firstStopMinutesFromYou} min {plan.transportation.toLowerCase()} from you
                        </p>
                      ) : null}

                      <div className={v.stopRow}>
                        <div className={v.rail} aria-hidden="true">
                          <span>{stop.order}</span>
                          <i />
                        </div>

                        <article className={v.card}>
                          <div className={v.media}>
                            {stop.listing.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={stop.listing.imageUrl} alt="" loading="lazy" />
                            ) : (
                              <span aria-hidden="true">
                                <AddStopIcon kind={kind} />
                              </span>
                            )}

                            {locked ? (
                              <b className={v.lockBadge}>
                                <span aria-hidden="true"><LockRouteIcon locked /></span>
                                Locked
                              </b>
                            ) : null}
                          </div>

                          <div className={v.body}>
                            <div className={v.cardTop}>
                              <small className={v.when}>
                                {formatStopClock(stop.startTime)} · {getKindWord(kind)}
                              </small>

                              <div className={v.cardTools}>
                                {plan.stops.length > 1 ? (
                                  <button
                                    type="button"
                                    className={v.dragHandle}
                                    data-drag-handle
                                    aria-label={`Reorder ${stop.listing.name}. Drag, or use the up and down arrow keys.`}
                                    onPointerDown={(event) =>
                                      handleStopDragStart(event, stopKey)
                                    }
                                    onPointerMove={handleStopDragMove}
                                    onPointerUp={handleStopDragEnd}
                                    onPointerCancel={handleStopDragEnd}
                                    onKeyDown={(event) =>
                                      handleDragHandleKey(event, stopKey)
                                    }
                                  >
                                    <DragGripIcon />
                                  </button>
                                ) : null}

                                <button
                                  type="button"
                                  className={v.menuButton}
                                  aria-label={`Options for ${stop.listing.name}`}
                                  aria-haspopup="menu"
                                  aria-expanded={menuOpen}
                                  onClick={() =>
                                    setOpenStopMenuOrder((current) =>
                                      current === stop.order ? null : stop.order
                                    )
                                  }
                                >
                                  <MoreDotsIcon />
                                </button>
                              </div>
                            </div>

                            {menuOpen ? (
                              <>
                                <button
                                  type="button"
                                  className={v.menuScrim}
                                  aria-label="Close options"
                                  tabIndex={-1}
                                  onClick={() => setOpenStopMenuOrder(null)}
                                />
                                <div className={v.stopMenu} role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    disabled={locked || busy}
                                    onClick={() => {
                                      setOpenStopMenuOrder(null);
                                      void openReplacementOptions(stop.order);
                                    }}
                                  >
                                    <span aria-hidden="true"><LineIcon name="swap" /></span>
                                    Swap for something else
                                  </button>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      toggleLock(stop.order);
                                      setOpenStopMenuOrder(null);
                                    }}
                                  >
                                    <span aria-hidden="true"><LockRouteIcon locked={!locked} /></span>
                                    {locked ? "Unlock stop" : "Lock stop"}
                                    <small>{locked ? "Allow swaps again" : "Keep it when swapping"}</small>
                                  </button>

                                  <a
                                    role="menuitem"
                                    href={getDirectionsUrl(stop.listing)}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={() => setOpenStopMenuOrder(null)}
                                  >
                                    <span aria-hidden="true"><LineIcon name="directions" /></span>
                                    Directions
                                  </a>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={v.stopMenuDanger}
                                    disabled={plan.stops.length <= 1 || busy}
                                    onClick={() => {
                                      setOpenStopMenuOrder(null);
                                      void handleRemoveStop(stop.order);
                                    }}
                                  >
                                    <span aria-hidden="true"><LineIcon name="remove" /></span>
                                    {removingOrder === stop.order ? "Removing…" : "Remove stop"}
                                  </button>
                                </div>
                              </>
                            ) : null}

                            <h3 className={v.name}>{stop.listing.name}</h3>

                            <p className={v.meta}>
                              {[
                                stop.listing.neighbourhood || "Winnipeg",
                                formatCost(stop.estimatedCostCad),
                                `${stop.durationMinutes} min`
                              ].join(" · ")}
                            </p>

                            <button
                              type="button"
                              className={v.detailsToggle}
                              aria-expanded={expanded}
                              onClick={() => toggleStopDetails(stop.order)}
                            >
                              {expanded ? "Hide details" : "Details"}
                              <i aria-hidden="true">
                                <DetailChevron expanded={expanded} />
                              </i>
                            </button>

                            {expanded ? (
                              <div className={v.details}>
                                <div className={v.detailFact}>
                                  <span aria-hidden="true"><StopFactIcon kind="time" /></span>
                                  <div>
                                    <small>Hours or event time</small>
                                    <strong>{stop.listing.timeOrHours}</strong>
                                  </div>
                                </div>

                                <div className={v.detailActions}>
                                  <VisitButton
                                    listing={stop.listing}
                                    fallbackEventDate={plan.date}
                                    compact
                                  />

                                  <Link
                                    className={v.listingLink}
                                    href={`/listings/${stop.listing.slug}`}
                                  >
                                    View listing
                                    <i aria-hidden="true">
                                      <ArrowIcon />
                                    </i>
                                  </Link>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </article>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : (
            <section className="outing-state-card">
              <span aria-hidden="true">✦</span>
              <h2>No trustworthy match yet</h2>
              <p>
                Try another date, a longer outing, a more flexible budget,
                or fewer category requests.
              </p>
              <Link href="/build-outing">Edit outing</Link>
            </section>
          )}

          <section className={v.addStop} aria-label="Add a stop">
            <strong>
              {planStatus === "partial" ? "Fill the missing stop" : "Add a stop"}
            </strong>

            <div>
              {(
                [
                  { kind: "food" as const, label: "Food" },
                  { kind: "event" as const, label: "Event" },
                  { kind: "drinks" as const, label: "Drinks" }
                ]
              ).map((option) => (
                <button
                  type="button"
                  key={option.kind}
                  disabled={
                    addingKind !== null ||
                    replacingOrder !== null ||
                    refreshingUnlocked ||
                    removingOrder !== null ||
                    plan.stops.length >= 5 ||
                    (option.kind === "drinks" && plan.alcoholFree)
                  }
                  onClick={() => {
                    void openAddStopOptions(option.kind);
                  }}
                >
                  <span aria-hidden="true">
                    <AddStopIcon kind={option.kind} />
                  </span>
                  {loadingAddStopOptions && addStopSheetKind === option.kind
                    ? "Finding…"
                    : `+ ${option.label}`}
                </button>
              ))}
            </div>
          </section>

          <button
            type="button"
            className={v.completeCard}
            onClick={openCompletionSheet}
          >
            <span className={v.completeIcon} aria-hidden="true">
              <CompleteRouteIcon />
            </span>
            <span>
              <strong>Been on this outing?</strong>
              <small>Mark the stops you made it to</small>
            </span>
            <i aria-hidden="true">
              <ArrowIcon />
            </i>
          </button>

          <section className={v.more} aria-label="Try different picks">
            <button
              type="button"
              disabled={
                refreshingUnlocked ||
                replacingOrder !== null ||
                addingKind !== null
              }
              onClick={() => {
                void handleRefreshUnlocked();
              }}
            >
              <span
                aria-hidden="true"
                className={refreshingUnlocked ? styles.spinning : undefined}
              >
                <RefreshRouteIcon />
              </span>
              <strong>{refreshingUnlocked ? "Swapping…" : "Swap unlocked stops"}</strong>
              <small>Locked stops stay put</small>
            </button>

            <button
              type="button"
              disabled={status !== "ready"}
              onClick={handleFreshVersion}
            >
              <span aria-hidden="true">
                <SparkleIcon />
              </span>
              <strong>Fresh version</strong>
              <small>Same plan, all new picks</small>
            </button>
          </section>

          <p className={v.fine}>
            Times, travel and prices are estimates. Check hours, tickets and
            directions with the venue before you head out.
          </p>

          {actionMessage ? (
            <div
              className={`${styles.actionToast} ${removedStopUndo ? styles.undoToast : ""}`}
              aria-live="polite"
            >
              <span className={styles.actionToastIcon} aria-hidden="true">
                {removedStopUndo ? "−" : "✓"}
              </span>
              <p>{actionMessage}</p>
              {removedStopUndo ? (
                <button type="button" onClick={handleUndoRemove}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}

          <div className={v.bar}>
            <button
              type="button"
              className={v.share}
              disabled={sharing}
              onClick={() => {
                void handleShareOuting();
              }}
            >
              <span aria-hidden="true"><ShareRouteIcon /></span>
              {sharing ? "Creating link…" : "Share"}
            </button>

            <button
              type="button"
              className={`${v.save} ${saved ? v.saved : ""}`}
              aria-pressed={saved}
              onClick={handleSaveOuting}
            >
              <span aria-hidden="true"><SaveRouteIcon filled={saved} /></span>
              {saved ? "Saved" : "Save outing"}
            </button>
          </div>
        </>
      ) : null}
      {completionSheetOpen &&
      plan &&
      typeof document !== "undefined"
        ? createPortal(
            <div
              className={styles.completionBackdrop}
              onMouseDown={(event) => {
                if (
                  event.target === event.currentTarget &&
                  !loggingCompletion
                ) {
                  setCompletionSheetOpen(false);
                }
              }}
            >
              <section
                className={styles.completionSheet}
                role="dialog"
                aria-modal="true"
                aria-labelledby="completion-sheet-title"
              >
                <span
                  className={styles.completionHandle}
                  aria-hidden="true"
                />

                <button
                  type="button"
                  className={styles.completionClose}
                  aria-label="Close outing completion"
                  disabled={loggingCompletion}
                  onClick={() =>
                    setCompletionSheetOpen(false)
                  }
                >
                  ×
                </button>

                <header className={styles.completionHeader}>
                  <span>MY VENTURE</span>
                  <h2 id="completion-sheet-title">
                    Which stops did you make it to?
                  </h2>
                  <p>
                    Uncheck anything you skipped. Only confirmed stops shape New to Me recommendations.
                  </p>
                </header>

                <div className={styles.completionList}>
                  {plan.stops.map((stop) => {
                    const key =
                      `${stop.listing.type}-${stop.listing.id}`;
                    const selected =
                      completionSelections.includes(key);

                    return (
                      <label
                        className={`${styles.completionStop} ${
                          selected
                            ? styles.completionStopSelected
                            : ""
                        }`}
                        key={key}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() =>
                            toggleCompletionStop(key)
                          }
                        />
                        <span className={styles.completionCheck}>
                          {selected ? "✓" : ""}
                        </span>
                        <span className={styles.completionOrder}>
                          {stop.order}
                        </span>
                        <span className={styles.completionCopy}>
                          <strong>{stop.listing.name}</strong>
                          <small>
                            {stop.startTime}–{stop.endTime} · {stop.listing.neighbourhood || "Winnipeg"}
                          </small>
                        </span>
                      </label>
                    );
                  })}
                </div>

                <footer className={styles.completionFooter}>
                  <span>
                    {completionSelections.length} of {plan.stops.length} selected
                  </span>
                  <button
                    type="button"
                    disabled={
                      loggingCompletion ||
                      completionSelections.length === 0
                    }
                    onClick={handleConfirmCompletion}
                  >
                    {loggingCompletion
                      ? "Saving visits…"
                      : "Add to My Venture"}
                  </button>
                </footer>
              </section>
            </div>,
            document.body
          )
        : null}

      {addStopSheetKind && typeof document !== "undefined"
        ? createPortal(
            <div
              className={styles.addStopSheetBackdrop}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              addingKind === null
            ) {
              setAddStopSheetKind(null);
              setAddStopOptions([]);
            }
          }}
        >
          <section
            className={styles.addStopSheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-stop-sheet-title"
          >
            <span
              className={styles.addStopSheetHandle}
              aria-hidden="true"
            />

            <button
              type="button"
              className={styles.addStopSheetClose}
              aria-label="Close stop options"
              disabled={addingKind !== null}
              onClick={() => {
                setAddStopSheetKind(null);
                setAddStopOptions([]);
              }}
            >
              ×
            </button>

            <header className={styles.addStopSheetHeader}>
              <span>BEST VERIFIED FITS</span>
              <h2 id="add-stop-sheet-title">
                Choose a {addStopSheetKind} stop
              </h2>
              <p>
                Venture checked the timing, route, travel limit, and your preferences.
              </p>
            </header>

            {loadingAddStopOptions ? (
              <div
                className={styles.addStopSheetLoading}
                aria-live="polite"
              >
                {[0, 1, 2].map((item) => (
                  <span key={item} />
                ))}
                <p>Finding stops that genuinely fit...</p>
              </div>
            ) : (
              <div className={styles.addStopOptionList}>
                {addStopOptions.map((option, optionIndex) => (
                  <button
                    type="button"
                    className={styles.addStopOptionCard}
                    key={option.key}
                    disabled={addingKind !== null}
                    style={{
                      animationDelay: `${optionIndex * 70}ms`
                    }}
                    onClick={() => {
                      void handleAddStop(
                        addStopSheetKind,
                        option.key
                      );
                    }}
                  >
                    <span className={styles.addStopOptionNumber}>
                      {optionIndex + 1}
                    </span>

                    <span className={styles.addStopOptionMain}>
                      <small>
                        {option.category} · {option.neighbourhood}
                      </small>
                      <strong>{option.name}</strong>
                      <em>{option.subtitle}</em>

                      <span className={styles.addStopOptionFacts}>
                        <i>
                          {option.startTime}–{option.endTime}
                        </i>
                        <i>{option.positionLabel}</i>
                        <i>
                          {option.travelMinutes} min route travel
                        </i>
                      </span>

                      <span className={styles.addStopOptionFit}>
                        Fits the current time window and keeps the route moving smoothly.
                      </span>
                    </span>

                    <span className={styles.addStopOptionPrice}>
                      <small>EST.</small>
                      <strong>
                        {formatCost(option.estimatedCostCad)}
                      </strong>
                      <i aria-hidden="true">
                        {addingKind === addStopSheetKind
                          ? "…"
                          : <ArrowIcon />}
                      </i>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!loadingAddStopOptions && addStopOptions.length > 0 ? (
              <p className={styles.addStopSheetNote}>
                Choose one option. Venture will insert it in the correct place and refresh the whole route.
              </p>
            ) : null}
          </section>
            </div>,
            document.body
          )
        : null}

      {replacementSheetOrder !== null && typeof document !== "undefined"
        ? createPortal(
            <div
              className={styles.addStopSheetBackdrop}
              onMouseDown={(event) => {
                if (
                  event.target === event.currentTarget &&
                  applyingReplacementKey === null
                ) {
                  setReplacementSheetOrder(null);
                  setReplacementOptions([]);
                }
              }}
            >
              <section
                className={`${styles.addStopSheet} ${styles.replacementSheet}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="replacement-sheet-title"
              >
                <span
                  className={styles.addStopSheetHandle}
                  aria-hidden="true"
                />

                <button
                  type="button"
                  className={styles.addStopSheetClose}
                  aria-label="Close replacement options"
                  disabled={applyingReplacementKey !== null}
                  onClick={() => {
                    setReplacementSheetOrder(null);
                    setReplacementOptions([]);
                  }}
                >
                  ×
                </button>

                <header className={styles.addStopSheetHeader}>
                  <span>SWAP THIS STOP</span>
                  <h2 id="replacement-sheet-title">
                    Choose a better fit
                  </h2>
                  <p>
                    Each option keeps the same route position and has been checked against timing, budget, and travel.
                  </p>
                </header>

                {loadingReplacementOptions ? (
                  <div
                    className={styles.addStopSheetLoading}
                    aria-live="polite"
                  >
                    {[0, 1, 2].map((item) => (
                      <span key={item} />
                    ))}
                    <p>Finding alternatives...</p>
                  </div>
                ) : (
                  <div className={styles.addStopOptionList}>
                    {replacementOptions.map((option, optionIndex) => (
                      <button
                        type="button"
                        className={`${styles.addStopOptionCard} ${styles.replacementOptionCard}`}
                        key={option.key}
                        disabled={applyingReplacementKey !== null}
                        style={{
                          animationDelay: `${optionIndex * 70}ms`
                        }}
                        onClick={() => applyReplacementOption(option)}
                      >
                        <span className={styles.addStopOptionNumber}>
                          {optionIndex + 1}
                        </span>

                        <span className={styles.addStopOptionMain}>
                          <small>
                            {option.category} · {option.neighbourhood}
                          </small>
                          <strong>{option.name}</strong>
                          <em>{option.subtitle}</em>

                          <span className={styles.addStopOptionFacts}>
                            <i>
                              {option.startTime}–{option.endTime}
                            </i>
                            <i>
                              {option.travelMinutes === null
                                ? "First stop"
                                : `${option.travelMinutes} min from previous`}
                            </i>
                          </span>

                          <span className={styles.addStopOptionFit}>
                            Keeps this part of the outing in the same time window.
                          </span>
                        </span>

                        <span className={styles.addStopOptionPrice}>
                          <small>EST.</small>
                          <strong>
                            {formatCost(option.estimatedCostCad)}
                          </strong>
                          <i aria-hidden="true">
                            {applyingReplacementKey === option.key ? (
                              "…"
                            ) : (
                              <ArrowIcon />
                            )}
                          </i>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {!loadingReplacementOptions && replacementOptions.length > 0 ? (
                  <p className={styles.addStopSheetNote}>
                    Pick one option. Venture will update the map, timing, saved outing, and share data.
                  </p>
                ) : null}
              </section>
            </div>,
            document.body
          )
        : null}

    </main>
  );
}
