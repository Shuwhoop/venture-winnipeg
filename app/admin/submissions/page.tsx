import Link from "next/link";

import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";

import {
  completeLinkedSubmission,
  openSubmissionInEditor,
  publishEventSubmission,
  publishRestaurantSubmission,
  rejectSubmission,
  requestSubmissionChanges,
  saveSubmissionReview
} from "./actions";

import ModerationQueueTools from "./moderation-queue-tools";

import styles from "./page.module.css";


export const dynamic =
  "force-dynamic";


type SubmissionRow = {
  id: string;
  submission_type:
    | "restaurant"
    | "event";
  status:
    | "pending"
    | "in_review"
    | "needs_changes";
  submitter_name: string;
  submitter_email: string;
  submitter_relationship: string;
  payload: Record<
    string,
    unknown
  >;
  source_url: string | null;
  submitter_notes: string | null;
  review_notes: string | null;
  linked_entity_type: "place" | "event" | null;
  linked_entity_id: string | null;
  approved_entity_type: "place" | "event" | null;
  approved_entity_id: string | null;
  created_at: string;
};


type VenueOption = {
  id: string;
  name: string;
  address_line1: string;
};


const placeTypeOptions = [
  ["restaurant", "Restaurant"],
  ["cafe", "Cafe"],
  [
    "bakery_dessert",
    "Bakery or dessert"
  ],
  ["bar_pub", "Bar or pub"],
  ["brewery", "Brewery"],
  [
    "food_truck",
    "Food truck"
  ],
  [
    "fast_casual",
    "Fast casual"
  ],
  [
    "fine_dining",
    "Fine dining"
  ],
  [
    "late_night_food",
    "Late-night food"
  ],
  ["market", "Market"]
] as const;


function textValue(
  payload: Record<
    string,
    unknown
  >,
  key: string
): string {
  const value =
    payload[key];

  if (
    typeof value === "number"
  ) {
    return String(value);
  }

  return (
    typeof value === "string"
      ? value
      : ""
  );
}


function localDateTimeValue(
  payload: Record<
    string,
    unknown
  >,
  key: string
): string {
  const value =
    textValue(
      payload,
      key
    );

  if (!value) {
    return "";
  }

  if (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(
      value
    )
  ) {
    return value;
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "";
  }

  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone:
          "America/Winnipeg",

        year:
          "numeric",

        month:
          "2-digit",

        day:
          "2-digit",

        hour:
          "2-digit",

        minute:
          "2-digit",

        hourCycle:
          "h23"
      }
    ).formatToParts(date);

  const values =
    Object.fromEntries(
      parts.map(
        (part) => [
          part.type,
          part.value
        ]
      )
    );

  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}


function reference(
  id: string
): string {
  return id
    .replaceAll(
      "-",
      ""
    )
    .slice(
      0,
      8
    )
    .toUpperCase();
}


function formattedDate(
  value: string
): string {
  return new Intl.DateTimeFormat(
    "en-CA",
    {
      dateStyle:
        "medium",

      timeStyle:
        "short",

      timeZone:
        "America/Winnipeg"
    }
  ).format(
    new Date(value)
  );
}


export default async function ModerationPage() {
  const supabase =
    getSupabaseAdminClient();

  const [
    submissionsResult,
    venuesResult
  ] =
    await Promise.all([
      supabase
        .from(
          "listing_submissions"
        )
        .select(
          `
            id,
            submission_type,
            status,
            submitter_name,
            submitter_email,
            submitter_relationship,
            payload,
            source_url,
            submitter_notes,
            review_notes,
            linked_entity_type,
            linked_entity_id,
            approved_entity_type,
            approved_entity_id,
            created_at
          `
        )
        .in(
          "status",
          [
            "pending",
            "in_review",
            "needs_changes"
          ]
        )
        .order(
          "created_at",
          {
            ascending:
              true
          }
        )
        .limit(100),

      supabase
        .from("places")
        .select(
          `
            id,
            name,
            address_line1
          `
        )
        .in(
          "status",
          [
            "draft",
            "published"
          ]
        )
        .order(
          "name",
          {
            ascending:
              true
          }
        )
        .limit(500)
    ]);

  if (
    submissionsResult.error
  ) {
    throw new Error(
      `Could not load public submissions: ${submissionsResult.error.message}`
    );
  }

  if (
    venuesResult.error
  ) {
    throw new Error(
      `Could not load venues: ${venuesResult.error.message}`
    );
  }

  const submissions =
    (
      submissionsResult.data ??
      []
    ) as SubmissionRow[];

  const venues =
    (
      venuesResult.data ??
      []
    ) as VenueOption[];

  const restaurantSubmissions =
    submissions.filter(
      (submission) =>
        submission.submission_type ===
        "restaurant"
    );

  const eventSubmissions =
    submissions.filter(
      (submission) =>
        submission.submission_type ===
        "event"
    );

  const sections = [
    {
      id: "restaurant-submissions",
      title: "Places",
      hint: "Confirm the map pin before publishing.",
      empty: "No place submissions are waiting.",
      items: restaurantSubmissions
    },
    {
      id: "event-submissions",
      title: "Events",
      hint: "Link an existing place, or give coordinates for a new venue.",
      empty: "No event submissions are waiting.",
      items: eventSubmissions
    }
  ];

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <h1>Submissions</h1>

          <p>
            Places and events sent in by
            the public. Imported places
            and draft events are in{" "}
            <Link href="/admin/data-health?status=draft">
              Listings (Draft)
            </Link>
            .
          </p>
        </div>

        <div className={styles.counter}>
          <strong>
            {submissions.length}
          </strong>

          <small>waiting</small>
        </div>
      </header>

      {submissions.length > 0 ? (
        <ModerationQueueTools
          totalCount={
            submissions.length
          }
        />
      ) : null}

      {sections.map((section) => (
        <section
          className={styles.section}
          id={section.id}
          key={section.id}
        >
          <header className={styles.sectionHeading}>
            <h2>
              {section.title} (
              {section.items.length})
            </h2>

            <p>{section.hint}</p>
          </header>

          {section.items.length === 0 ? (
            <p className={styles.empty}>
              {section.empty}
            </p>
          ) : (
            <div className={styles.list}>
              {section.items.map(
                (submission) => (
                  <SubmissionCard
                    key={submission.id}
                    submission={submission}
                    venues={venues}
                    returnTo={`/admin/submissions#${section.id}`}
                  />
                )
              )}
            </div>
          )}
        </section>
      ))}
    </main>
  );
}


function SubmissionCard({
  submission,
  venues,
  returnTo
}: {
  submission:
    SubmissionRow;
  venues:
    VenueOption[];
  returnTo:
    string;
}) {
  const payload =
    submission.payload;

  const isRestaurant =
    submission.submission_type ===
    "restaurant";

  const title =
    isRestaurant
      ? textValue(
          payload,
          "name"
        )
      : textValue(
          payload,
          "title"
        );

  const linkedEntityType =
    submission.linked_entity_type ??
    submission.approved_entity_type;
  const linkedEntityId =
    submission.linked_entity_id ??
    submission.approved_entity_id;
  const hasLinkedListing =
    Boolean(
      linkedEntityType &&
      linkedEntityId
    );

  return (
    <details
      className={
        styles.card
      }
      data-kind={
        submission.submission_type === "event"
          ? "event"
          : "restaurant"
      }
      data-moderation-card="true"
      data-search={`${title} ${textValue(payload, "addressLine1")} ${textValue(payload, "venueName")} ${textValue(payload, "venueAddress")} ${textValue(payload, "organizerName")} ${textValue(payload, "neighbourhood")} ${textValue(payload, "category")} ${submission.submitter_name} ${submission.submitter_email}`.toLowerCase()}
      data-status={
        submission.status
      }
    >
      <summary
        className={
          styles.cardSummary
        }
      >
        <div>
          <span>
            {
              submission.status
                .replaceAll(
                  "_",
                  " "
                )
            }
          </span>

          <h3>
            {
              title ||
              "Untitled submission"
            }
          </h3>

          <p>
            Reference{" "}
            {
              reference(
                submission.id
              )
            }
            {" · "}
            {
              formattedDate(
                submission.created_at
              )
            }
          </p>
        </div>

        <div
          className={
            styles.submitter
          }
        >
          <strong>
            {
              submission.submitter_name
            }
          </strong>

          <a
            href={`mailto:${submission.submitter_email}`}
          >
            {
              submission.submitter_email
            }
          </a>

          <small>
            {
              submission.submitter_relationship
                .replaceAll(
                  "_",
                  " "
                )
            }
          </small>
        </div>

        <span className={styles.expandHint}>
          Expand
        </span>
      </summary>

      <form
        className={
          styles.form
        }
      >
        <input
          name="id"
          type="hidden"
          value={
            submission.id
          }
        />

        <input
          name="submissionType"
          type="hidden"
          value={
            submission.submission_type
          }
        />

        <input
          name="returnTo"
          type="hidden"
          value={
            returnTo
          }
        />

        <div className={styles.quickActionBar}>
          {hasLinkedListing &&
          linkedEntityType &&
          linkedEntityId ? (
            <Link
              className={styles.edit}
              href={`/admin/listings/${linkedEntityType}/${linkedEntityId}?returnTo=${encodeURIComponent(returnTo)}`}
            >
              Edit full listing
            </Link>
          ) : (
            <button
              className={styles.edit}
              formAction={openSubmissionInEditor}
            >
              Create draft & edit full listing
            </button>
          )}

          <span>
            Open the complete Venture editor, or use the queue actions below for a faster decision.
          </span>
        </div>

        <details className={styles.inlineEditor}>
          <summary>
            Show submission details and quick-edit fields
          </summary>

        {hasLinkedListing ? (
          <div
            className={
              styles.linkedNotice
            }
          >
            <strong>
              Full listing connected
            </strong>
            <span>
              Continue detailed editing in the linked {linkedEntityType}. The submission remains in this queue until the public listing is published and marked complete.
            </span>
          </div>
        ) : null}

        {isRestaurant ? (
          <RestaurantFields
            payload={
              payload
            }
          />
        ) : (
          <EventFields
            payload={
              payload
            }
            venues={
              venues
            }
          />
        )}

        <label
          className={
            styles.reviewNotes
          }
        >
          <span>
            Reviewer notes
          </span>

          <textarea
            defaultValue={
              submission.review_notes ??
              ""
            }
            name="reviewNotes"
            placeholder="Required when asking for changes"
            rows={
              3
            }
          />
        </label>

        <div
          className={
            styles.context
          }
        >
          <strong>
            Submission context
          </strong>

          <span>
            {
              submission.submitter_notes ||
              "No additional notes."
            }
          </span>

          {
            submission.source_url
              ? (
                <a
                  href={
                    submission.source_url
                  }
                  rel="noreferrer"
                  target="_blank"
                >
                  Open supporting source
                </a>
              )
              : null
          }
        </div>
        </details>

        <div
          className={
            styles.actions
          }
        >
          {hasLinkedListing &&
          linkedEntityType &&
          linkedEntityId ? (
            <>
              <Link
                className={
                  styles.edit
                }
                href={`/admin/listings/${linkedEntityType}/${linkedEntityId}?returnTo=${encodeURIComponent(returnTo)}`}
              >
                Edit full listing
              </Link>

              <button
                className={
                  styles.approve
                }
                formAction={
                  completeLinkedSubmission
                }
                formNoValidate
              >
                Mark complete after publishing
              </button>
            </>
          ) : (
            <button
              className={
                styles.edit
              }
              formAction={
                openSubmissionInEditor
              }
            >
              Create draft & edit full listing
            </button>
          )}

          <button
            className={
              styles.save
            }
            formAction={
              saveSubmissionReview
            }
          >
            Save review
          </button>

          <button
            className={
              styles.changes
            }
            formAction={
              requestSubmissionChanges
            }
          >
            Needs changes
          </button>

          {!hasLinkedListing ? (
            <>
              <button
                className={
                  styles.approve
                }
                formAction={
                  isRestaurant
                    ? publishRestaurantSubmission
                    : publishEventSubmission
                }
              >
                {isRestaurant
                  ? "Publish basic restaurant"
                  : "Publish basic event"}
              </button>

              <button
                className={
                  styles.reject
                }
                formAction={
                  rejectSubmission
                }
              >
                Reject
              </button>
            </>
          ) : null}
        </div>
      </form>
    </details>
  );
}


function RestaurantFields({
  payload
}: {
  payload:
    Record<string, unknown>;
}) {
  return (
    <>
      <div
        className={
          styles.grid
        }
      >
        <Field
          label="Business name"
          name="name"
          value={
            textValue(
              payload,
              "name"
            )
          }
          required
        />

        <Field
          label="Address"
          name="addressLine1"
          value={
            textValue(
              payload,
              "addressLine1"
            )
          }
          required
        />

        <Field
          label="Neighbourhood"
          name="neighbourhood"
          value={
            textValue(
              payload,
              "neighbourhood"
            )
          }
        />

        <Field
          label="Category"
          name="category"
          value={
            textValue(
              payload,
              "category"
            )
          }
          required
        />

        <Field
          label="Cuisine"
          name="cuisine"
          value={
            textValue(
              payload,
              "cuisine"
            )
          }
        />

        <label>
          <span>
            Venture type
          </span>

          <select
            defaultValue={
              textValue(
                payload,
                "placeType"
              ) || "restaurant"
            }
            name="placeType"
          >
            {
              placeTypeOptions.map(
                ([
                  value,
                  label
                ]) => (
                  <option
                    key={
                      value
                    }
                    value={
                      value
                    }
                  >
                    {label}
                  </option>
                )
              )
            }
          </select>
        </label>

        <Field
          label="Phone"
          name="phone"
          value={
            textValue(
              payload,
              "phone"
            )
          }
        />

        <Field
          label="Website"
          name="website"
          type="url"
          value={
            textValue(
              payload,
              "website"
            )
          }
        />

        <Field
          label="Latitude"
          name="latitude"
          type="number"
          placeholder="Example: 49.8951"
          value={
            textValue(
              payload,
              "latitude"
            )
          }
          required
        />

        <Field
          label="Longitude"
          name="longitude"
          type="number"
          placeholder="Example: -97.1384"
          value={
            textValue(
              payload,
              "longitude"
            )
          }
          required
        />

        <label
          className={
            styles.wide
          }
        >
          <span>
            Description
          </span>

          <textarea
            defaultValue={
              textValue(
                payload,
                "description"
              )
            }
            name="description"
            required
            rows={
              4
            }
          />
        </label>
      </div>

      <p
        className={
          styles.help
        }
      >
        Use coordinates from a trusted
        map source and confirm the pin
        lands on the correct entrance or
        building.
      </p>
    </>
  );
}


function EventFields({
  payload,
  venues
}: {
  payload:
    Record<string, unknown>;
  venues:
    VenueOption[];
}) {
  return (
    <>
      <div
        className={
          styles.grid
        }
      >
        <Field
          label="Event title"
          name="title"
          value={
            textValue(
              payload,
              "title"
            )
          }
          required
        />

        <Field
          label="Category"
          name="category"
          value={
            textValue(
              payload,
              "category"
            )
          }
          required
        />

        <Field
          label="Organizer"
          name="organizerName"
          value={
            textValue(
              payload,
              "organizerName"
            )
          }
          required
        />

        <Field
          label="Organizer website"
          name="organizerWebsite"
          type="url"
          value={
            textValue(
              payload,
              "organizerWebsite"
            )
          }
        />

        <Field
          label="Venue"
          name="venueName"
          value={
            textValue(
              payload,
              "venueName"
            )
          }
          required
        />

        <Field
          label="Venue address"
          name="venueAddress"
          value={
            textValue(
              payload,
              "venueAddress"
            )
          }
          required
        />

        <label
          className={
            styles.wide
          }
        >
          <span>
            Existing Venture venue
          </span>

          <select
            defaultValue={
              textValue(
                payload,
                "existingVenueId"
              )
            }
            name="existingVenueId"
          >
            <option value="">
              Create or automatically match the venue
            </option>

            {
              venues.map(
                (venue) => (
                  <option
                    key={
                      venue.id
                    }
                    value={
                      venue.id
                    }
                  >
                    {venue.name}
                    {" · "}
                    {
                      venue.address_line1
                    }
                  </option>
                )
              )
            }
          </select>
        </label>

        <Field
          label="New venue latitude"
          name="venueLatitude"
          type="number"
          placeholder="Only needed for a new venue"
          value={
            textValue(
              payload,
              "venueLatitude"
            )
          }
        />

        <Field
          label="New venue longitude"
          name="venueLongitude"
          type="number"
          placeholder="Only needed for a new venue"
          value={
            textValue(
              payload,
              "venueLongitude"
            )
          }
        />

        <Field
          label="Neighbourhood"
          name="neighbourhood"
          value={
            textValue(
              payload,
              "neighbourhood"
            )
          }
        />

        <Field
          label="Age label"
          name="ageLabel"
          value={
            textValue(
              payload,
              "ageLabel"
            )
          }
        />

        <Field
          label="Starts"
          name="startAt"
          type="datetime-local"
          value={
            localDateTimeValue(
              payload,
              "startAt"
            )
          }
          required
        />

        <Field
          label="Ends"
          name="endAt"
          type="datetime-local"
          value={
            localDateTimeValue(
              payload,
              "endAt"
            )
          }
        />

        <Field
          label="Minimum price"
          name="minimumPriceCad"
          type="number"
          value={
            textValue(
              payload,
              "minimumPriceCad"
            )
          }
        />

        <Field
          label="Maximum price"
          name="maximumPriceCad"
          type="number"
          value={
            textValue(
              payload,
              "maximumPriceCad"
            )
          }
        />

        <Field
          label="Ticket or official link"
          name="ticketUrl"
          type="url"
          value={
            textValue(
              payload,
              "ticketUrl"
            )
          }
          required
          wide
        />

        <label
          className={
            styles.wide
          }
        >
          <span>
            Description
          </span>

          <textarea
            defaultValue={
              textValue(
                payload,
                "description"
              )
            }
            name="description"
            required
            rows={
              5
            }
          />
        </label>

        <label
          className={
            styles.wide
          }
        >
          <span>
            Accessibility information
          </span>

          <textarea
            defaultValue={
              textValue(
                payload,
                "accessibilityNotes"
              )
            }
            name="accessibilityNotes"
            rows={
              3
            }
          />
        </label>
      </div>

      <p
        className={
          styles.help
        }
      >
        Selecting an existing venue
        ignores the new-coordinate
        fields. Leaving it blank makes
        Venture match by name and
        address, or create a new venue
        using the coordinates.
      </p>
    </>
  );
}


function Field({
  label,
  name,
  value,
  type = "text",
  required = false,
  wide = false,
  placeholder
}: {
  label:
    string;
  name:
    string;
  value:
    string;
  type?:
    string;
  required?:
    boolean;
  wide?:
    boolean;
  placeholder?:
    string;
}) {
  return (
    <label
      className={
        wide
          ? styles.wide
          : undefined
      }
    >
      <span>
        {label}
      </span>

      <input
        defaultValue={
          value
        }
        min={
          type === "number" &&
          !name.toLowerCase().includes(
            "latitude"
          ) &&
          !name.toLowerCase().includes(
            "longitude"
          )
            ? "0"
            : undefined
        }
        name={
          name
        }
        placeholder={
          placeholder
        }
        required={
          required
        }
        step={
          type === "number"
            ? "any"
            : undefined
        }
        type={
          type
        }
      />
    </label>
  );
}
