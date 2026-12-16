"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent
} from "react";

import Link, { useLinkStatus } from "next/link";

import {
  usePathname,
  useRouter
} from "next/navigation";

import {
  useProfileAvatar
} from "@/components/profile/use-profile-avatar";
import {
  trackBetaEvent
} from "@/lib/beta/client";
import {
  NAV_DRAG_START,
  navIndexAt
} from "@/lib/nav-bubble";

import {
  getSavedListingReferences,
  SAVED_LISTINGS_EVENT
} from "@/lib/saved-listings";

import {
  getSavedOutings,
  SAVED_OUTINGS_EVENT
} from "@/lib/saved-outings";

type NavIconName =
  | "home"
  | "explore"
  | "build"
  | "saved"
  | "profile";

type NavItem = {
  href: string;
  label: string;
  icon: NavIconName;
  special?: boolean;
  activePaths?: string[];
};

const items: NavItem[] = [
  {
    href: "/",
    label: "Today",
    icon: "home"
  },
  {
    href: "/explore",
    label: "Explore",
    icon: "explore"
  },
  {
    href: "/build-outing",
    label: "Build",
    icon: "build",
    special: true,
    activePaths: ["/build-outing", "/outings"]
  },
  {
    href: "/saved",
    label: "Saved",
    icon: "saved"
  },
  {
    href: "/profile",
    label: "Profile",
    icon: "profile"
  }
];

function NavigationIcon({
  name
}: {
  name: NavIconName;
}) {
  if (name === "home") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          d="M3.5 10.5 12 3l8.5 7.5v9a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-9Z"
        />
        <path d="M9 21v-7h6v7" />
      </svg>
    );
  }

  if (name === "explore") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        {/* Telescope */}
        <rect x="3.6" y="7.6" width="13" height="5.6" rx="1.3" transform="rotate(-26 10.1 10.4)" />
        <rect x="16.2" y="3.7" width="4.2" height="8.2" rx="1.2" transform="rotate(-26 18.3 7.8)" />
        <path d="M1.8 15.6l2-1" />
        <path d="M10.4 13.8 6.4 22" />
        <path d="M10.4 13.8 14.4 22" />
      </svg>
    );
  }

  if (name === "build") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 4v16" />
        <path d="M4 12h16" />
      </svg>
    );
  }

  if (name === "saved") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M20.8 8.7c0 5.5-8.8 11-8.8 11s-8.8-5.5-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c.5-5 3-7.5 7.5-7.5s7 2.5 7.5 7.5" />
    </svg>
  );
}

function isItemActive(
  pathname: string,
  item: NavItem
) {
  if (item.href === "/") {
    return pathname === "/";
  }

  if (item.activePaths?.length) {
    return item.activePaths.some(
      (path) =>
        pathname === path ||
        pathname.startsWith(`${path}/`)
    );
  }

  return (
    pathname === item.href ||
    pathname.startsWith(`${item.href}/`)
  );
}

function NavigationFeedback({ label }: { label: string }) {
  const { pending } = useLinkStatus();

  return pending ? (
    <span
      className="nav-pending"
      role="status"
      aria-label={`Opening ${label}`}
    />
  ) : null;
}

function trackNavigation(item: NavItem, source: string) {
  trackBetaEvent({
    eventName: "navigation_selected",
    pagePath: window.location.pathname,
    properties: {
      destination: item.href,
      label: item.label,
      source
    }
  });
}

type BubbleBox = { x: number; y: number; width: number; height: number };

// The bubble: a pill behind the current tab. Press and slide along the bar
// and it grows into a lens that follows your finger; let go on a tab to open
// it (Prince, Dec 2026, after the Tims app).
function useNavBubble(activeIndex: number) {
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const [pressed, setPressed] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(-1);
  const [pendingIndex, setPendingIndex] = useState(-1);
  const [box, setBox] = useState<BubbleBox | null>(null);
  const suppressClickRef = useRef(false);

  // A new page has opened: the bubble follows the real current tab again.
  const pathname = usePathname();
  const [bubblePath, setBubblePath] = useState(pathname);
  if (bubblePath !== pathname) {
    setBubblePath(pathname);
    setPendingIndex(-1);
  }

  const shownIndex = pressed && hoverIndex >= 0
    ? hoverIndex
    : pendingIndex >= 0
      ? pendingIndex
      : activeIndex;

  const measure = useCallback(() => {
    const nav = navRef.current;
    const link = nav?.querySelectorAll<HTMLElement>(".nav-link")[shownIndex];
    if (!nav || !link) {
      setBox(null);
      return;
    }
    setBox({
      x: link.offsetLeft,
      y: link.offsetTop,
      width: link.offsetWidth,
      height: link.offsetHeight
    });
  }, [shownIndex]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  function tabEdges() {
    const links = navRef.current?.querySelectorAll<HTMLElement>(".nav-link");
    return Array.from(links ?? [], (link) => {
      const rect = link.getBoundingClientRect();
      return [rect.left, rect.right] as const;
    });
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    const edges = tabEdges();
    const startX = event.clientX;
    const startIndex = navIndexAt(startX, edges);
    let current = startIndex;
    let dragging = false;

    suppressClickRef.current = false;
    setPressed(true);
    setHoverIndex(startIndex);

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      if (!dragging && Math.abs(move.clientX - startX) < NAV_DRAG_START) return;
      dragging = true;
      const next = navIndexAt(move.clientX, edges);
      if (next !== current) {
        current = next;
        setHoverIndex(next);
        // A tiny tick on phones that support it (Android); iOS ignores it.
        navigator.vibrate?.(6);
      }
    };

    const finish = (up: PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      setPressed(false);
      setHoverIndex(-1);
      if (up.type === "pointercancel") return;

      if (dragging) {
        // A slide opens the tab it ends on; the browser's own click (if any)
        // is swallowed so it can't open a second one.
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 400);
        const item = items[current];
        if (item && current !== activeIndex) {
          setPendingIndex(current);
          trackNavigation(item, "bottom-navigation-drag");
          router.push(item.href);
        }
      } else if (startIndex !== activeIndex) {
        // Plain tap: the Link opens it; move the bubble there right away.
        setPendingIndex(startIndex);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  function onClickCapture(event: ReactMouseEvent<HTMLElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return {
    navRef,
    pressed,
    hoverIndex,
    box,
    onPointerDown,
    onClickCapture
  };
}

export function BottomNav() {
  const pathname = usePathname();
  const profileAvatar = useProfileAvatar();
  const activeIndex = items.findIndex((item) =>
    isItemActive(pathname, item)
  );
  const {
    navRef,
    pressed,
    hoverIndex,
    box: bubbleBox,
    onPointerDown,
    onClickCapture
  } = useNavBubble(activeIndex);

  const [savedCount, setSavedCount] =
    useState(0);

  useEffect(() => {
    function refreshSavedCount() {
      const savedListings =
        getSavedListingReferences().length;
      const savedOutings =
        getSavedOutings().length;

      setSavedCount(
        savedListings + savedOutings
      );
    }

    refreshSavedCount();

    window.addEventListener(
      SAVED_LISTINGS_EVENT,
      refreshSavedCount
    );
    window.addEventListener(
      SAVED_OUTINGS_EVENT,
      refreshSavedCount
    );
    window.addEventListener(
      "storage",
      refreshSavedCount
    );

    return () => {
      window.removeEventListener(
        SAVED_LISTINGS_EVENT,
        refreshSavedCount
      );
      window.removeEventListener(
        SAVED_OUTINGS_EVENT,
        refreshSavedCount
      );
      window.removeEventListener(
        "storage",
        refreshSavedCount
      );
    };
  }, []);

  return (
    <>
      {/* Solid band under the floating dock so scrolling content never shows
          through the gap between the dock and the screen edge. */}
      <div className="bottom-nav-skirt" aria-hidden="true" />
      <nav
        className="bottom-nav"
        aria-label="Primary navigation"
        ref={navRef}
        data-pressed={pressed ? "true" : undefined}
        onPointerDown={onPointerDown}
        onClickCapture={onClickCapture}
      >
        <span
          className="nav-bubble"
          aria-hidden="true"
          data-visible={bubbleBox ? "true" : undefined}
          style={
            bubbleBox
              ? {
                  width: bubbleBox.width,
                  height: bubbleBox.height,
                  transform: `translate(${bubbleBox.x}px, ${bubbleBox.y}px)`
                }
              : undefined
          }
        />
        {items.map((item, index) => {
          const active =
            isItemActive(pathname, item);
          const isSavedLink =
            item.href === "/saved";

          return (
            <Link
              className={`nav-link ${item.special ? "special" : ""} ${active ? "active" : ""}`}
              data-hover={
                pressed && hoverIndex === index
                  ? "true"
                  : undefined
              }
              draggable={false}
              href={item.href}
              key={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={
                isSavedLink && savedCount > 0
                  ? `${item.label}, ${savedCount} saved ${savedCount === 1 ? "item" : "items"}`
                  : item.special
                    ? "Build an outing"
                    : item.label
              }
              onClick={() => {
                trackNavigation(item, "bottom-navigation");
              }}
            >
              <span className="nav-icon">
                {/* Signed in: your photo (or initials) instead of the
                    person icon, like Instagram. */}
                {item.icon === "profile" &&
                (profileAvatar.avatarUrl ||
                  profileAvatar.initials) ? (
                  <span className="nav-avatar">
                    {profileAvatar.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profileAvatar.avatarUrl}
                        alt=""
                      />
                    ) : (
                      profileAvatar.initials
                    )}
                  </span>
                ) : (
                  <NavigationIcon name={item.icon} />
                )}

                {isSavedLink && savedCount > 0 ? (
                  <b
                    className="saved-count-badge"
                    aria-hidden="true"
                  >
                    {savedCount > 99 ? "99+" : savedCount}
                  </b>
                ) : null}
              </span>

              <small>{item.label}</small>
              <NavigationFeedback label={item.label} />
            </Link>
          );
        })}
      </nav>
    </>
  );
}
