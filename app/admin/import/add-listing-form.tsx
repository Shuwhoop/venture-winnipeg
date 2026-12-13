"use client";

import Link from "next/link";
import {
  useCallback,
  useId,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode
} from "react";

import {
  INVENTORY_IMPORT_TARGET_AREAS
} from "@/lib/admin/inventory-import-types";
import {
  WEEKDAYS,
  buildCsv,
  buildEventEnd,
  buildWeeklyHours,
  buildWinnipegTimestamp,
  groupMessagesByField,
  isInWinnipeg,
  isShortMapsLink,
  parseCoordinates,
  slugifyTitle,
  buildEventSlug,
  type ListingEntityType,
  type Weekday
} from "@/lib/admin/listing-form";

import type { VenueOption } from "@/lib/admin/venue-search";

import { commitImport, previewImport } from "./import-client";
import VenuePicker from "./venue-picker";
import styles from "./add-listing.module.css";

const PLACE_TYPES = [
  ["restaurant", "Restaurant"],
  ["bar_pub", "Bar or pub"],
  ["cafe", "Café"],
  ["brewery", "Brewery"],
  ["bakery_dessert", "Bakery or dessert"],
  ["fast_casual", "Quick bite"],
  ["fine_dining", "Fine dining"],
  ["late_night_food", "Late-night food"],
  ["food_truck", "Food truck"],
  ["market", "Market"],
  ["event_venue", "Event venue"],
  ["activity", "Activity"],
  ["attraction", "Attraction"]
] as const;

const EVENT_CATEGORIES = [
  "Concert",
  "Live music",
  "Theatre",
  "Comedy",
  "Family",
  "Festival",
  "Market",
  "Sports",
  "Arts",
  "Class or workshop",
  "Nightlife"
] as const;

const NEIGHBOURHOODS = INVENTORY_IMPORT_TARGET_AREAS.filter(
  (area) => area !== "Multiple priority areas"
);

const DAY_LABELS: Record<Weekday, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun"
};

type Fields = Record<string, string>;

const EMPTY_PLACE: Fields = {
  name: "",
  place_type: "restaurant",
  short_description: "",
  address_line1: "",
  postal_code: "",
  neighbourhood: "Downtown",
  location: "",
  source_url: "",
  price_level: "",
  opens: "",
  closes: ""
};

const EMPTY_EVENT: Fields = {
  title: "",
  venue_name: "",
  venue_slug: "",
  date: "",
  start_time: "",
  end_time: "",
  primary_category: "Concert",
  short_description: "",
  source_url: "",
  ticket_url: "",
  price_type: "unknown",
  minimum_price_cad: "",
  maximum_price_cad: "",
  organizer_name: "",
  age_label: ""
};

type Saved = {
  entityId: string | null;
  name: string;
  notes: string[];
};

type Props = {
  entityType: ListingEntityType;
  venues: VenueOption[];
  initialName?: string;
};

function Field({
  id,
  label,
  optional,
  hint,
  errors,
  children
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  errors?: string[];
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label}
        {optional ? <span className={styles.optional}> (optional)</span> : null}
      </label>
      {hint ? <p className={styles.hint} id={`${id}-hint`}>{hint}</p> : null}
      {children}
      {errors && errors.length > 0 ? (
        <ul className={styles.fieldErrors} id={`${id}-error`} role="alert">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function AddListingForm({ entityType, venues, initialName = "" }: Props) {
  const idPrefix = useId();
  const id = (name: string) => `${idPrefix}-${name}`;
  const isPlace = entityType === "place";

  const [fields, setFields] = useState<Fields>(
    isPlace ? { ...EMPTY_PLACE, name: initialName } : EMPTY_EVENT
  );
  const [closedDays, setClosedDays] = useState<Weekday[]>([]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);

  const coordinates = useMemo(
    () => (isPlace ? parseCoordinates(fields.location ?? "") : null),
    [isPlace, fields.location]
  );

  function update(name: string, value: string) {
    setFields((current) => ({ ...current, [name]: value }));
    if (errors[name]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    }
  }

  const selectVenue = useCallback((venue: VenueOption | null) => {
    setFields((current) => ({
      ...current,
      venue_slug: venue?.slug ?? "",
      venue_name: venue?.name ?? ""
    }));
    if (venue) {
      setErrors((current) => {
        if (!current.venue_name) return current;
        const next = { ...current };
        delete next.venue_name;
        return next;
      });
    }
  }, []);

  function inputProps(name: string) {
    const fieldErrors = errors[name];
    return {
      id: id(name),
      name,
      value: fields[name] ?? "",
      onChange: (
        event: { target: { value: string } }
      ) => update(name, event.target.value),
      "aria-invalid": fieldErrors && fieldErrors.length > 0 ? true : undefined,
      "aria-describedby": fieldErrors && fieldErrors.length > 0 ? `${id(name)}-error` : undefined
    };
  }

  function checkRequired(): Record<string, string[]> {
    const missing: Record<string, string[]> = {};
    const required = isPlace
      ? ["name", "short_description", "address_line1", "source_url"]
      : ["title", "venue_slug", "date", "start_time", "short_description", "source_url"];

    for (const name of required) {
      if (!(fields[name] ?? "").trim()) {
        if (name === "venue_slug") missing.venue_name = ["Pick the venue from the list."];
        else missing[name] = ["Required."];
      }
    }

    if (isPlace) {
      if (!fields.location.trim()) {
        missing.location = ["Required. Paste a Google Maps link or coordinates."];
      } else if (!coordinates) {
        missing.location = [
          isShortMapsLink(fields.location)
            ? "Short share links don't include the location. Open the link, then copy the full address from your browser's address bar."
            : "Couldn't find coordinates. Paste the full Google Maps link, or coordinates like 49.8957, -97.1434."
        ];
      }

      if ((fields.opens && !fields.closes) || (!fields.opens && fields.closes)) {
        missing.hours = ["Enter both opening and closing times, or leave both empty."];
      }
    } else if (
      (fields.price_type === "fixed" || fields.price_type === "range") &&
      !fields.minimum_price_cad
    ) {
      missing.price = ["Enter the ticket price, or choose \"Not listed\"."];
    }

    return missing;
  }

  function buildRecord(): Record<string, string> {
    if (isPlace) {
      const typeLabel =
        PLACE_TYPES.find(([value]) => value === fields.place_type)?.[1] ?? "Place";

      return {
        name: fields.name,
        place_type: fields.place_type,
        short_description: fields.short_description,
        primary_category: typeLabel,
        address_line1: fields.address_line1,
        postal_code: fields.postal_code,
        neighbourhood: fields.neighbourhood === "Other Winnipeg area" ? "" : fields.neighbourhood,
        latitude: coordinates ? String(coordinates.latitude) : "",
        longitude: coordinates ? String(coordinates.longitude) : "",
        official_website: fields.source_url,
        source_url: fields.source_url,
        price_level: fields.price_level,
        weekly_hours_json: buildWeeklyHours(fields.opens, fields.closes, closedDays)
      };
    }

    const startAt = buildWinnipegTimestamp(fields.date, fields.start_time) ?? "";
    const isPriced = fields.price_type === "fixed" || fields.price_type === "range";

    return {
      slug: buildEventSlug(fields.title, fields.date, fields.start_time),
      title: fields.title,
      venue_slug: fields.venue_slug,
      venue_name: fields.venue_name,
      start_at: startAt,
      end_at: buildEventEnd(fields.date, fields.start_time, fields.end_time) ?? "",
      timezone: "America/Winnipeg",
      primary_category: fields.primary_category,
      short_description: fields.short_description,
      organizer_name: fields.organizer_name || fields.venue_name,
      source_url: fields.source_url,
      ticket_url: fields.ticket_url,
      price_type: fields.price_type,
      minimum_price_cad: isPriced ? fields.minimum_price_cad : "",
      maximum_price_cad:
        fields.price_type === "range"
          ? fields.maximum_price_cad
          : fields.price_type === "fixed"
            ? fields.minimum_price_cad
            : "",
      age_label: fields.age_label
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(null);

    const missing = checkRequired();

    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      const first = Object.keys(missing)[0];
      document.getElementById(id(first === "hours" ? "opens" : first === "price" ? "minimum_price_cad" : first))?.focus();
      return;
    }

    setBusy(true);
    setErrors({});

    const record = buildRecord();
    const displayName = isPlace ? fields.name : fields.title;
    const request = {
      entityType,
      filename: `manual-${slugifyTitle(displayName) || "entry"}.csv`,
      csvText: buildCsv(record),
      targetArea:
        isPlace && (NEIGHBOURHOODS as readonly string[]).includes(fields.neighbourhood)
          ? fields.neighbourhood
          : null,
      importSource: "manual_entry"
    };

    try {
      const preview = await previewImport(request);
      const row = preview.rows[0];

      if (!row || row.status === "error" || row.status === "duplicate") {
        const grouped = groupMessagesByField(row?.messages ?? ["Venture could not check this listing."]);
        const visible = new Set(
          isPlace
            ? ["name", "short_description", "address_line1", "location", "source_url"]
            : ["title", "venue_name", "start_at", "end_at", "short_description", "source_url", "price"]
        );
        const shown: Record<string, string[]> = {};

        for (const [field, messages] of Object.entries(grouped)) {
          const target = visible.has(field) ? field : "general";
          shown[target] = [...(shown[target] ?? []), ...messages];
        }

        setErrors(shown);
        return;
      }

      const result = await commitImport(request);
      const committed = result.rows[0];

      if (!committed || committed.status !== "imported") {
        setErrors({ general: [committed?.message ?? result.message] });
        return;
      }

      setSaved({
        entityId: committed.entityId,
        name: displayName,
        notes: row.messages.filter((message) => !/generated automatically/i.test(message))
      });
    } catch (error) {
      setErrors({
        general: [error instanceof Error ? error.message : "Something went wrong. Try again."]
      });
    } finally {
      setBusy(false);
    }
  }

  function startOver(keepEventDetails: boolean) {
    setSaved(null);
    setErrors({});

    if (keepEventDetails) {
      setFields((current) => ({ ...current, date: "", start_time: "", end_time: "" }));
      window.setTimeout(() => document.getElementById(id("date"))?.focus(), 0);
      return;
    }

    setFields(isPlace ? EMPTY_PLACE : EMPTY_EVENT);
    setClosedDays([]);
    window.setTimeout(() => document.getElementById(id(isPlace ? "name" : "title"))?.focus(), 0);
  }

  if (saved) {
    return (
      <section className={styles.saved} aria-live="polite">
        <p className={styles.savedLabel}>Saved as a draft</p>
        <h3>{saved.name}</h3>
        <p>It isn&apos;t visible to anyone yet. Open it to check the details, then publish.</p>

        {saved.notes.length > 0 ? (
          <div className={styles.notes}>
            <strong>Worth adding before you publish</strong>
            <ul>
              {saved.notes.map((note) => (
                <li key={note}>{note.replace(/^ERROR:\s*/, "")}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className={styles.savedActions}>
          {saved.entityId ? (
            <Link className={styles.primaryButton} href={`/admin/listings/${entityType}/${saved.entityId}`}>
              Open and publish
            </Link>
          ) : null}
          {!isPlace ? (
            <button type="button" className={styles.secondaryButton} onClick={() => startOver(true)}>
              Add another date
            </button>
          ) : null}
          <button type="button" className={styles.secondaryButton} onClick={() => startOver(false)}>
            Add another {isPlace ? "place" : "event"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
      {isPlace ? (
        <>
          <Field id={id("name")} label="Name" errors={errors.name}>
            <input {...inputProps("name")} autoComplete="off" maxLength={180} />
          </Field>

          <Field id={id("place_type")} label="Type">
            <select {...inputProps("place_type")}>
              {PLACE_TYPES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>

          <Field
            id={id("short_description")}
            label="One-line description"
            hint="What makes it worth going to, in a sentence."
            errors={errors.short_description}
          >
            <textarea {...inputProps("short_description")} rows={2} maxLength={500} />
          </Field>

          <Field id={id("address_line1")} label="Street address" errors={errors.address_line1}>
            <input {...inputProps("address_line1")} autoComplete="off" placeholder="364 Smith Street" />
          </Field>

          <Field id={id("location")} label="Map location" hint="Find the place on Google Maps, then paste the full link from your browser's address bar. Coordinates also work." errors={errors.location}>
            <input {...inputProps("location")} autoComplete="off" inputMode="url" />
            {coordinates ? (
              <p className={isInWinnipeg(coordinates) ? styles.pinOk : styles.pinWarn}>
                {isInWinnipeg(coordinates) ? "✓ Pin found" : "⚠ This pin is outside Winnipeg"}: {coordinates.latitude.toFixed(5)}, {coordinates.longitude.toFixed(5)}{" "}
                <a href={`https://www.google.com/maps?q=${coordinates.latitude},${coordinates.longitude}`} target="_blank" rel="noreferrer">
                  Check on map
                </a>
              </p>
            ) : null}
          </Field>

          <Field id={id("neighbourhood")} label="Area">
            <select {...inputProps("neighbourhood")}>
              {NEIGHBOURHOODS.map((area) => (
                <option key={area} value={area}>{area}</option>
              ))}
            </select>
          </Field>

          <Field id={id("source_url")} label="Website" hint="Their own site is best. This is also where you checked the details." errors={errors.source_url}>
            <input {...inputProps("source_url")} type="url" inputMode="url" autoComplete="off" placeholder="https://" />
          </Field>

          <Field id={id("price_level")} label="Price" optional>
            <select {...inputProps("price_level")}>
              <option value="">Not sure</option>
              <option value="1">$ · under $15 a person</option>
              <option value="2">$$ · $15–30</option>
              <option value="3">$$$ · $30–60</option>
              <option value="4">$$$$ · over $60</option>
            </select>
          </Field>

          <fieldset className={styles.fieldset}>
            <legend>
              Usual hours <span className={styles.optional}>(optional)</span>
            </legend>
            <p className={styles.hint}>Venture uses hours to avoid planning a stop when a place is closed. Leave empty if you&apos;re not sure.</p>
            <div className={styles.inline}>
              <label htmlFor={id("opens")}>
                Opens
                <input {...inputProps("opens")} type="time" />
              </label>
              <label htmlFor={id("closes")}>
                Closes
                <input {...inputProps("closes")} type="time" />
              </label>
            </div>
            <p className={styles.dayLabel}>Closed on</p>
            <div className={styles.days}>
              {WEEKDAYS.map((day) => {
                const checked = closedDays.includes(day);
                return (
                  <label key={day} className={checked ? styles.dayChecked : styles.day}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setClosedDays((current) =>
                          checked ? current.filter((value) => value !== day) : [...current, day]
                        )
                      }
                    />
                    {DAY_LABELS[day]}
                  </label>
                );
              })}
            </div>
            {errors.hours ? (
              <ul className={styles.fieldErrors} role="alert">
                {errors.hours.map((error) => <li key={error}>{error}</li>)}
              </ul>
            ) : null}
          </fieldset>
        </>
      ) : (
        <>
          <Field id={id("title")} label="Event name" errors={errors.title}>
            <input {...inputProps("title")} autoComplete="off" maxLength={200} />
          </Field>

          <Field
            id={id("venue_name")}
            label="Venue"
            errors={errors.venue_name}
          >
            <VenuePicker
              id={id("venue_name")}
              initialVenues={venues}
              selectedSlug={fields.venue_slug ?? ""}
              onSelect={selectVenue}
              invalid={Boolean(errors.venue_name?.length)}
              describedBy={errors.venue_name?.length ? `${id("venue_name")}-error` : undefined}
            />
          </Field>

          <Field id={id("date")} label="Date" errors={errors.date ?? errors.start_at}>
            <input {...inputProps("date")} type="date" />
          </Field>

          <div className={styles.inline}>
            <Field id={id("start_time")} label="Starts" errors={errors.start_time}>
              <input {...inputProps("start_time")} type="time" />
            </Field>
            <Field id={id("end_time")} label="Ends" optional errors={errors.end_at}>
              <input {...inputProps("end_time")} type="time" />
            </Field>
          </div>

          <Field id={id("primary_category")} label="Category">
            <select {...inputProps("primary_category")}>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </Field>

          <Field id={id("short_description")} label="One-line description" hint="What it is and who it's for, in a sentence." errors={errors.short_description}>
            <textarea {...inputProps("short_description")} rows={2} maxLength={500} />
          </Field>

          <Field id={id("source_url")} label="Event page" hint="The venue's or organizer's own page for this event." errors={errors.source_url}>
            <input {...inputProps("source_url")} type="url" inputMode="url" autoComplete="off" placeholder="https://" />
          </Field>

          <Field id={id("ticket_url")} label="Ticket link" optional>
            <input {...inputProps("ticket_url")} type="url" inputMode="url" autoComplete="off" placeholder="https://" />
          </Field>

          <fieldset className={styles.fieldset}>
            <legend>Price</legend>
            <div className={styles.inline}>
              <label htmlFor={id("price_type")}>
                Tickets
                <select {...inputProps("price_type")}>
                  <option value="unknown">Not listed</option>
                  <option value="free">Free</option>
                  <option value="fixed">One price</option>
                  <option value="range">Price range</option>
                  <option value="donation">Pay what you can</option>
                </select>
              </label>
              {fields.price_type === "fixed" || fields.price_type === "range" ? (
                <label htmlFor={id("minimum_price_cad")}>
                  {fields.price_type === "range" ? "From ($)" : "Price ($)"}
                  <input {...inputProps("minimum_price_cad")} type="number" min="0" step="0.01" inputMode="decimal" />
                </label>
              ) : null}
              {fields.price_type === "range" ? (
                <label htmlFor={id("maximum_price_cad")}>
                  To ($)
                  <input {...inputProps("maximum_price_cad")} type="number" min="0" step="0.01" inputMode="decimal" />
                </label>
              ) : null}
            </div>
            {errors.price ? (
              <ul className={styles.fieldErrors} role="alert">
                {errors.price.map((error) => <li key={error}>{error}</li>)}
              </ul>
            ) : null}
          </fieldset>

          <Field id={id("organizer_name")} label="Organizer" optional hint="Leave empty to use the venue.">
            <input {...inputProps("organizer_name")} autoComplete="off" />
          </Field>

          <Field id={id("age_label")} label="Ages" optional>
            <select {...inputProps("age_label")}>
              <option value="">Not listed</option>
              <option value="All ages">All ages</option>
              <option value="18+">18+</option>
            </select>
          </Field>
        </>
      )}

      {errors.general ? (
        <ul className={styles.formErrors} role="alert">
          {errors.general.map((error) => <li key={error}>{error}</li>)}
        </ul>
      ) : null}

      <div className={styles.submitRow}>
        <button type="submit" className={styles.primaryButton} disabled={busy}>
          {busy ? "Saving…" : "Save as draft"}
        </button>
        <p className={styles.hint}>Drafts stay private until you publish them.</p>
      </div>
    </form>
  );
}
