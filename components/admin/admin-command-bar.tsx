"use client";

import Link from "next/link";
import {
  usePathname
} from "next/navigation";

import styles from "./admin-command-bar.module.css";

// Top-of-page admin menu. Quick links cover the everyday jobs; every other
// tool is listed once under "Menu".
const GROUPS = [
  {
    title: "Everyday",
    links: [
      ["/admin/import", "Add events and places"],
      ["/admin/data-health", "Listings"],
      ["/admin/submissions", "Submissions"],
      ["/admin/reports", "Reports"],
      ["/admin/beta", "Tester feedback"],
      ["/admin/newsletter/studio", "Newsletter studio"]
    ]
  },
  {
    title: "Other tools",
    links: [
      ["/admin/quick-repair", "Quick repair"],
      ["/admin/newsletter", "Subscribers"],
      ["/admin/claims", "Business claims"],
      ["/admin/inventory-plan", "Inventory plan"],
      ["/admin/beta-readiness", "Beta readiness"],
      ["/admin/pwa-readiness", "App install readiness"],
      ["/admin/analytics", "Analytics"],
      ["/admin/users", "Profiles"],
      ["/admin/experiments", "Experiments"],
      ["/admin/recommendations", "Recommendations"],
      ["/admin/data-pipeline", "Data pipeline"],
      ["/", "View public site"]
    ]
  }
] as const;

const QUICK_LINKS = [
  ["/admin/import", "Add"],
  ["/admin/data-health", "Listings"],
  ["/admin/submissions", "Submissions"],
  ["/admin/reports", "Reports"],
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

  if (pathname.startsWith("/admin/analytics/")) {
    return "Analytics";
  }

  if (
    pathname.startsWith(
      "/admin/listings/"
    )
  ) {
    return "Listing editor";
  }

  return "Home";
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
            Menu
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
