"use client";

import { fetchWithTimeout } from "@/lib/request-timeout";

import {
  useEffect,
  useState
} from "react";

import {
  PROFILE_SYSTEM_EVENT,
  profileInitials,
  type VentureProfilePayload
} from "@/lib/profile-system";

export type ProfileAvatar = {
  initials: string | null;
  avatarUrl: string | null;
};

const SIGNED_OUT: ProfileAvatar = {
  initials: null,
  avatarUrl: null
};

// The signed-in person's photo (or initials), for the Profile tab.
// Signed out: both null. Refreshes when the profile is edited.
export function useProfileAvatar(): ProfileAvatar {
  const [avatar, setAvatar] =
    useState<ProfileAvatar>(SIGNED_OUT);

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const response = await fetchWithTimeout("/api/profile", {
          cache: "no-store"
        });

        if (!response.ok) {
          if (!cancelled) setAvatar(SIGNED_OUT);
          return;
        }

        const payload = await response.json() as VentureProfilePayload;

        if (cancelled) return;

        setAvatar(
          payload.user
            ? {
                initials: profileInitials(
                  payload.profile.displayName,
                  payload.user.email
                ),
                avatarUrl: payload.profile.avatarUrl
              }
            : SIGNED_OUT
        );
      } catch {
        if (!cancelled) setAvatar(SIGNED_OUT);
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

  return avatar;
}
