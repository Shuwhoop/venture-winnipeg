"use client";

import { useEffect } from "react";

import {
  VentureErrorState
} from "@/components/reliability/venture-state";
import { reportClientError } from "@/lib/report-client-error";

export default function SavedError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Venture Saved error", error);
    reportClientError(error, "page");
  }, [error]);

  return (
    <VentureErrorState
      eyebrow="COLLECTION TEMPORARILY CLOSED"
      title="Saved could not open properly."
      body="Your saved items have not been erased. Retry the page, or continue discovering while Venture reconnects."
      onRetry={reset}
      secondaryLabel="Explore instead"
      secondaryHref="/explore"
    />
  );
}
