import Link from "next/link";
import type { ReactNode } from "react";

import {
  formatClock,
  formatDayLabel,
  formatWindow,
  fromTimeValue
} from "../builder-model";
import styles from "./plan-summary-card.module.css";

function readHours(duration: string): number | null {
  const match = duration.match(/\d+(?:\.\d+)?/);
  const hours = match ? Number(match[0]) : Number.NaN;

  return Number.isFinite(hours) && hours > 0 ? hours : null;
}

function Item({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <div className={styles.item}>
      <span className={styles.icon} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <span className={styles.text}>
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
    </div>
  );
}

/** The plan at a glance on the results page, with one way back to edit it. */
export function PlanSummaryCard({
  date,
  startTime,
  duration,
  partySize,
  occasionTitle,
  perPerson,
  groupTotal,
  transportation,
  maxTravelMinutes
}: {
  date: string;
  startTime: string;
  duration: string;
  partySize: number;
  occasionTitle: string;
  perPerson: string;
  groupTotal: string | null;
  transportation: string;
  maxTravelMinutes: number;
}) {
  const start = fromTimeValue(startTime);
  const hours = readHours(duration);
  const window =
    start === null
      ? startTime
      : hours === null
        ? `From ${formatClock(start)}`
        : formatWindow(start, start + Math.round(hours * 60));

  return (
    <section className={styles.card} aria-label="Your plan">
      <div className={styles.head}>
        <h2>Your plan</h2>
        <Link href="/build-outing" className={styles.edit}>Edit</Link>
      </div>
      <div className={styles.grid}>
        <Item
          icon={<><rect x="4" y="5" width="16" height="16" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>}
          title={formatDayLabel(date)}
          detail={window}
        />
        <Item
          icon={<><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9" r="2.6" /><path d="M3 20c1-3.5 3.4-5.5 6-5.5s5 2 6 5.5M15 15c2.6 0 4.6 1.6 5.6 4.5" /></>}
          title={partySize === 1 ? "Just you" : `${partySize} people`}
          detail={occasionTitle}
        />
        <Item
          icon={<><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2M3 10h18" /></>}
          title={perPerson === "Free" ? "Free" : `${perPerson} each`}
          detail={groupTotal ? `${groupTotal} for the group` : "Estimated"}
        />
        <Item
          icon={<><rect x="5" y="3" width="14" height="14" rx="3" /><path d="M5 11h14M8 21l1.5-4M16 21l-1.5-4" /></>}
          title={transportation}
          detail={`Up to ${maxTravelMinutes} min a hop`}
        />
      </div>
    </section>
  );
}
