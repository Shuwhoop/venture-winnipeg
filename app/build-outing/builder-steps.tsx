"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode
} from "react";

import {
  POPULAR_WINNIPEG_NEIGHBOURHOODS,
  WINNIPEG_NEIGHBOURHOOD_GROUPS
} from "@/lib/winnipeg-neighbourhoods";
import type { BudgetPreference } from "@/lib/profile-preferences";

import {
  OCCASIONS,
  WINDOW_STEP,
  WINDOW_TRACK_END,
  WINDOW_TRACK_START,
  budgetOptions,
  clampWindow,
  formatAnchorTime,
  formatClock,
  formatLength,
  fromTimeValue,
  maxTravelOptions,
  MAX_STOPS,
  stopKindDetails,
  toTimeValue,
  transportationOptions,
  type AnchorOption,
  type DayOption,
  type LineupSlot,
  type OccasionId,
  type StopKind,
  type TimeWindow
} from "./builder-model";
import { OccasionArt } from "./occasion-art";
import styles from "./builder.module.css";

/* ---------- Small shared pieces ---------- */

function CheckBadge() {
  return (
    <span className={styles.checkBadge} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12l5 5 9-10" />
      </svg>
    </span>
  );
}

function Icon({ path, size = 22 }: { path: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {path}
    </svg>
  );
}

function Section({
  title,
  aside,
  children
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.sectionHead}>
        <h2 id={id}>{title}</h2>
        {aside ? <span>{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/* ---------- Step 1: who it's for ---------- */

export function OccasionStep({
  occasionId,
  partySize,
  onSelect,
  onPartySize
}: {
  occasionId: OccasionId | null;
  partySize: number;
  onSelect: (id: OccasionId) => void;
  onPartySize: (next: number) => void;
}) {
  const selected = OCCASIONS.find((occasion) => occasion.id === occasionId);

  return (
    <>
      <div className={styles.occasionGrid}>
        {OCCASIONS.map((occasion) => {
          const active = occasion.id === occasionId;

          return (
            <button
              key={occasion.id}
              type="button"
              aria-pressed={active}
              className={`${styles.occasionTile} ${styles[`tone-${occasion.id}`]} ${active ? styles.active : ""}`}
              onClick={() => onSelect(occasion.id)}
            >
              <OccasionArt id={occasion.id} />
              {active ? <CheckBadge /> : null}
              <span className={styles.tileText}>
                <strong>{occasion.title}</strong>
                <small>{occasion.subtitle}</small>
              </span>
            </button>
          );
        })}
      </div>

      {selected && selected.fixedPartySize === null ? (
        <div className={styles.stepperCard}>
          <span>
            <strong>How many of you?</strong>
            <small>Including you</small>
          </span>
          <span className={styles.stepper}>
            <button type="button" aria-label="Fewer people" disabled={partySize <= 2} onClick={() => onPartySize(partySize - 1)}>−</button>
            <output aria-live="polite">{partySize}</output>
            <button type="button" aria-label="More people" disabled={partySize >= 12} onClick={() => onPartySize(partySize + 1)}>+</button>
          </span>
        </div>
      ) : null}
    </>
  );
}

/* ---------- Step 2: when ---------- */

export function WhenStep({
  dateKey,
  days,
  todayKey,
  window,
  nowMinutes,
  onDate,
  onWindow
}: {
  dateKey: string;
  days: DayOption[];
  todayKey: string;
  window: TimeWindow;
  nowMinutes: number;
  onDate: (key: string) => void;
  onWindow: (next: TimeWindow) => void;
}) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const inStrip = days.some((day) => day.key === dateKey);
  const length = window.end - window.start;
  const span = WINDOW_TRACK_END - WINDOW_TRACK_START;
  const left = ((window.start - WINDOW_TRACK_START) / span) * 100;
  const width = (length / span) * 100;
  const startPassed = dateKey === todayKey && window.start <= nowMinutes;

  useEffect(() => {
    stripRef.current
      ?.querySelector<HTMLElement>("[aria-pressed='true']")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [dateKey]);

  function setStartText(value: string) {
    const minutes = fromTimeValue(value);

    if (minutes !== null) {
      onWindow(clampWindow({ start: minutes, end: minutes + length }, "start"));
    }
  }

  function setEndText(value: string) {
    let minutes = fromTimeValue(value);

    if (minutes === null) {
      return;
    }

    if (minutes <= window.start) {
      minutes += 1440;
    }

    onWindow(clampWindow({ start: window.start, end: minutes }, "end"));
  }

  return (
    <>
      <Section title="Day">
        <div className={styles.dayStrip} ref={stripRef}>
          {days.map((day) => (
            <button
              key={day.key}
              type="button"
              aria-pressed={day.key === dateKey}
              aria-label={day.label}
              className={day.key === dateKey ? styles.active : ""}
              onClick={() => onDate(day.key)}
            >
              <small>{day.top}</small>
              <strong>{day.day}</strong>
            </button>
          ))}
          <label className={`${styles.calendarButton} ${!inStrip ? styles.active : ""}`}>
            <Icon size={20} path={<><rect x="4" y="5" width="16" height="16" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>} />
            <small>{inStrip ? "Later" : "Picked"}</small>
            <input
              ref={dateInputRef}
              type="date"
              min={todayKey}
              value={dateKey}
              aria-label="Pick a date"
              onChange={(event) => {
                if (event.target.value) {
                  onDate(event.target.value);
                }
              }}
            />
          </label>
        </div>
      </Section>

      <Section title="Time" aside={formatLength(length)}>
        <div className={styles.windowCard}>
          <div className={styles.windowReadout}>
            <label>
              <span className={styles.visuallyHidden}>Start time</span>
              <input type="time" step={WINDOW_STEP * 60} value={toTimeValue(window.start)} onChange={(event) => setStartText(event.target.value)} />
            </label>
            <span aria-hidden="true">to</span>
            <label>
              <span className={styles.visuallyHidden}>End time</span>
              <input type="time" step={WINDOW_STEP * 60} value={toTimeValue(window.end)} onChange={(event) => setEndText(event.target.value)} />
            </label>
          </div>

          <div className={styles.range}>
            <span className={styles.rangeTrack} aria-hidden="true" />
            <span className={styles.rangeFill} style={{ left: `${left}%`, width: `${width}%` }} aria-hidden="true" />
            <input
              type="range"
              min={WINDOW_TRACK_START}
              max={WINDOW_TRACK_END}
              step={WINDOW_STEP}
              value={window.start}
              aria-label="Start time"
              aria-valuetext={formatClock(window.start)}
              onChange={(event) => onWindow(clampWindow({ start: Number(event.target.value), end: window.end }, "start"))}
            />
            <input
              type="range"
              min={WINDOW_TRACK_START}
              max={WINDOW_TRACK_END}
              step={WINDOW_STEP}
              value={window.end}
              aria-label="End time"
              aria-valuetext={formatClock(window.end)}
              onChange={(event) => onWindow(clampWindow({ start: window.start, end: Number(event.target.value) }, "end"))}
            />
          </div>
          <div className={styles.rangeTicks} aria-hidden="true">
            <span>10am</span><span>2pm</span><span>6pm</span><span>10pm</span><span>2am</span>
          </div>
          <p className={styles.helper}>
            Drag either end, or tap a time to type it. Outings run 2 to 6 hours.
          </p>
        </div>

        <div className={styles.presetRow}>
          {[120, 180, 240].map((minutes) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={length === minutes}
              className={length === minutes ? styles.active : ""}
              onClick={() => onWindow(clampWindow({ start: window.start, end: window.start + minutes }, "end"))}
            >
              {minutes / 60} h
            </button>
          ))}
          <button type="button" onClick={() => onWindow(clampWindow({ start: window.start, end: Math.min(window.start + 6 * 60, WINDOW_TRACK_END) }, "end"))}>
            Till late
          </button>
        </div>

        {startPassed ? (
          <p className={styles.warning} role="status">
            That start time has passed. Pick a later time or another day.
          </p>
        ) : null}
      </Section>
    </>
  );
}

/* ---------- Step 3: the lineup ---------- */

const KIND_ICONS: Record<StopKind, ReactNode> = {
  food: <path d="M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 2-3 5-3 8h4v10" />,
  event: <path d="M3 9a2 2 0 0 0 0 6v4h18v-4a2 2 0 0 0 0-6V5H3z" />,
  drinks: <path d="M5 4h14l-7 8zM12 12v8M8 20h8" />
};

export function LineupStep({
  slots,
  pickedSlotId,
  pick,
  alcoholFree,
  interests,
  availableInterests,
  notice,
  onChoose,
  onRemovePick,
  onRemoveSlot,
  onAddSlot,
  onToggleInterest
}: {
  slots: LineupSlot[];
  pickedSlotId: string | null;
  pick: AnchorOption | null;
  alcoholFree: boolean;
  interests: string[];
  availableInterests: string[];
  notice: string;
  onChoose: (slotId: string) => void;
  onRemovePick: () => void;
  onRemoveSlot: (slotId: string) => void;
  onAddSlot: (kind: StopKind) => void;
  onToggleInterest: (value: string) => void;
}) {
  const canAdd = slots.length < MAX_STOPS;

  return (
    <>
      <Section title="Your lineup" aside={`${slots.length} ${slots.length === 1 ? "stop" : "stops"}`}>
        <ol className={styles.lineup}>
          {slots.map((slot, index) => {
            const details = stopKindDetails[slot.kind];
            const picked = slot.id === pickedSlotId && pick;

            return (
              <li key={slot.id} className={styles.lineupRow}>
                <span className={styles.stopNumber} aria-hidden="true">{index + 1}</span>
                {picked ? (
                  <div className={`${styles.slotCard} ${styles.slotPicked}`}>
                    <span className={styles.slotThumb} aria-hidden="true"><Icon path={KIND_ICONS[slot.kind]} /></span>
                    <span className={styles.slotText}>
                      <small>YOU PICKED</small>
                      <strong>{pick.name}</strong>
                      <small>{[pick.neighbourhood, formatAnchorTime(pick)].filter(Boolean).join(" · ")}</small>
                    </span>
                    <button type="button" className={styles.iconButton} aria-label={`Remove ${pick.name}, let Venture pick`} onClick={onRemovePick}>
                      <Icon size={20} path={<path d="M6 6l12 12M18 6L6 18" />} />
                    </button>
                  </div>
                ) : (
                  <div className={styles.slotCard}>
                    <span className={styles.slotText}>
                      <small>{details.eyebrow}</small>
                      <strong>{details.venturePicks}</strong>
                      <small>{details.hint}</small>
                    </span>
                    <button type="button" className={styles.chooseButton} onClick={() => onChoose(slot.id)}>
                      Choose
                    </button>
                    {slots.length > 1 ? (
                      <button type="button" className={styles.iconButton} aria-label={`Remove stop ${index + 1}`} onClick={() => onRemoveSlot(slot.id)}>
                        <Icon size={18} path={<path d="M5 12h14" />} />
                      </button>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {canAdd ? (
          <div className={styles.addRow}>
            <span>Add a stop</span>
            {(["food", "event", "drinks"] as StopKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={kind === "drinks" && alcoholFree}
                onClick={() => onAddSlot(kind)}
              >
                + {stopKindDetails[kind].addLabel}
              </button>
            ))}
          </div>
        ) : (
          <p className={styles.helper}>Five stops is the most for one outing.</p>
        )}
        {notice ? <p className={styles.warning} role="status">{notice}</p> : null}
      </Section>

      <Section title="For the stops Venture picks, lean toward">
        <div className={styles.chipWrap}>
          {availableInterests.map((interest) => {
            const active = interests.includes(interest);

            return (
              <button
                key={interest}
                type="button"
                aria-pressed={active}
                className={`${styles.chip} ${active ? styles.active : ""}`}
                onClick={() => onToggleInterest(interest)}
              >
                {interest}
              </button>
            );
          })}
        </div>
      </Section>
    </>
  );
}

/* ---------- Step 4: budget and getting there ---------- */

const TRANSPORT_ICONS: Record<string, ReactNode> = {
  Walking: <><circle cx="13" cy="4" r="2" /><path d="M9 21l2-6 3 3v3M10 12l1-4 4 2 2 3M11 8l-3 3" /></>,
  Transit: <><rect x="5" y="3" width="14" height="14" rx="3" /><path d="M5 11h14M8 21l1.5-4M16 21l-1.5-4" /></>,
  Driving: <><path d="M4 16v-4l2-5h12l2 5v4zM4 16v2M20 16v2" /><circle cx="8" cy="13" r="1" /><circle cx="16" cy="13" r="1" /></>,
  Rideshare: <path d="M4 16v-4l2-5h12l2 5v4zM9 7V4h6v3" />
};

export function BudgetStep({
  budget,
  transportation,
  maxTravelMinutes,
  neighbourhoods,
  areaMode,
  locating,
  locationNote,
  moreSummary,
  onBudget,
  onTransportation,
  onAnywhere,
  onNearMe,
  onOpenAreas,
  onOpenMore
}: {
  budget: BudgetPreference;
  transportation: string;
  maxTravelMinutes: number;
  neighbourhoods: string[];
  areaMode: "anywhere" | "areas" | "near-me";
  locating: boolean;
  locationNote: string;
  moreSummary: string;
  onBudget: (value: BudgetPreference) => void;
  onTransportation: (value: string) => void;
  onAnywhere: () => void;
  onNearMe: () => void;
  onOpenAreas: () => void;
  onOpenMore: () => void;
}) {
  const areasLabel =
    areaMode === "areas" && neighbourhoods.length > 0
      ? neighbourhoods.length === 1
        ? neighbourhoods[0]
        : `${neighbourhoods.length} areas`
      : "Pick areas";

  return (
    <>
      <Section title="Budget per person">
        <div className={styles.grid2}>
          {budgetOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={budget === option.value}
              className={`${styles.optionButton} ${budget === option.value ? styles.active : ""}`}
              onClick={() => onBudget(option.value)}
            >
              <strong>{option.label}</strong>
              <small>{option.helper}</small>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Getting around" aside={`Up to ${maxTravelMinutes} min a hop`}>
        <div className={styles.grid4}>
          {transportationOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={transportation === option.value}
              className={`${styles.iconOption} ${transportation === option.value ? styles.active : ""}`}
              onClick={() => onTransportation(option.value)}
            >
              <Icon path={TRANSPORT_ICONS[option.value]} />
              {option.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Where" aside={areaMode === "near-me" ? "Starting close to you" : "Stops stay close together"}>
        <div className={styles.grid3}>
          <button
            type="button"
            aria-pressed={areaMode === "anywhere"}
            className={`${styles.iconOption} ${areaMode === "anywhere" ? styles.active : ""}`}
            onClick={onAnywhere}
          >
            <Icon path={<path d="M3 21h18M5 21V10l4-3v14M9 21V4h6v17M15 21v-9h4v9" />} />
            Anywhere
          </button>
          <button
            type="button"
            aria-pressed={areaMode === "near-me"}
            aria-busy={locating}
            disabled={locating}
            className={`${styles.iconOption} ${areaMode === "near-me" ? styles.active : ""}`}
            onClick={onNearMe}
          >
            <Icon path={<><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></>} />
            {locating ? "Finding you…" : "Near me"}
          </button>
          <button
            type="button"
            aria-pressed={areaMode === "areas"}
            className={`${styles.iconOption} ${areaMode === "areas" ? styles.active : ""}`}
            onClick={onOpenAreas}
          >
            <Icon path={<><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></>} />
            <span className={styles.clip}>{areasLabel}</span>
          </button>
        </div>
        {locationNote ? <p className={styles.locationNote} role="status">{locationNote}</p> : null}
      </Section>

      <button type="button" className={styles.moreRow} onClick={onOpenMore}>
        <span>
          <strong>More options</strong>
          <small>{moreSummary}</small>
        </span>
        <Icon size={18} path={<path d="M9 6l6 6-6 6" />} />
      </button>
    </>
  );
}

/* ---------- Bottom sheets ---------- */

export function Sheet({
  title,
  onClose,
  children,
  footer
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeRef.current();
      }
    }

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus?.();
    };
  }, []);

  return (
    <div className={styles.sheetLayer}>
      <button type="button" className={styles.scrim} aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panelRef} tabIndex={-1}>
        <span className={styles.grabber} aria-hidden="true" />
        <div className={styles.sheetHead}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" onClick={onClose}>Done</button>
        </div>
        <div className={styles.sheetBody}>{children}</div>
        {footer ? <div className={styles.sheetFooter}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function PlacePicker({
  kind,
  options,
  loading,
  error,
  query,
  dayLabel,
  onQuery,
  onPick
}: {
  kind: StopKind;
  options: AnchorOption[];
  loading: boolean;
  error: string;
  query: string;
  dayLabel: string;
  onQuery: (value: string) => void;
  onPick: (option: AnchorOption) => void;
}) {
  const term = query.trim().toLowerCase();
  const matches = options
    .filter((option) => option.kind === kind)
    .filter(
      (option) =>
        !term ||
        [option.name, option.category, option.subtitle, option.neighbourhood]
          .join(" ")
          .toLowerCase()
          .includes(term)
    )
    .slice(0, 40);

  return (
    <div className={styles.placePicker}>
      <label className={styles.searchField}>
        <Icon size={20} path={<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>} />
        <span className={styles.visuallyHidden}>Search</span>
        <input type="search" value={query} placeholder={kind === "event" ? `Events on ${dayLabel}` : "Name, food or neighbourhood"} onChange={(event) => onQuery(event.target.value)} />
      </label>

      {loading ? <p className={styles.helper} role="status">Loading places…</p> : null}
      {error ? <p className={styles.warning} role="alert">{error}</p> : null}
      {!loading && !error && matches.length === 0 ? (
        <p className={styles.helper}>
          {kind === "event" ? `No events match on ${dayLabel}. Try another day or search.` : "Nothing matches. Try another search."}
        </p>
      ) : null}

      <ul className={styles.placeList}>
        {matches.map((option) => (
          <li key={option.key}>
            <button type="button" onClick={() => onPick(option)}>
              <span className={styles.placeThumb} aria-hidden="true"><Icon size={20} path={KIND_ICONS[option.kind]} /></span>
              <span className={styles.slotText}>
                <strong>{option.name}</strong>
                <small>{[option.category, option.neighbourhood].filter(Boolean).join(" · ")}</small>
                <small>{[formatAnchorTime(option), option.price].filter(Boolean).join(" · ")}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Toggle({
  label,
  helper,
  checked,
  onChange
}: {
  label: string;
  helper: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={styles.toggleRow} onClick={() => onChange(!checked)}>
      <span>
        <strong>{label}</strong>
        <small>{helper}</small>
      </span>
      <span className={`${styles.switch} ${checked ? styles.switchOn : ""}`} aria-hidden="true" />
    </button>
  );
}

export function MoreOptions({
  alcoholFree,
  newOnly,
  maxTravelMinutes,
  transportationLabel,
  mustIncludeText,
  avoidText,
  onAlcoholFree,
  onNewOnly,
  onMaxTravel,
  onMustInclude,
  onAvoid
}: {
  alcoholFree: boolean;
  newOnly: boolean;
  maxTravelMinutes: number;
  transportationLabel: string;
  mustIncludeText: string;
  avoidText: string;
  onAlcoholFree: (value: boolean) => void;
  onNewOnly: (value: boolean) => void;
  onMaxTravel: (value: number) => void;
  onMustInclude: (value: string) => void;
  onAvoid: (value: string) => void;
}) {
  return (
    <div className={styles.moreOptions}>
      <div>
        <Toggle label="Alcohol-free" helper="No bars or breweries" checked={alcoholFree} onChange={onAlcoholFree} />
        <Toggle label="Only places I haven't been" helper="Skips places you've marked as visited" checked={newOnly} onChange={onNewOnly} />
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHead}><h3>Longest hop between stops</h3></div>
        <div className={styles.segmented}>
          {maxTravelOptions.map((minutes) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={maxTravelMinutes === minutes}
              className={maxTravelMinutes === minutes ? styles.active : ""}
              onClick={() => onMaxTravel(minutes)}
            >
              {minutes} min
            </button>
          ))}
        </div>
        <p className={styles.helper}>Set from {transportationLabel}. Change it if you like.</p>
      </div>

      <label className={styles.field}>
        <span>Must include</span>
        <input type="text" value={mustIncludeText} maxLength={200} placeholder="e.g. sushi, bowling" onChange={(event) => onMustInclude(event.target.value)} />
      </label>
      <label className={styles.field}>
        <span>Avoid</span>
        <input type="text" value={avoidText} maxLength={200} placeholder="e.g. loud clubs" onChange={(event) => onAvoid(event.target.value)} />
      </label>
      <p className={styles.helper}>Separate words with commas.</p>
    </div>
  );
}

export function AreaPicker({
  selected,
  query,
  onQuery,
  onToggle,
  onClear
}: {
  selected: string[];
  query: string;
  onQuery: (value: string) => void;
  onToggle: (value: string) => void;
  onClear: () => void;
}) {
  const term = query.trim().toLowerCase();
  const groups = term
    ? [{
        label: "Matches",
        options: WINNIPEG_NEIGHBOURHOOD_GROUPS
          .flatMap((group) => group.options)
          .filter((name, index, all) => all.indexOf(name) === index && name.toLowerCase().includes(term))
          .slice(0, 30)
      }]
    : [{ label: "Popular", options: [...POPULAR_WINNIPEG_NEIGHBOURHOODS] }, ...WINNIPEG_NEIGHBOURHOOD_GROUPS];

  return (
    <div className={styles.placePicker}>
      <label className={styles.searchField}>
        <Icon size={20} path={<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>} />
        <span className={styles.visuallyHidden}>Search areas</span>
        <input type="search" value={query} placeholder="Search Winnipeg areas" onChange={(event) => onQuery(event.target.value)} />
      </label>

      <div className={styles.sectionHead}>
        <h3>{selected.length === 0 ? "Anywhere in Winnipeg" : `${selected.length} picked`}</h3>
        {selected.length > 0 ? (
          <button type="button" className={styles.textButton} onClick={onClear}>Clear</button>
        ) : null}
      </div>

      {groups.map((group) => (
        <section key={group.label} className={styles.section}>
          <div className={styles.sectionHead}><h3>{group.label}</h3></div>
          {group.options.length === 0 ? (
            <p className={styles.helper}>No Winnipeg area matches that.</p>
          ) : (
            <div className={styles.chipWrap}>
              {group.options.map((name) => {
                const active = selected.includes(name);

                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={active}
                    className={`${styles.chip} ${active ? styles.active : ""}`}
                    onClick={() => onToggle(name)}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
