import type { Instrumentation } from "next";

// Next calls this for any server error it did not handle: a page that
// crashed while rendering, an API route that threw, or a server action.
// It emails Prince (live site only, rate limited); see lib/notifications/error-alert.ts.
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { sendErrorAlert } = await import("@/lib/notifications/error-alert");
  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : null;

  await sendErrorAlert({
    source: `${context.routeType} (${context.routePath})`,
    path: request.path,
    error,
    reference: digest
  });
};
