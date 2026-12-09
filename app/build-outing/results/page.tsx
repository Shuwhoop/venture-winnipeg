"use client";

import type {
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

import styles from "./results-refresh.module.css";
import v from "./results-v5.module.css";
import { PlanSummaryCard } from "./plan-summary-card";

import {
  trackBetaEvent
} from "@/lib/beta/client";

import {
  GENERATED_OUTING_KEY,
  OUTING_DRAFT_KEY,
  parseOutingDraft,
  type OutingDraft,
  type StopKind
} from "@/lib/outings/outing-draft";

import {
  getOutingStopKey,
  reorderOutingPlan
} from "@/lib/outing-reorder";

import {
  repairOutingSchedule,
  validateOutingSchedule
} from "@/lib/outing-schedule-validation";

import {
  isOutingSaved,
  removeSavedOuting,
  saveOuting,
  type GeneratedOutingPlan
} from "@/lib/saved-outings";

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
  ReorderRouteIcon,
  ShareRouteIcon
} from "./results-icons";
import {
  shareOuting
} from "./share-outing";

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

  const [
    routeEditMode,
    setRouteEditMode
  ] = useState(false);

  const [
    draggingStopKey,
    setDraggingStopKey
  ] = useState<string | null>(null);

  const draggingStopKeyRef =
    useRef<string | null>(null);

  const planRef =
    useRef<GeneratedOutingPlan | null>(null);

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
          await fetch(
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
        setRouteEditMode(false);
        setDraggingStopKey(null);
        draggingStopKeyRef.current = null;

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

  useEffect(() => {
    void generateOuting();
  }, [generateOuting]);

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

        window.localStorage.setItem(
          OUTING_DRAFT_KEY,
          JSON.stringify(nextDraft)
        );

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
      saveOuting(nextPlan);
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

    saveOuting(plan);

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
      await fetch(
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
      const response = await fetch(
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
      const response = await fetch(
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
      const response = await fetch(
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
        ? "Route order updated. Travel and timing were recalculated."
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

  function handleStopDragStart(
    event: ReactPointerEvent<HTMLButtonElement>,
    stopKey: string
  ) {
    if (!routeEditMode) {
      return;
    }

    event.currentTarget.setPointerCapture(
      event.pointerId
    );
    draggingStopKeyRef.current = stopKey;
    setDraggingStopKey(stopKey);
    document.body.classList.add(
      "venture-route-reordering"
    );
    setActionMessage(
      "Drag the stop to its new position."
    );
  }

  function handleStopDragMove(
    event: ReactPointerEvent<HTMLButtonElement>
  ) {
    const sourceKey = draggingStopKeyRef.current;

    if (!sourceKey) {
      return;
    }

    if (event.clientY < 110) {
      window.scrollBy({ top: -12, behavior: "auto" });
    } else if (
      event.clientY > window.innerHeight - 130
    ) {
      window.scrollBy({ top: 12, behavior: "auto" });
    }

    const target = document
      .elementFromPoint(
        event.clientX,
        event.clientY
      )
      ?.closest<HTMLElement>(
        "[data-venture-stop-key]"
      );
    const targetKey =
      target?.dataset.ventureStopKey;

    if (!targetKey || targetKey === sourceKey) {
      return;
    }

    moveStopToTarget(
      sourceKey,
      targetKey
    );
  }

  function handleStopDragEnd(
    event: ReactPointerEvent<HTMLButtonElement>
  ) {
    if (
      event.currentTarget.hasPointerCapture(
        event.pointerId
      )
    ) {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    }

    const hadActiveDrag =
      draggingStopKeyRef.current !== null;

    draggingStopKeyRef.current = null;
    setDraggingStopKey(null);
    document.body.classList.remove(
      "venture-route-reordering"
    );

    if (hadActiveDrag) {
      setActionMessage(
        "Route order updated. Venture recalculated travel and timing."
      );
    }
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

  async function handleShareOuting() {
    if (!plan || sharing) {
      return;
    }

    try {
      const message =
        await shareOuting(plan, {
          storedDraft:
            window.localStorage.getItem(
              OUTING_DRAFT_KEY
            ),
          parseDraft: parseOutingDraft,
          shareText: buildShareText(plan),
          fetchShareLink: (input, init) =>
            fetch(input, init),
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
            ? planStatus === "complete"
              ? "YOUR OUTING IS READY"
              : planStatus === "partial"
                ? "ALMOST READY"
                : "NO ROUTE YET"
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
            No outing setup found
          </h2>

          <p>
            Choose how Venture should
            build the route before
            generating a plan.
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
            <section className={v.notes} aria-label="Things to know">
              {allWarnings.map((warning) => (
                <p key={warning}>
                  <span aria-hidden="true">!</span>
                  {warning}
                </p>
              ))}
            </section>
          ) : null}

          {visibleScheduleIssues.length > 0 ? (
            <section className={v.check} aria-live="polite">
              <strong>
                {visibleScheduleIssues.some(
                  (issue) => issue.severity === "critical"
                )
                  ? "This order needs attention"
                  : "A few timing details to check"}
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
                  Fix the timing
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

                <button
                  type="button"
                  className={v.toolButton}
                  aria-pressed={routeEditMode}
                  onClick={() => {
                    const nextMode = !routeEditMode;
                    setRouteEditMode(nextMode);
                    draggingStopKeyRef.current = null;
                    setDraggingStopKey(null);
                    document.body.classList.remove(
                      "venture-route-reordering"
                    );
                    setActionMessage(
                      nextMode
                        ? "Route editing is on. Drag the grip or use the arrow buttons."
                        : "Route order saved."
                    );
                  }}
                >
                  {routeEditMode ? "Done" : "Reorder"}
                </button>
              </div>

              <div id="outing-route-map" className={showRouteMap ? v.map : undefined}>
                {showRouteMap ? <OutingRouteMap plan={plan} /> : null}
              </div>

              {routeEditMode ? (
                <p className={v.editNotice} role="status">
                  <span aria-hidden="true"><ReorderRouteIcon /></span>
                  Hold the dotted grip and drag, or use the arrows. Times, travel and the map update for you.
                </p>
              ) : null}

              <ol className={v.timeline}>
                {plan.stops.map((stop, stopIndex) => {
                  const kind = getStopKind(stop);
                  const expanded = expandedOrders.includes(stop.order);
                  const locked = lockedOrders.includes(stop.order);

                  return (
                    <li
                      id={getStopDomId(stop)}
                      className={`${v.stop} ${v[`kind-${kind}`]} ${
                        routeEditMode ? styles.reorderableStop : ""
                      } ${
                        draggingStopKey === getOutingStopKey(stop)
                          ? styles.draggingStop
                          : ""
                      }`}
                      key={getOutingStopKey(stop)}
                      data-venture-stop-key={getOutingStopKey(stop)}
                      style={{
                        animationDelay: `${Math.min(stopIndex, 6) * 70}ms`
                      }}
                    >
                      {stop.travelFromPreviousMinutes !== null ? (
                        <p className={v.leg}>
                          <span aria-hidden="true">
                            <TravelModeIcon mode={plan.transportation} />
                          </span>
                          {stop.travelFromPreviousMinutes} min {plan.transportation.toLowerCase()}
                        </p>
                      ) : null}

                      <div className={v.stopRow}>
                        <div className={v.rail} aria-hidden="true">
                          <span>{stop.order}</span>
                          <i />
                        </div>

                        <article className={v.card}>
                          {routeEditMode ? (
                            <div className={styles.routeDragTools}>
                              <button
                                type="button"
                                className={styles.routeDragHandle}
                                aria-label={`Drag ${stop.listing.name} to reorder the outing`}
                                onPointerDown={(event) =>
                                  handleStopDragStart(
                                    event,
                                    getOutingStopKey(stop)
                                  )
                                }
                                onPointerMove={handleStopDragMove}
                                onPointerUp={handleStopDragEnd}
                                onPointerCancel={handleStopDragEnd}
                              >
                                <span aria-hidden="true">
                                  <i />
                                  <i />
                                  <i />
                                  <i />
                                  <i />
                                  <i />
                                </span>
                              </button>

                              <div className={styles.routeMoveButtons}>
                                <button
                                  type="button"
                                  aria-label={`Move ${stop.listing.name} earlier`}
                                  disabled={stopIndex === 0}
                                  onClick={() =>
                                    moveStopByDirection(
                                      getOutingStopKey(stop),
                                      -1
                                    )
                                  }
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${stop.listing.name} later`}
                                  disabled={stopIndex === plan.stops.length - 1}
                                  onClick={() =>
                                    moveStopByDirection(
                                      getOutingStopKey(stop),
                                      1
                                    )
                                  }
                                >
                                  ↓
                                </button>
                              </div>
                            </div>
                          ) : null}

                          <div className={v.media}>
                            {stop.listing.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={stop.listing.imageUrl} alt="" loading="lazy" />
                            ) : (
                              <span aria-hidden="true">
                                <AddStopIcon kind={kind} />
                              </span>
                            )}
                          </div>

                          <div className={v.body}>
                            <div className={v.cardTop}>
                              <small className={v.when}>
                                {formatStopClock(stop.startTime)} · {getKindWord(kind)}
                                {locked ? " · Locked" : ""}
                              </small>

                              <button
                                type="button"
                                className={v.menuButton}
                                aria-label={`Edit ${stop.listing.name}`}
                                aria-expanded={openStopMenuOrder === stop.order}
                                onClick={() =>
                                  setOpenStopMenuOrder((current) =>
                                    current === stop.order ? null : stop.order
                                  )
                                }
                              >
                                <span aria-hidden="true">•••</span>
                              </button>
                            </div>

                            {openStopMenuOrder === stop.order ? (
                            <div className={styles.stopMenuPanel}>
                              <button
                                type="button"
                                disabled={
                                  lockedOrders.includes(stop.order) ||
                                  loadingReplacementOptions ||
                                  replacingOrder !== null ||
                                  refreshingUnlocked ||
                                  removingOrder !== null
                                }
                                onClick={() => {
                                  void openReplacementOptions(stop.order);
                                }}
                              >
                                <span aria-hidden="true"><LineIcon name="swap" /></span>
                                Replace stop
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  toggleStopDetails(stop.order);
                                  setOpenStopMenuOrder(null);
                                }}
                              >
                                <span aria-hidden="true"><LineIcon name="details" /></span>
                                {expanded ? "Hide details" : "View details"}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setRouteEditMode(true);
                                  setOpenStopMenuOrder(null);
                                  setActionMessage(
                                    "Route editing is on. Drag the grip or use the arrow buttons."
                                  );
                                }}
                              >
                                <span aria-hidden="true"><LineIcon name="move" /></span>
                                Move in route
                              </button>

                              <a
                                href={getDirectionsUrl(stop.listing)}
                                target="_blank"
                                rel="noreferrer"
                                onClick={() => setOpenStopMenuOrder(null)}
                              >
                                <span aria-hidden="true"><LineIcon name="directions" /></span>
                                Open directions
                              </a>

                              <button
                                type="button"
                                className={styles.stopMenuRemove}
                                disabled={
                                  plan.stops.length <= 1 ||
                                  removingOrder !== null
                                }
                                onClick={() => {
                                  setOpenStopMenuOrder(null);
                                  void handleRemoveStop(stop.order);
                                }}
                              >
                                <span aria-hidden="true"><LineIcon name="remove" /></span>
                                Remove stop
                              </button>
                            </div>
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
                            <div className={styles.stopDetailsPanel}>
                              <div className={styles.hoursRow}>
                                <span aria-hidden="true"><StopFactIcon kind="time" /></span>
                                <div>
                                  <small>Hours or event time</small>
                                  <strong>
                                    {stop.listing.timeOrHours}
                                  </strong>
                                </div>
                              </div>

                              <div className="outing-stop-controls">
                                <button
                                  type="button"
                                  className={
                                    lockedOrders.includes(
                                      stop.order
                                    )
                                      ? "locked"
                                      : ""
                                  }
                                  aria-pressed={
                                    lockedOrders.includes(
                                      stop.order
                                    )
                                  }
                                  onClick={() =>
                                    toggleLock(
                                      stop.order
                                    )
                                  }
                                >
                                  <span aria-hidden="true">
                                    <LockRouteIcon
                                      locked={lockedOrders.includes(stop.order)}
                                    />
                                  </span>

                                  {lockedOrders.includes(
                                    stop.order
                                  )
                                    ? "Locked"
                                    : "Lock stop"}
                                </button>

                                <button
                                  type="button"
                                  disabled={
                                    lockedOrders.includes(
                                      stop.order
                                    ) ||
                                    replacingOrder !== null ||
                                    refreshingUnlocked ||
                                    addingKind !== null ||
                                    removingOrder !== null
                                  }
                                  onClick={() => {
                                    void openReplacementOptions(
                                      stop.order
                                    );
                                  }}
                                >
                                  <span aria-hidden="true">
                                    ↻
                                  </span>

                                  {loadingReplacementOptions &&
                                  replacementSheetOrder === stop.order
                                    ? "Finding options..."
                                    : `Replace ${kind}`}
                                </button>


                                <button
                                  type="button"
                                  className={styles.removeStopButton}
                                  disabled={
                                    plan.stops.length <= 1 ||
                                    replacingOrder !== null ||
                                    refreshingUnlocked ||
                                    addingKind !== null ||
                                    removingOrder !== null
                                  }
                                  onClick={() => {
                                    void handleRemoveStop(
                                      stop.order
                                    );
                                  }}
                                >
                                  <span aria-hidden="true">
                                    −
                                  </span>

                                  {removingOrder === stop.order
                                    ? "Removing..."
                                    : "Remove stop"}
                                </button>
                              </div>

                              <VisitButton
                                listing={stop.listing}
                                fallbackEventDate={plan.date}
                                compact
                              />

                              <Link
                                className="outing-stop-link"
                                href={`/listings/${stop.listing.slug}`}
                              >
                                <span>View full listing</span>
                                <i aria-hidden="true">→</i>
                              </Link>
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

          <section className={v.more} aria-label="More options">
            <button type="button" onClick={openCompletionSheet}>
              <span aria-hidden="true"><CompleteRouteIcon /></span>
              <span>
                <strong>Mark complete</strong>
                <small>Tell Venture where you went</small>
              </span>
            </button>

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
              <span>
                <strong>{refreshingUnlocked ? "Swapping…" : "Swap unlocked stops"}</strong>
                <small>Keep locked stops, change the rest</small>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void generateOuting();
              }}
            >
              <span aria-hidden="true">↻</span>
              <span>
                <strong>Build a fresh version</strong>
                <small>Same plan, new picks</small>
              </span>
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
                          : "→"}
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
                            {applyingReplacementKey === option.key ? "…" : "→"}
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
