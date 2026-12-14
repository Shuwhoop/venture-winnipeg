"use client";

import {
  useCallback,
  useEffect,
  useRef
} from "react";

import {
  ACCOUNT_SYNC_REQUEST_EVENT
} from "@/lib/account-sync-storage";

import {
  dispatchAuthChanged,
  runAccountSync
} from "@/lib/account-sync";

import {
  PROFILE_PREFERENCES_EVENT
} from "@/lib/profile-preferences";

import {
  SAVED_LISTINGS_EVENT
} from "@/lib/saved-listings";

import {
  SAVED_OUTINGS_EVENT
} from "@/lib/saved-outings";

import {
  VISIT_HISTORY_EVENT
} from "@/lib/visit-history";

import {
  getSupabaseBrowserClient
} from "@/lib/supabase/client";

export function AccountSyncRuntime() {
  const timer = useRef<number | null>(null);

  const scheduleSync = useCallback(
    (delay = 350) => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }

      timer.current = window.setTimeout(
        () => {
          timer.current = null;
          void runAccountSync();
        },
        delay
      );
    },
    []
  );

  useEffect(() => {
    let supabase: ReturnType<
      typeof getSupabaseBrowserClient
    >;

    try {
      supabase =
        getSupabaseBrowserClient();
    } catch {
      return;
    }

    const onSyncRequest = () => {
      scheduleSync();
    };

    const onOnline = () => {
      scheduleSync(100);
    };

    window.addEventListener(
      ACCOUNT_SYNC_REQUEST_EVENT,
      onSyncRequest
    );
    window.addEventListener(
      SAVED_LISTINGS_EVENT,
      onSyncRequest
    );
    window.addEventListener(
      SAVED_OUTINGS_EVENT,
      onSyncRequest
    );
    window.addEventListener(
      VISIT_HISTORY_EVENT,
      onSyncRequest
    );
    window.addEventListener(
      PROFILE_PREFERENCES_EVENT,
      onSyncRequest
    );
    window.addEventListener(
      "online",
      onOnline
    );

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(
      (event, session) => {
        dispatchAuthChanged();

        if (
          session?.user &&
          event !== "SIGNED_OUT"
        ) {
          scheduleSync(100);
        }
      }
    );

    scheduleSync(150);

    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }

      subscription.unsubscribe();
      window.removeEventListener(
        ACCOUNT_SYNC_REQUEST_EVENT,
        onSyncRequest
      );
      window.removeEventListener(
        SAVED_LISTINGS_EVENT,
        onSyncRequest
      );
      window.removeEventListener(
        SAVED_OUTINGS_EVENT,
        onSyncRequest
      );
      window.removeEventListener(
        VISIT_HISTORY_EVENT,
        onSyncRequest
      );
      window.removeEventListener(
        PROFILE_PREFERENCES_EVENT,
        onSyncRequest
      );
      window.removeEventListener(
        "online",
        onOnline
      );
    };
  }, [scheduleSync]);

  return null;
}
