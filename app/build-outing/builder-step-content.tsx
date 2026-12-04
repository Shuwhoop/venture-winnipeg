import {
  PlanningModeIllustration
} from "@/components/planning-mode-illustration";

import NeighbourhoodPicker from "@/components/neighbourhood-picker";

import {
  CountStepper
} from "./count-stepper";

import {
  budgetOptions,
  buildMethods,
  discoveryPreferenceOptions,
  durationOptions,
  formatAnchorTime,
  formatMix,
  getBudgetLabel,
  getInterestIcon,
  getMixTotal,
  getTodayInputValue,
  groupPriorities,
  groupVibes,
  isFutureOuting,
  maxTravelOptions,
  soloPaces,
  soloVibes,
  stopKindDetails,
  transportationOptions,
  type AnchorOption,
  type BuildMethod,
  type DiscoveryPreference,
  type GroupPriority,
  type GroupVibe,
  type PlanningMode,
  type SoloPace,
  type SoloVibe,
  type StopKind,
  type StopMix
} from "./builder-model";

import type {
  BudgetPreference
} from "@/lib/profile-preferences";

import styles from
  "./build-outing-experience.module.css";

export type BuilderStepState = {
  planningMode: PlanningMode | null;
  buildMethod: BuildMethod | null;
  outingDate: string;
  startTime: string;
  duration: string;
  totalStops: number;
  allowedKinds: StopKind[];
  stopMix: StopMix;
  alcoholFree: boolean;
  anchorQuery: string;
  anchorKindFilter: StopKind | "all";
  anchorLoading: boolean;
  anchorError: string;
  anchorListingKey: string | null;
  soloVibe: SoloVibe | null;
  soloPace: SoloPace | null;
  groupVibe: GroupVibe | null;
  groupPriority: GroupPriority | null;
  partySize: number;
  selectedInterests: string[];
  discoveryPreference: DiscoveryPreference;
  mustIncludeText: string;
  avoidText: string;
  budget: BudgetPreference;
  selectedNeighbourhoods: string[];
  transportation: string;
  maxTravelMinutes: number;
};

export type BuilderStepDerived = {
  filteredAnchorOptions: AnchorOption[];
  selectedAnchor: AnchorOption | null;
  profileDisplayName: string;
  availableInterests: string[];
  effectiveDiscoveryPreference: DiscoveryPreference;
  mustIncludeTerms: string[];
  avoidTerms: string[];
  selectedExperienceTitle: string | null;
};

export type BuilderStepActions = {
  selectPlanningMode: (mode: PlanningMode) => void;
  selectBuildMethod: (method: BuildMethod) => void;
  setOutingDate: (value: string) => void;
  setStartTime: (value: string) => void;
  setDuration: (value: string) => void;
  changeTotalStops: (difference: number) => void;
  toggleAllowedKind: (kind: StopKind) => void;
  updateMix: (
    key: keyof StopMix,
    value: number
  ) => void;
  setAnchorQuery: (value: string) => void;
  setAnchorKindFilter: (
    value: StopKind | "all"
  ) => void;
  setAnchorListingKey: (value: string) => void;
  setSoloVibe: (value: SoloVibe) => void;
  setSoloPace: (value: SoloPace) => void;
  changePartySize: (difference: number) => void;
  selectGroupVibe: (value: GroupVibe) => void;
  setGroupPriority: (value: GroupPriority) => void;
  resetInterests: () => void;
  toggleInterest: (value: string) => void;
  setDiscoveryPreference: (
    value: DiscoveryPreference
  ) => void;
  setMustIncludeText: (value: string) => void;
  setAvoidText: (value: string) => void;
  setBudget: (value: BudgetPreference) => void;
  toggleNeighbourhood: (value: string) => void;
  setTransportation: (value: string) => void;
  setMaxTravelMinutes: (value: number) => void;
  setAlcoholFree: (value: boolean) => void;
  editReviewStep: (step: number) => void;
};

type BuilderStepContentProps = {
  currentStep: number;
  state: BuilderStepState;
  derived: BuilderStepDerived;
  actions: BuilderStepActions;
};

function PlanningModeStep({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  return (
    <section
      className="mode-choice-stage"
      aria-label="Choose planning mode"
    >
      {(["solo", "group"] as const).map((mode) => {
        const solo = mode === "solo";
        const selected =
          state.planningMode === mode;

        return (
          <button
            type="button"
            key={mode}
            className={`mode-choice-card mode-choice-${mode} ${selected ? "selected" : ""}`}
            aria-pressed={selected}
            onClick={() =>
              actions.selectPlanningMode(mode)
            }
          >
            <PlanningModeIllustration
              mode={mode}
              selected={selected}
            />

            <div className="mode-choice-copy">
              <span className="mode-choice-label">
                {solo ? "SOLO" : "GROUP"}
              </span>
              <strong>
                {solo
                  ? "Explore on my own"
                  : "Plan for other people"}
              </strong>
              <small>
                {solo
                  ? "Venture will focus on comfort, pace, and places that feel natural alone."
                  : "Venture will consider group size, occasion, consensus, budget, and travel."}
              </small>
            </div>

            <span className="mode-choice-check">
              {selected ? "✓" : ""}
            </span>
          </button>
        );
      })}
    </section>
  );
}

function BuildMethodStep({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  return (
    <section className="outing-build-method-grid">
      {buildMethods.map((method) => {
        const selected =
          state.buildMethod === method.id;

        return (
          <button
            type="button"
            key={method.id}
            className={selected ? "selected" : ""}
            aria-pressed={selected}
            onClick={() =>
              actions.selectBuildMethod(method.id)
            }
          >
            <span aria-hidden="true">
              {method.icon}
            </span>
            <div className="outing-build-method-copy">
              <strong>{method.title}</strong>
              <small>{method.description}</small>
            </div>
            <span
              className="outing-build-method-arrow"
              aria-hidden="true"
            >
              →
            </span>
          </button>
        );
      })}
    </section>
  );
}

function ScheduleStep({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  return (
    <section className="wizard-compact-panel">
      <p className="outing-time-note">
        All times are in Winnipeg.
      </p>
      <div className="wizard-date-grid">
        <label>
          <span>Date</span>
          <input
            type="date"
            min={getTodayInputValue()}
            value={state.outingDate}
            onChange={(event) =>
              actions.setOutingDate(
                event.target.value
              )
            }
          />
        </label>
        <label>
          <span>Start time</span>
          <input
            type="time"
            value={state.startTime}
            onChange={(event) =>
              actions.setStartTime(
                event.target.value
              )
            }
          />
        </label>
      </div>

      {state.outingDate &&
      state.startTime &&
      !isFutureOuting(
        state.outingDate,
        state.startTime
      ) ? (
        <p
          className="outing-flow-error"
          role="status"
        >
          That time has passed. Choose a later time or another day.
        </p>
      ) : null}

      <div className="wizard-small-grid">
        {durationOptions.map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={
              state.duration === option
            }
            className={
              state.duration === option
                ? "selected"
                : ""
            }
            onClick={() =>
              actions.setDuration(option)
            }
          >
            <strong>{option}</strong>
            <small>Outing window</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function RouteShapeStep({
  state,
  derived,
  actions
}: Omit<
  BuilderStepContentProps,
  "currentStep"
>) {
  if (state.buildMethod === "surprise") {
    return (
      <section className="outing-shape-panel">
        <div className="outing-total-stops-card">
          <div>
            <span>TOTAL STOPS</span>
            <strong>How many places?</strong>
            <small>
              Venture will create a sensible order from your allowed categories.
            </small>
          </div>
          <div className="outing-stepper">
            <button
              type="button"
              aria-label="Decrease total stops"
              onClick={() =>
                actions.changeTotalStops(-1)
              }
            >
              −
            </button>
            <output>{state.totalStops}</output>
            <button
              type="button"
              aria-label="Increase total stops"
              onClick={() =>
                actions.changeTotalStops(1)
              }
            >
              +
            </button>
          </div>
        </div>

        <div className="outing-kind-toggle-grid">
          {(["food", "event", "drinks"] as StopKind[]).map((kind) => {
            const details =
              stopKindDetails[kind];
            const selected =
              state.allowedKinds.includes(kind);
            const disabled =
              kind === "drinks" &&
              state.alcoholFree;

            return (
              <button
                type="button"
                key={kind}
                disabled={disabled}
                className={selected ? "selected" : ""}
                aria-pressed={selected}
                onClick={() =>
                  actions.toggleAllowedKind(kind)
                }
              >
                <span aria-hidden="true">
                  {details.icon}
                </span>
                <strong>{details.label}</strong>
                <small>
                  {disabled
                    ? "Unavailable in an alcohol-free outing"
                    : "Allow Venture to use this category"}
                </small>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  if (state.buildMethod === "mix") {
    return (
      <section className="outing-shape-panel">
        <div className="outing-composition-summary">
          <span>EXACT MIX</span>
          <strong>{formatMix(state.stopMix)}</strong>
          <small>
            {getMixTotal(state.stopMix)} of 5 possible stops selected
          </small>
        </div>
        <StopMixControls
          state={state}
          actions={actions}
        />
      </section>
    );
  }

  if (state.buildMethod !== "anchor") {
    return null;
  }

  return (
    <section className="outing-anchor-builder">
      <div className="outing-anchor-tools">
        <label>
          <span>Search published listings</span>
          <input
            type="search"
            value={state.anchorQuery}
            placeholder="Restaurant, event, bar, neighbourhood..."
            onChange={(event) =>
              actions.setAnchorQuery(
                event.target.value
              )
            }
          />
        </label>

        <div className="outing-anchor-filters">
          {(["all", "food", "event", "drinks"] as const).map((kind) => (
            <button
              type="button"
              key={kind}
              aria-pressed={
                state.anchorKindFilter === kind
              }
              className={
                state.anchorKindFilter === kind
                  ? "selected"
                  : ""
              }
              onClick={() =>
                actions.setAnchorKindFilter(kind)
              }
            >
              {kind === "all"
                ? "All"
                : stopKindDetails[kind].label}
            </button>
          ))}
        </div>
      </div>

      {state.anchorLoading ? (
        <div className="outing-anchor-state">
          <span
            className="outing-loading-spinner"
            aria-hidden="true"
          />
          <p>Loading published Venture listings...</p>
        </div>
      ) : null}

      {state.anchorError ? (
        <div className="outing-anchor-state error">
          <strong>Could not load listings</strong>
          <p>{state.anchorError}</p>
        </div>
      ) : null}

      {!state.anchorLoading &&
      !state.anchorError ? (
        <div className="outing-anchor-list">
          {derived.filteredAnchorOptions.length > 0 ? (
            derived.filteredAnchorOptions.map((option) => {
              const selected =
                state.anchorListingKey === option.key;

              return (
                <button
                  type="button"
                  key={option.key}
                  className={selected ? "selected" : ""}
                  aria-pressed={selected}
                  onClick={() =>
                    actions.setAnchorListingKey(
                      option.key
                    )
                  }
                >
                  <span className={`outing-anchor-kind kind-${option.kind}`}>
                    {stopKindDetails[option.kind].icon}
                  </span>
                  <span className="outing-anchor-copy">
                    <strong>{option.name}</strong>
                    <small>
                      {option.category} • {option.neighbourhood}
                    </small>
                    <i>
                      {formatAnchorTime(option)} • {option.price}
                    </i>
                  </span>
                  <span className="outing-anchor-check">
                    {selected ? "✓" : ""}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="outing-anchor-state">
              <strong>No matching published listings</strong>
              <p>Try another search or category.</p>
            </div>
          )}
        </div>
      ) : null}

      {derived.selectedAnchor ? (
        <section className="outing-anchor-addons">
          <div className="outing-anchor-selected">
            <span>STARTING POINT</span>
            <strong>{derived.selectedAnchor.name}</strong>
            <small>
              Add up to four more stops around this listing.
            </small>
          </div>
          <StopMixControls
            state={state}
            actions={actions}
          />
        </section>
      ) : null}
    </section>
  );
}

function StopMixControls({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  return (
    <div className="outing-count-grid">
      <CountStepper
        kind="food"
        value={state.stopMix.food}
        onChange={(value) =>
          actions.updateMix("food", value)
        }
      />
      <CountStepper
        kind="event"
        value={state.stopMix.events}
        onChange={(value) =>
          actions.updateMix("events", value)
        }
      />
      <CountStepper
        kind="drinks"
        value={state.stopMix.drinks}
        disabled={state.alcoholFree}
        onChange={(value) =>
          actions.updateMix("drinks", value)
        }
      />
    </div>
  );
}

function PersonalizationStep({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  if (state.planningMode === "solo") {
    return (
      <section className="outing-personalization-panel mood-stage-panel">
        <div className="outing-personalization-heading">
          <span>SOLO MOOD</span>
          <strong>What would feel good tonight?</strong>
        </div>
        <div className="outing-experience-grid">
          {soloVibes.map((option) => (
            <button
              type="button"
              key={option.id}
              aria-pressed={
                state.soloVibe === option.id
              }
              className={
                state.soloVibe === option.id
                  ? "selected"
                  : ""
              }
              onClick={() =>
                actions.setSoloVibe(option.id)
              }
            >
              <span aria-hidden="true">{option.icon}</span>
              <span className="outing-experience-copy">
                <strong>{option.title}</strong>
                <small>{option.description}</small>
              </span>
            </button>
          ))}
        </div>

        <div className="outing-personalization-heading secondary">
          <span>SOLO PACE</span>
          <strong>How quickly should the night move?</strong>
        </div>
        <div className="outing-choice-strip">
          {soloPaces.map((option) => (
            <button
              type="button"
              key={option.id}
              aria-pressed={
                state.soloPace === option.id
              }
              className={
                state.soloPace === option.id
                  ? "selected"
                  : ""
              }
              onClick={() =>
                actions.setSoloPace(option.id)
              }
            >
              <span className="outing-experience-copy">
                <strong>{option.title}</strong>
                <small>{option.description}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (state.planningMode !== "group") {
    return null;
  }

  return (
    <section className="outing-personalization-panel mood-stage-panel">
      <div className="outing-party-size-card">
        <div>
          <span>GROUP SIZE</span>
          <strong>How many people?</strong>
          <small>
            Venture will show both per-person and group estimates.
          </small>
        </div>
        <div className="outing-stepper">
          <button
            type="button"
            aria-label="Decrease group size"
            onClick={() =>
              actions.changePartySize(-1)
            }
          >
            −
          </button>
          <output>{state.partySize}</output>
          <button
            type="button"
            aria-label="Increase group size"
            onClick={() =>
              actions.changePartySize(1)
            }
          >
            +
          </button>
        </div>
      </div>

      <div className="outing-personalization-heading">
        <span>OCCASION</span>
        <strong>What kind of group night?</strong>
      </div>
      <div className="outing-experience-grid">
        {groupVibes.map((option) => (
          <button
            type="button"
            key={option.id}
            aria-pressed={
              state.groupVibe === option.id
            }
            className={
              state.groupVibe === option.id
                ? "selected"
                : ""
            }
            onClick={() =>
              actions.selectGroupVibe(option.id)
            }
          >
            <span aria-hidden="true">{option.icon}</span>
            <span className="outing-experience-copy">
              <strong>{option.title}</strong>
              <small>{option.description}</small>
            </span>
          </button>
        ))}
      </div>

      <div className="outing-personalization-heading secondary">
        <span>GROUP PRIORITY</span>
        <strong>What should Venture protect most?</strong>
      </div>
      <div className="outing-choice-strip">
        {groupPriorities.map((option) => (
          <button
            type="button"
            key={option.id}
            aria-pressed={
              state.groupPriority === option.id
            }
            className={
              state.groupPriority === option.id
                ? "selected"
                : ""
            }
            onClick={() =>
              actions.setGroupPriority(option.id)
            }
          >
            <span className="outing-experience-copy">
              <strong>{option.title}</strong>
              <small>{option.description}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function InterestsStep({
  state,
  derived,
  actions
}: Omit<
  BuilderStepContentProps,
  "currentStep"
>) {
  return (
    <section className="wizard-compact-panel interest-stage-panel">
      <div className="profile-default-row">
        <p>
          Starting with{" "}
          <strong>
            {derived.profileDisplayName || "your"}
            &apos;s Profile
          </strong>
        </p>
        <button
          type="button"
          onClick={actions.resetInterests}
        >
          Reset
        </button>
      </div>

      <div className="interest-stage-note">
        <span aria-hidden="true">✨</span>
        <div>
          <strong>Build your flavour</strong>
          <small>
            Pick as many interests as you like. Venture will use them to shape the route.
          </small>
        </div>
      </div>

      <div className="interest-compact-grid">
        {derived.availableInterests.map((interest) => {
          const selected =
            state.selectedInterests.includes(interest);

          return (
            <button
              type="button"
              key={interest}
              aria-pressed={selected}
              className={selected ? "selected" : ""}
              onClick={() =>
                actions.toggleInterest(interest)
              }
            >
              <span
                className="interest-chip-icon"
                aria-hidden="true"
              >
                {getInterestIcon(interest)}
              </span>
              <span className="interest-chip-label">
                {interest}
              </span>
              <span
                className="interest-chip-check"
                aria-hidden="true"
              >
                {selected ? "✓" : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className={styles.discoveryPreferencePanel}>
        <div className={styles.discoveryPreferenceHeading}>
          <span>NEW TO ME</span>
          <strong>
            Should Venture avoid places you have already tried?
          </strong>
          <small>
            Only confirmed visits count. Saved or viewed listings are never treated as visited.
          </small>
        </div>
        <div className={styles.discoveryPreferenceGrid}>
          {discoveryPreferenceOptions.map((option) => {
            const selected =
              derived.effectiveDiscoveryPreference ===
              option.id;

            return (
              <button
                type="button"
                key={option.id}
                className={
                  selected
                    ? styles.discoveryPreferenceSelected
                    : ""
                }
                aria-pressed={selected}
                onClick={() =>
                  actions.setDiscoveryPreference(
                    option.id
                  )
                }
              >
                <span aria-hidden="true">{option.icon}</span>
                <div>
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </div>
                <i aria-hidden="true">
                  {selected ? "✓" : ""}
                </i>
              </button>
            );
          })}
        </div>

        {derived.effectiveDiscoveryPreference === "new-only" &&
        state.discoveryPreference !== "new-only" ? (
          <p className={styles.discoveryPhraseNotice}>
            Venture recognized your request for somewhere you have not gone and switched on New to Me.
          </p>
        ) : null}
      </div>

      <div className="outing-custom-preferences">
        <label>
          <span>Must include</span>
          <input
            type="text"
            value={state.mustIncludeText}
            placeholder="Example: sushi, bowling"
            onChange={(event) =>
              actions.setMustIncludeText(
                event.target.value
              )
            }
          />
          <small>
            Separate ideas with commas. Venture will strongly prioritize them.
          </small>
        </label>
        <label>
          <span>Avoid</span>
          <input
            type="text"
            value={state.avoidText}
            placeholder="Example: clubs, spicy food"
            onChange={(event) =>
              actions.setAvoidText(
                event.target.value
              )
            }
          />
          <small>
            Listings that clearly match these terms are removed.
          </small>
        </label>
      </div>
    </section>
  );
}

function BudgetStep({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  return (
    <section className="budget-experience-panel">
      <div className="budget-stage-note">
        <span aria-hidden="true">💡</span>
        <div>
          <strong>Keep it realistic</strong>
          <small>
            This estimate is per person. Venture will show the group total after building the route.
          </small>
        </div>
      </div>

      <div className="budget-compact-grid">
        {budgetOptions.map((option) => {
          const selected =
            state.budget === option.value;

          return (
            <button
              type="button"
              key={option.value}
              className={`${selected ? "selected" : ""} budget-option budget-option-${option.value}`}
              aria-pressed={selected}
              onClick={() =>
                actions.setBudget(option.value)
              }
            >
              <span
                className="budget-option-icon"
                aria-hidden="true"
              >
                {option.icon}
              </span>
              <span className="budget-option-amount">
                {option.amount}
              </span>
              <strong>{option.label}</strong>
              <small>{option.description}</small>
              <i>{option.helper}</i>
              <span
                className="budget-option-check"
                aria-hidden="true"
              >
                {selected ? "✓" : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="budget-stage-footer">
        <span aria-hidden="true">🔒</span>
        <small>
          Budget changes recommendations, never the quality of your experience.
        </small>
      </div>
    </section>
  );
}

function AreaTravelStep({
  state,
  actions
}: Pick<
  BuilderStepContentProps,
  "state" | "actions"
>) {
  return (
    <section className="outing-area-travel-panel area-experience-panel">
      <div className="area-stage-intro">
        <span aria-hidden="true">📍</span>
        <div>
          <strong>Choose your Winnipeg radius</strong>
          <small>
            Pick one area for a tighter plan, or select a few for a bigger city adventure.
          </small>
        </div>
        <b>
          {state.selectedNeighbourhoods.length > 0
            ? `${state.selectedNeighbourhoods.length} selected`
            : "Citywide"}
        </b>
      </div>

      <div className="outing-personalization-heading area-heading">
        <span>NEIGHBOURHOODS</span>
        <strong>Where should Venture look?</strong>
      </div>
      <div className="neighbourhood-experience-shell">
        <NeighbourhoodPicker
          compact
          selected={state.selectedNeighbourhoods}
          onToggle={actions.toggleNeighbourhood}
        />
      </div>
      <p className="wizard-compact-note area-anywhere-note">
        <span aria-hidden="true">🧭</span>
        Nothing selected means Venture can search anywhere in Winnipeg.
      </p>

      <div className="outing-personalization-heading secondary travel-heading">
        <span>TRANSPORTATION</span>
        <strong>How are you getting around?</strong>
      </div>
      <div className="travel-compact-grid">
        {transportationOptions.map((option) => (
          <button
            type="button"
            key={option.value}
            aria-pressed={
              state.transportation === option.value
            }
            className={
              state.transportation === option.value
                ? "selected"
                : ""
            }
            onClick={() =>
              actions.setTransportation(option.value)
            }
          >
            <span>{option.icon}</span>
            <strong>{option.value}</strong>
            <small>{option.description}</small>
          </button>
        ))}
      </div>

      <div className="outing-travel-limit">
        <div>
          <span>MAX TRAVEL PER LEG</span>
          <strong>
            {state.maxTravelMinutes} minutes
          </strong>
        </div>
        <div className="outing-travel-limit-grid">
          {maxTravelOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              aria-pressed={
                state.maxTravelMinutes === option.value
              }
              className={
                state.maxTravelMinutes === option.value
                  ? "selected"
                  : ""
              }
              onClick={() =>
                actions.setMaxTravelMinutes(
                  option.value
                )
              }
            >
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </button>
          ))}
        </div>
      </div>

      <label className="alcohol-compact-toggle">
        <div>
          <strong>Alcohol-free outing</strong>
          <small>
            Remove bars, breweries, cocktail spots, and other alcohol-focused places.
          </small>
        </div>
        <input
          type="checkbox"
          checked={state.alcoholFree}
          onChange={(event) =>
            actions.setAlcoholFree(
              event.target.checked
            )
          }
        />
      </label>
    </section>
  );
}

function ReviewStep({
  state,
  derived,
  actions
}: Omit<
  BuilderStepContentProps,
  "currentStep"
>) {
  if (
    !state.planningMode ||
    !state.buildMethod ||
    !derived.selectedExperienceTitle
  ) {
    return null;
  }

  return (
    <section className="review-compact-card outing-review-v3">
      <div className="review-compact-hero">
        <span>
          {state.planningMode === "solo"
            ? "SOLO OUTING"
            : `${state.partySize}-PERSON OUTING`}
        </span>
        <h2>{derived.selectedExperienceTitle}</h2>
        <p>
          {state.buildMethod === "anchor"
            ? `Built around ${derived.selectedAnchor?.name ?? "your chosen starting point"}`
            : state.buildMethod === "mix"
              ? "Built from your exact stop mix"
              : "A surprise route using your allowed categories"}
        </p>
      </div>

      <div className="review-compact-grid">
        <ReviewItem
          label="WHEN"
          step={2}
          onEdit={actions.editReviewStep}
          value={`${state.outingDate}, ${state.startTime}`}
          detail={state.duration}
        />
        <ReviewItem
          label="ROUTE"
          step={3}
          onEdit={actions.editReviewStep}
          value={
            state.buildMethod === "surprise"
              ? `${state.totalStops} surprise ${state.totalStops === 1 ? "stop" : "stops"}`
              : state.buildMethod === "anchor"
                ? `Start + ${getMixTotal(state.stopMix)} extras`
                : formatMix(state.stopMix)
          }
        />
        <ReviewItem
          label="PEOPLE"
          step={0}
          onEdit={actions.editReviewStep}
          value={
            state.planningMode === "solo"
              ? "1 person"
              : `${state.partySize} people`
          }
          detail={
            state.planningMode === "solo"
              ? state.soloPace ?? undefined
              : state.groupPriority ?? undefined
          }
        />
        <ReviewItem
          label="BUDGET"
          step={6}
          onEdit={actions.editReviewStep}
          value={getBudgetLabel(state.budget)}
          detail="Per person"
        />
        <ReviewItem
          label="TRAVEL"
          step={7}
          onEdit={actions.editReviewStep}
          value={state.transportation}
          detail={`Up to ${state.maxTravelMinutes} min between stops`}
        />
        <ReviewItem
          label="AREA"
          step={7}
          onEdit={actions.editReviewStep}
          value={
            state.selectedNeighbourhoods.length > 0
              ? state.selectedNeighbourhoods.join(", ")
              : "All Winnipeg"
          }
        />
        <ReviewItem
          wide
          label="INTERESTS"
          step={5}
          onEdit={actions.editReviewStep}
          value={
            state.selectedInterests.length > 0
              ? state.selectedInterests.join(", ")
              : "Surprise me"
          }
        />
        <ReviewItem
          wide
          label="DISCOVERY"
          step={5}
          onEdit={actions.editReviewStep}
          value={
            derived.effectiveDiscoveryPreference === "new-only"
              ? "Only places and event dates new to me"
              : derived.effectiveDiscoveryPreference === "mix"
                ? "A mix of familiar and new"
                : "Best available matches"
          }
        />

        {derived.mustIncludeTerms.length > 0 ? (
          <div className="review-wide">
            <span>MUST INCLUDE</span>
            <strong>
              {derived.mustIncludeTerms.join(", ")}
            </strong>
          </div>
        ) : null}

        {derived.avoidTerms.length > 0 ? (
          <div className="review-wide">
            <span>AVOID</span>
            <strong>
              {derived.avoidTerms.join(", ")}
            </strong>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ReviewItem({
  label,
  step,
  onEdit,
  value,
  detail,
  wide = false
}: {
  label: string;
  step: number;
  onEdit: (step: number) => void;
  value: string;
  detail?: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "review-wide" : undefined}>
      <span>
        {label}{" "}
        <button
          type="button"
          className="outing-review-edit"
          onClick={() => onEdit(step)}
          aria-label={`Edit ${label.toLowerCase()}`}
        >
          Edit
        </button>
      </span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
}

export function BuilderStepContent({
  currentStep,
  state,
  derived,
  actions
}: BuilderStepContentProps) {
  const shared = {
    state,
    derived,
    actions
  };

  switch (currentStep) {
    case 0:
      return (
        <PlanningModeStep
          state={state}
          actions={actions}
        />
      );
    case 1:
      return (
        <BuildMethodStep
          state={state}
          actions={actions}
        />
      );
    case 2:
      return (
        <ScheduleStep
          state={state}
          actions={actions}
        />
      );
    case 3:
      return <RouteShapeStep {...shared} />;
    case 4:
      return (
        <PersonalizationStep
          state={state}
          actions={actions}
        />
      );
    case 5:
      return <InterestsStep {...shared} />;
    case 6:
      return (
        <BudgetStep
          state={state}
          actions={actions}
        />
      );
    case 7:
      return (
        <AreaTravelStep
          state={state}
          actions={actions}
        />
      );
    case 8:
      return <ReviewStep {...shared} />;
    default:
      return null;
  }
}
