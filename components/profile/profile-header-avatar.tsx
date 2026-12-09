"use client";

import Link from "next/link";
import {
  useEffect,
  useState
} from "react";

import {
  PROFILE_SYSTEM_EVENT,
  profileInitials,
  type VentureProfilePayload
} from "@/lib/profile-system";

export function ProfileHeaderAvatar() {
  const [initials, setInitials] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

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

  return (
    <Link
      className="avatar profile-header-avatar"
      href="/profile"
      aria-label="Open profile"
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
    </Link>
  );
}
