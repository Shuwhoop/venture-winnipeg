"use client";

import { useEffect } from "react";

import {
  VentureErrorState
} from "@/components/reliability/venture-state";
import { reportClientError } from "@/lib/report-client-error";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & {
    digest?: string;
  };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Venture route error", error);
    reportClientError(error, "page");
  }, [error]);

  return (
    <VentureErrorState
      onRetry={reset}
    />
  );
}
