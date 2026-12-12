"use client";

import { useEffect } from "react";

import {
  VentureErrorState
} from "@/components/reliability/venture-state";
import { reportClientError } from "@/lib/report-client-error";

export default function ProfileError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, "page");
  }, [error]);

  return (
    <VentureErrorState
      eyebrow="PROFILE DETOUR"
      title="Your profile did not open cleanly."
      body="Your account data is still safe. Try loading the profile again."
      onRetry={reset}
      secondaryLabel="Open Saved"
      secondaryHref="/saved"
    />
  );
}
