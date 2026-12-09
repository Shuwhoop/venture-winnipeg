"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState
} from "react";

import { AppearanceChoice } from "@/components/theme-toggle";
import {
  PROFILE_SYSTEM_EVENT,
  profileInitials,
  type VentureProfilePayload
} from "@/lib/profile-system";

// Profile picture in the header. Tapping it opens a small menu with the
// profile link and the Light / Dark / Match my device choice.
export function ProfileHeaderAvatar() {
  const [initials, setInitials] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const response = await fetch("/api/profile", {
          cache: "no-store"
        });

        if (!response.ok) {
          if (!cancelled) {
            setInitials(null);
            setAvatarUrl(null);
          }
          return;
        }

        const payload = await response.json() as VentureProfilePayload;

        if (!cancelled && payload.user) {
          setInitials(
            profileInitials(
              payload.profile.displayName,
              payload.user.email
            )
          );
          setAvatarUrl(payload.profile.avatarUrl);
        }
      } catch {
        if (!cancelled) {
          setInitials(null);
          setAvatarUrl(null);
        }
      }
    }

    void refresh();

    const onProfileChanged = () => {
      void refresh();
    };

    window.addEventListener(
      PROFILE_SYSTEM_EVENT,
      onProfileChanged
    );

    return () => {
      cancelled = true;
      window.removeEventListener(
        PROFILE_SYSTEM_EVENT,
        onProfileChanged
      );
    };
  }, []);

  // Close on a tap outside or the Escape key.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const signedIn = Boolean(initials || avatarUrl);

  return (
    <div className="profile-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="avatar profile-header-avatar"
        aria-label="Profile and settings"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" />
        ) : initials ? (
          initials
        ) : (
          // Signed out: a person icon, not a "V" that looks like the logo.
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8.5" r="3.5" />
            <path d="M5 19.5c1.4-3.4 4-5 7-5s5.6 1.6 7 5" />
          </svg>
        )}
      </button>

      <div
        id={menuId}
        className="profile-menu-panel"
        hidden={!open}
      >
        <Link
          className="profile-menu-link"
          href={signedIn ? "/profile" : "/sign-in"}
          onClick={() => setOpen(false)}
        >
          {signedIn ? "Your profile" : "Sign in"}
        </Link>
        <AppearanceChoice />
      </div>
    </div>
  );
}
