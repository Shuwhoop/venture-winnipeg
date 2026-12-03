"use client";

import Link from "next/link";
import {
  usePathname
} from "next/navigation";

import styles from "./admin-command-bar.module.css";

const GROUPS = [
  {
    title: "Everyday",
    links: [
      ["/admin/data-health", "Listings"],
      ["/admin/import", "Add events and places"],
      ["/admin/submissions", "Submissions"],
      ["/admin/reports", "Reports"],
      ["/admin/beta", "Tester feedback"],
      ["/admin/newsletter/studio", "Newsletter studio"]
    ]
  },
  {
    title: "More tools",
    links: [
      ["/admin/quick-repair", "Quick repair"],
      ["/admin/newsletter", "Subscribers"],
      ["/admin/claims", "Business claims"],
      ["/admin/inventory-plan", "Inventory plan"],
      ["/admin/beta-readiness", "Beta readiness"],
      ["/admin/pwa-readiness", "App install readiness"],
      ["/admin/analytics", "Analytics"],
      ["/admin/analytics/funnels", "Funnels"],
      ["/admin/analytics/retention", "Retention"],
      ["/admin/analytics/inventory", "Inventory analytics"],
      ["/admin/analytics/feedback", "Feedback analysis"],
      ["/admin/users", "Profiles"],
      ["/admin/experiments", "Experiments"],
      ["/admin/recommendations", "Recommendations"],
      ["/admin/data-pipeline", "Data pipeline"]
    ]
  },
  {
    title: "Public Venture",
    links: [
      ["/", "View homepage"],
      ["/explore", "Explore"],
      ["/newsletter", "Newsletter page"],
      ["/submit", "Submit listing"]
    ]
  }
] as const;

const QUICK_LINKS = [
  ["/admin/data-health", "Listings"],
  ["/admin/import", "Add events"],
  ["/admin/submissions", "Inbox"],
  ["/admin/newsletter/studio", "Newsletter"]
] as const;

function isActive(
  pathname: string,
  href: string
): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }

  return pathname === href ||
    pathname.startsWith(`${href}/`);
}

function currentLabel(
  pathname: string
): string {
  for (const group of GROUPS) {
    const match = group.links.find(
      ([href]) => isActive(pathname, href)
    );

    if (match) {
      return match[1];
    }
  }

  if (
    pathname.startsWith(
      "/admin/listings/"
    )
  ) {
    return "Listing editor";
  }

  return "Admin workspace";
}

export function AdminCommandBar() {
  const pathname = usePathname();

  return (
    <nav
      className={styles.bar}
      aria-label="Venture administrator navigation"
    >
      <div className={styles.topRow}>
        <Link
          className={styles.homeLink}
          href="/admin"
        >
          <span className={styles.mark}>V</span>
          <span>
            Admin · {currentLabel(pathname)}
          </span>
        </Link>

        <div className={styles.quickLinks}>
          {QUICK_LINKS.map(([href, label]) => (
            <Link
              href={href}
              key={href}
              className={
                isActive(pathname, href)
                  ? styles.active
                  : ""
              }
            >
              {label}
            </Link>
          ))}
        </div>

        <details className={styles.details}>
          <summary className={styles.menuButton}>
            All tools
          </summary>

          <div className={styles.menu}>
            {GROUPS.map((group) => (
              <section
                className={styles.group}
                key={group.title}
              >
                <p className={styles.groupTitle}>
                  {group.title}
                </p>
                <div className={styles.links}>
                  {group.links.map(
                    ([href, label]) => (
                      <Link
                        href={href}
                        key={href}
                        className={
                          isActive(
                            pathname,
                            href
                          )
                            ? styles.active
                            : ""
                        }
                      >
                        {label}
                      </Link>
                    )
                  )}
                </div>
              </section>
            ))}
          </div>
        </details>
      </div>
    </nav>
  );
}
