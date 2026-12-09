"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { dispatchProfileChanged } from "@/lib/profile-system";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

// Signs out on this device only, then goes Home. "Sign out on every
// device" stays under Account for when a phone is lost.
export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setWorking(true);
    setFailed(false);

    try {
      const result = await getSupabaseBrowserClient().auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
      dispatchProfileChanged();
      router.push("/");
      router.refresh();
    } catch {
      setFailed(true);
      setWorking(false);
    }
  }

  return (
    <button type="button" className={className} disabled={working} onClick={signOut}>
      {working ? "Signing out…" : failed ? "Couldn't sign out. Try again" : "Sign out"}
    </button>
  );
}
