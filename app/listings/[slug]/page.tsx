import type {
  Metadata
} from "next";
import {
  notFound
} from "next/navigation";

import {
  ClaimListingForm
} from "@/components/claim-listing-form";
import {
  ListingDetailAnalytics
} from "@/components/analytics/listing-detail-analytics";
import {
  ListingDirectionsLink,
  ListingPlanLink
} from "@/components/listing-detail-links";
import {
  ListingShareButton
} from "@/components/listing-share-button";
import {
  SaveButton
} from "@/components/save-button";
import {
  ListingPhotoFrame
} from "@/components/listing-photo-frame";
import {
  ReportIssueForm
} from "@/components/report-issue-form";
import {
  VisitButton
} from "@/components/visit-button";
import {
  getPublishedListingDetailBySlug,
  type PublicEventDetail,
  type PublicListingDetail,
  type PublicPlaceDetail
} from "@/lib/data/listing-detail";

import styles from "./listing.module.css";

export const dynamic =
  "force-dynamic";

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};



type IconName =
  | "clock"
  | "pin"
  | "price"
  | "spark"
  | "directions"
  | "phone"
  | "globe"
  | "menu"
  | "mail"
  | "reserve"
  | "ticket"
  | "access"
  | "transit"
  | "parking";

function Icon({
  name
}: {
  name: IconName;
}) {
  const paths: Record<IconName, React.ReactNode> = {
    clock: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    pin: (
      <>
        <path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    price: (
      <>
        <path d="M12 3v18" />
        <path d="M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.3 2.5 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1L6.5 8.5l4.1-1.4L12 3Z" />
        <path d="m18.5 14 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
      </>
    ),
    directions: (
      <>
        <path d="m4 12 16-8-7 16-2.2-6.8L4 12Z" />
      </>
    ),
    phone: (
      <>
        <path d="M7 4h3l1.4 4-2 1.4a14 14 0 0 0 5.2 5.2l1.4-2L20 14v3c0 1.7-1.3 3-3 3C9.8 20 4 14.2 4 7c0-1.7 1.3-3 3-3Z" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.2 2.5 3.3 5.5 3.3 9S14.2 18.5 12 21c-2.2-2.5-3.3-5.5-3.3-9S9.8 5.5 12 3Z" />
      </>
    ),
    menu: (
      <>
        <path d="M5 5h14M5 9h14M5 13h9" />
        <path d="M6 18h12" />
      </>
    ),
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </>
    ),
    reserve: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3v4M16 3v4M4 9h16M9 14h6" />
      </>
    ),
    ticket: (
      <>
        <path d="M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V7Z" />
        <path d="M12 8.5v7" />
      </>
    ),
    access: (
      <>
        <circle cx="12" cy="4.5" r="1.8" />
        <path d="M12 7.5v5.5h4.5l2 5" />
        <path d="M12 10H8.5" />
        <path d="M9.2 12.6a5 5 0 1 0 6.3 6.6" />
      </>
    ),
    transit: (
      <>
        <rect x="5" y="3.5" width="14" height="13" rx="2.5" />
        <path d="M5 10.5h14M8.5 13.8h.01M15.5 13.8h.01M8 20l1.5-3.5M16 20l-1.5-3.5" />
      </>
    ),
    parking: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M10 16.5v-9h3a2.8 2.8 0 0 1 0 5.6h-3" />
      </>
    )
  };

  return (
    <svg
      className={styles.iconSvg}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
const DAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday"
] as const;

function readable(
  value: string
): string {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatDate(
  value: string | null,
  options?: Intl.DateTimeFormatOptions,
  timezone = "America/Winnipeg"
): string {
  if (!value) {
    return "Not confirmed";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Not confirmed";
  }

  return new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: timezone,
      month: "short",
      day: "numeric",
      year: "numeric",
      ...options
    }
  ).format(date);
}

function formatTime(
  value: string
): string {
  const match = value.match(
    /^(\d{1,2}):(\d{2})$/
  );

  if (!match) {
    return value;
  }

  const hour = Number(match[1]);
  const minute = match[2];
  const displayHour =
    hour % 12 || 12;
  const suffix =
    hour >= 12 ? "PM" : "AM";

  return `${displayHour}:${minute} ${suffix}`;
}

function getDayHours(
  detail: PublicPlaceDetail,
  day: string
): string {
  const raw =
    detail.weeklyHours[day];

  if (!raw) {
    return "Hours not confirmed";
  }

  const first = Array.isArray(raw)
    ? raw[0]
    : raw;

  if (
    !first ||
    typeof first !== "object"
  ) {
    return "Hours not confirmed";
  }

  const record = first as Record<
    string,
    unknown
  >;

  if (record.closed === true) {
    return "Closed";
  }

  const open =
    typeof record.open === "string"
      ? record.open
      : "";
  const close =
    typeof record.close === "string"
      ? record.close
      : "";

  if (!open || !close) {
    return "Hours not confirmed";
  }

  return `${formatTime(open)}–${formatTime(close)}`;
}

function getTodayName(): string {
  return new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "America/Winnipeg",
      weekday: "long"
    }
  )
    .format(new Date())
    .toLowerCase();
}

function getCurrentPlaceStatus(
  detail: PublicPlaceDetail
): string {
  if (
    detail.openStatus ===
    "temporarily_closed"
  ) {
    return "Temporarily closed";
  }

  if (
    detail.openStatus ===
    "permanently_closed"
  ) {
    return "Permanently closed";
  }

  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "America/Winnipeg",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }
    ).formatToParts(new Date());
  const day =
    parts.find(
      (part) => part.type === "weekday"
    )?.value.toLowerCase() ?? "monday";
  const hour = Number(
    parts.find(
      (part) => part.type === "hour"
    )?.value ?? 0
  );
  const minute = Number(
    parts.find(
      (part) => part.type === "minute"
    )?.value ?? 0
  );
  const now = hour * 60 + minute;
  const raw = detail.weeklyHours[day];
  const first = Array.isArray(raw)
    ? raw[0]
    : raw;

  if (
    !first ||
    typeof first !== "object"
  ) {
    return readable(detail.openStatus);
  }

  const record = first as Record<
    string,
    unknown
  >;

  if (record.closed === true) {
    return "Closed today";
  }

  const toMinutes = (value: unknown) => {
    if (typeof value !== "string") {
      return null;
    }

    const match = value.match(
      /^(\d{1,2}):(\d{2})$/
    );

    if (!match) {
      return null;
    }

    return Number(match[1]) * 60 +
      Number(match[2]);
  };
  const open = toMinutes(record.open);
  const close = toMinutes(record.close);

  if (open === null || close === null) {
    return readable(detail.openStatus);
  }

  const isOpen = close > open
    ? now >= open && now < close
    : now >= open || now < close;

  return isOpen
    ? "Open now"
    : "Closed now";
}

function hostName(
  url: string
): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function fullAddress(
  detail: PublicListingDetail
): string {
  return [
    detail.addressLine1,
    detail.addressLine2,
    detail.city,
    detail.province,
    detail.postalCode
  ]
    .filter(Boolean)
    .join(", ");
}

function directionsUrl(
  detail: PublicListingDetail
): string {
  const destination =
    detail.latitude !== null &&
    detail.longitude !== null
      ? `${detail.latitude},${detail.longitude}`
      : fullAddress(detail);

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

function placePrice(
  detail: PublicPlaceDetail
): string {
  return detail.priceLevel
    ? "$".repeat(detail.priceLevel)
    : "Price not listed";
}

function eventPrice(
  detail: PublicEventDetail
): string {
  if (detail.priceType === "free") {
    return "Free";
  }

  if (detail.priceType === "donation") {
    return "Donation";
  }

  const minimum =
    detail.minimumPriceCad;
  const maximum =
    detail.maximumPriceCad;

  if (
    minimum !== null &&
    maximum !== null &&
    minimum !== maximum
  ) {
    return `$${minimum}–$${maximum}`;
  }

  if (minimum !== null) {
    return `$${minimum}`;
  }

  if (maximum !== null) {
    return `$${maximum}`;
  }

  return "Price not listed";
}

function eventSchedule(
  detail: PublicEventDetail
): string {
  const dayKey = (value: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: detail.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(value));
  const start = formatDate(
    detail.startAt,
    {
      weekday: "long",
      year: undefined,
      hour: "numeric",
      minute: "2-digit"
    },
    detail.timezone
  );

  if (
    !detail.endAt ||
    !Number.isFinite(new Date(detail.startAt).getTime()) ||
    !Number.isFinite(new Date(detail.endAt).getTime())
  ) {
    return start;
  }

  const sameDay = dayKey(detail.startAt) === dayKey(detail.endAt);
  const end = formatDate(
    detail.endAt,
    sameDay
      ? { month: undefined, day: undefined, year: undefined, hour: "numeric", minute: "2-digit" }
      : { weekday: "short", year: undefined, hour: "numeric", minute: "2-digit" },
    detail.timezone
  );

  return `${start} – ${end}`;
}

export async function generateMetadata({
  params
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail =
    await getPublishedListingDetailBySlug(
      slug
    );

  if (!detail) {
    return {
      title: "Listing not found | Venture"
    };
  }

  return {
    title: `${detail.name} | Venture Winnipeg`,
    description:
      detail.shortDescription,
    openGraph: detail.photo
      ? {
          images: [
            {
              url: detail.photo.url,
              alt: detail.photo.altText || detail.name
            }
          ]
        }
      : undefined
  };
}

export default async function ListingPage({
  params
}: PageProps) {
  const { slug } = await params;
  const detail =
    await getPublishedListingDetailBySlug(
      slug
    );

  if (!detail) {
    notFound();
  }

  const address =
    fullAddress(detail);
  const categories = [
    detail.primaryCategory,
    ...detail.secondaryCategories,
    ...detail.tags
  ].filter(
    (value, index, values) =>
      Boolean(value) &&
      values.indexOf(value) === index
  );
  const officialUrl =
    detail.officialWebsite ||
    detail.primarySourceUrl;
  const today = getTodayName();
  const currentStatus =
    detail.entityType === "place"
      ? getCurrentPlaceStatus(detail)
      : eventSchedule(detail);
  const currentPrice =
    detail.entityType === "place"
      ? placePrice(detail)
      : eventPrice(detail);
  const cuisineOrVenue =
    detail.entityType === "place"
      ? detail.cuisinePrimary ||
        detail.primaryCategory
      : detail.venueName ||
        detail.organizerName;
  const reservationOrTicketUrl =
    detail.entityType === "place"
      ? detail.reservationUrl
      : detail.ticketUrl;
  const listingDirectionsUrl = address
    ? directionsUrl(detail)
    : null;

  const listingSnapshot = {
    id: detail.id,
    slug: detail.slug,
    type:
      detail.entityType === "place"
        ? "restaurant" as const
        : "event" as const,
    name: detail.name,
    category: detail.primaryCategory,
    subtitle: detail.shortDescription,
    description:
      detail.fullDescription ??
      detail.shortDescription,
    statusLabel: currentStatus,
    statusTone:
      detail.entityType === "place" &&
      currentStatus.toLowerCase().includes("open")
        ? "green" as const
        : "purple" as const,
    timeOrHours: currentStatus,
    price: currentPrice,
    distance:
      detail.neighbourhood ?? "Winnipeg",
    verification:
      detail.verificationStatus,
    lastChecked:
      detail.sourceCheckedAt ?? "",
    imageClass: detail.photo
      ? "image-uploaded"
      : "listing-detail",
    imageUrl: detail.photo?.url ?? null,
    neighbourhood:
      detail.neighbourhood ?? "Winnipeg",
    venueName:
      detail.entityType === "event"
        ? detail.venueName ?? undefined
        : undefined,
    address:
      address || undefined,
    officialUrl:
      officialUrl ?? undefined,
    ticketUrl:
      detail.entityType === "event"
        ? detail.ticketUrl ?? undefined
        : undefined,
    latitude:
      detail.latitude ?? undefined,
    longitude:
      detail.longitude ?? undefined,
    startAt:
      detail.entityType === "event"
        ? detail.startAt
        : undefined,
    endAt:
      detail.entityType === "event"
        ? detail.endAt ?? undefined
        : undefined,
    doorsAt:
      detail.entityType === "event"
        ? detail.doorsAt ?? undefined
        : undefined,
    timezone:
      detail.entityType === "event"
        ? detail.timezone
        : undefined,
    weeklyHours:
      detail.entityType === "place"
        ? detail.weeklyHours
        : undefined,
    placeType:
      detail.entityType === "place"
        ? detail.placeType
        : undefined,
    minimumPriceCad:
      detail.entityType === "event"
        ? detail.minimumPriceCad
        : undefined,
    maximumPriceCad:
      detail.entityType === "event"
        ? detail.maximumPriceCad
        : undefined,
    priceLevel:
      detail.entityType === "place"
        ? detail.priceLevel
        : undefined,
    ageLabel:
      detail.entityType === "event"
        ? detail.ageLabel
        : undefined,
    indoorOutdoor:
      detail.entityType === "event"
        ? detail.indoorOutdoor
        : undefined,
    searchTerms: categories
  };

  const isPlace = detail.entityType === "place";
  const isOpen = isPlace && currentStatus === "Open now";
  const metaLine = [
    detail.primaryCategory,
    detail.neighbourhood || detail.city,
    isPlace && detail.priceLevel ? placePrice(detail) : null
  ]
    .filter(Boolean)
    .join(" · ");
  const gettingThere = [
    {
      key: "accessibility",
      icon: "access" as const,
      title: "Accessibility",
      note: detail.accessibilityNotes
    },
    {
      key: "transit",
      icon: "transit" as const,
      title: "Transit",
      note: detail.transitNotes
    },
    {
      key: "parking",
      icon: "parking" as const,
      title: "Parking",
      note: detail.parkingNotes
    }
  ];

  type Action = {
    key: string;
    href: string;
    label: string;
    icon: IconName;
    detail: string;
    external: boolean;
    ariaLabel?: string;
  };
  const actions: Action[] = [
    listingDirectionsUrl
      ? { key: "directions", href: listingDirectionsUrl, label: "Directions", icon: "directions", detail: "", external: true }
      : null,
    reservationOrTicketUrl
      ? {
          key: "book",
          href: reservationOrTicketUrl,
          label: isPlace ? "Reserve" : "Tickets",
          icon: isPlace ? "reserve" : "ticket",
          detail: isPlace ? "Book a table" : "Buy tickets",
          external: true
        }
      : null,
    isPlace && detail.officialPhone
      ? {
          key: "call",
          href: `tel:${detail.officialPhone}`,
          label: "Call",
          icon: "phone",
          detail: detail.officialPhone,
          external: false,
          ariaLabel: `Call ${detail.officialPhone}`
        }
      : null,
    isPlace && detail.menuUrl
      ? { key: "menu", href: detail.menuUrl, label: "Menu", icon: "menu", detail: "See the menu", external: true }
      : null,
    officialUrl
      ? { key: "website", href: officialUrl, label: "Website", icon: "globe", detail: hostName(officialUrl), external: true }
      : null,
    isPlace && detail.officialEmail
      ? {
          key: "email",
          href: `mailto:${detail.officialEmail}`,
          label: "Email",
          icon: "mail",
          detail: detail.officialEmail,
          external: false,
          ariaLabel: `Email ${detail.name}`
        }
      : null
  ].filter((action): action is Action => action !== null);
  /* Four square tiles fit a phone; the rest become rows in the details list. */
  const tileActions = actions.slice(0, 4);
  const rowActions = actions.slice(4).filter((action) => action.key !== "call");

  return (
    <main className={styles.page}>
      <ListingDetailAnalytics
        listing={listingSnapshot}
      />

      <ListingPhotoFrame
        name={detail.name}
        entityType={detail.entityType}
        category={detail.primaryCategory}
        photo={detail.photo}
        variant="hero"
      />

      <div className={styles.sheet}>
        <header className={styles.header}>
          <div className={styles.titleBlock}>
            <h1>{detail.name}</h1>
            {metaLine ? <p>{metaLine}</p> : null}
          </div>
          <div className={styles.headerActions}>
            <ListingShareButton
              listing={listingSnapshot}
              source="listing-detail"
            />
            <SaveButton listing={listingSnapshot} />
          </div>
        </header>

        <nav
          className={styles.actions}
          aria-label="Actions"
        >
          {tileActions.map((action) =>
            action.key === "directions" && listingDirectionsUrl ? (
              <ListingDirectionsLink
                key={action.key}
                className={`${styles.tile} ${styles.tilePrimary}`}
                listing={listingSnapshot}
                href={listingDirectionsUrl}
              >
                <Icon name="directions" />
                Directions
              </ListingDirectionsLink>
            ) : (
              <a
                key={action.key}
                className={styles.tile}
                href={action.href}
                target={action.external ? "_blank" : undefined}
                rel={action.external ? "noreferrer" : undefined}
                aria-label={action.ariaLabel}
              >
                <Icon name={action.icon} />
                {action.label}
              </a>
            )
          )}
        </nav>

        <div className={styles.about}>
          <p>{detail.shortDescription}</p>
          {detail.fullDescription ? (
            <details>
              <summary>Read more</summary>
              <p>{detail.fullDescription}</p>
            </details>
          ) : null}
        </div>

        {detail.warningMessage ? (
          <div
            className={styles.warning}
            role="note"
          >
            <strong>Before you go</strong>
            <p>{detail.warningMessage}</p>
          </div>
        ) : null}

        <section
          className={styles.card}
          aria-label="Details"
        >
          {isPlace ? (
            <details className={styles.hoursRow}>
              <summary className={styles.row}>
                <span className={styles.rowIcon}><Icon name="clock" /></span>
                <span className={styles.rowText}>
                  <strong className={isOpen ? styles.open : undefined}>
                    {currentStatus}
                  </strong>
                  <small>
                    {getDayHours(detail, today) === "Hours not confirmed"
                      ? "Hours not confirmed yet"
                      : `Today ${getDayHours(detail, today)}`}
                  </small>
                </span>
                <b className={styles.chevron} aria-hidden="true">›</b>
              </summary>
              <div className={styles.hours}>
                {DAY_ORDER.map((day) => (
                  <div
                    className={`${styles.hourRow} ${
                      day === today ? styles.today : ""
                    }`}
                    key={day}
                  >
                    <span>{day === today ? "Today" : readable(day)}</span>
                    <span>{getDayHours(detail, day)}</span>
                  </div>
                ))}
              </div>
            </details>
          ) : (
            <div className={styles.row}>
              <span className={styles.rowIcon}><Icon name="clock" /></span>
              <span className={styles.rowText}>
                <strong>{eventSchedule(detail)}</strong>
                {detail.doorsAt ? (
                  <small>
                    Doors{" "}
                    {formatDate(
                      detail.doorsAt,
                      { month: undefined, day: undefined, year: undefined, hour: "numeric", minute: "2-digit" },
                      detail.timezone
                    )}
                  </small>
                ) : null}
              </span>
            </div>
          )}

          {address && listingDirectionsUrl ? (
            <ListingDirectionsLink
              className={styles.row}
              listing={listingSnapshot}
              href={listingDirectionsUrl}
            >
              <span className={styles.rowIcon}><Icon name="pin" /></span>
              <span className={styles.rowText}>
                <strong>
                  {!isPlace && detail.venueName
                    ? detail.venueName
                    : detail.addressLine1 || address}
                </strong>
                <small>
                  {!isPlace && detail.venueName
                    ? address
                    : [detail.addressLine2, detail.neighbourhood || detail.city]
                        .filter(Boolean)
                        .join(" · ")}
                </small>
              </span>
              <b className={styles.chevron} aria-hidden="true">›</b>
            </ListingDirectionsLink>
          ) : null}

          <div className={styles.row}>
            <span className={styles.rowIcon}><Icon name="price" /></span>
            <span className={styles.rowText}>
              <strong>{currentPrice}</strong>
              <small>
                {isPlace
                  ? cuisineOrVenue || "Price"
                  : detail.ageLabel || "Price"}
              </small>
            </span>
          </div>

          {isPlace && detail.officialPhone ? (
            <a
              className={styles.row}
              href={`tel:${detail.officialPhone}`}
            >
              <span className={styles.rowIcon}><Icon name="phone" /></span>
              <span className={styles.rowText}>
                <strong>{detail.officialPhone}</strong>
                <small>Call</small>
              </span>
              <b className={styles.chevron} aria-hidden="true">›</b>
            </a>
          ) : null}

          {rowActions.map((action) => (
            <a
              className={styles.row}
              href={action.href}
              target={action.external ? "_blank" : undefined}
              rel={action.external ? "noreferrer" : undefined}
              aria-label={action.ariaLabel}
              key={action.key}
            >
              <span className={styles.rowIcon}><Icon name={action.icon} /></span>
              <span className={styles.rowText}>
                <strong>{action.label}</strong>
                <small>{action.detail}</small>
              </span>
              <b className={styles.chevron} aria-hidden="true">›</b>
            </a>
          ))}
        </section>

        <section className={styles.section}>
          <h2>Getting there</h2>
          <div className={styles.card}>
            {gettingThere.map((item) => (
              <div
                className={`${styles.row} ${styles.noteRow}`}
                key={item.key}
              >
                <span
                  className={`${styles.rowIcon} ${styles[`${item.key}Icon`]}`}
                >
                  <Icon name={item.icon} />
                </span>
                <span className={styles.rowText}>
                  <strong>{item.title}</strong>
                  <small className={item.note ? undefined : styles.unconfirmed}>
                    {item.note || "Not confirmed yet"}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </section>

        {categories.length > 0 ? (
          <section className={styles.section}>
            <h2>Good to know</h2>
            <ul className={styles.chips}>
              {categories.map((category) => (
                <li key={category}>{readable(category)}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <ListingPlanLink
          className={styles.planCard}
          listing={listingSnapshot}
        >
          <span>
            <strong>Plan a night around it</strong>
            <small>Venture adds food, a show or drinks that fit.</small>
          </span>
          <b aria-hidden="true">→</b>
        </ListingPlanLink>

        <div className={styles.visit}>
          <VisitButton listing={listingSnapshot} />
        </div>

        <section className={styles.communityActions}>
          {isPlace ? (
            <ClaimListingForm
              placeId={detail.id}
              listingName={detail.name}
            />
          ) : null}
          <ReportIssueForm
            entityId={detail.id}
            entityType={detail.entityType}
            listingName={detail.name}
          />
        </section>
      </div>
    </main>
  );
}
