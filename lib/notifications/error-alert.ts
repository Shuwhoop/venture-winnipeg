import "server-only";

import { consumeSharedRateLimit } from "@/lib/server-rate-limit";
import {
  buildErrorAlert,
  errorAlertsEnabled,
  type ErrorAlertInput
} from "@/lib/notifications/error-alert-format";

const HOUR = 60 * 60 * 1000;

function alertRecipient(): string | null {
  const firstAdminEmail = process.env.VENTURE_ADMIN_EMAILS?.split(",")[0]?.trim();
  return (
    process.env.VENTURE_ERROR_ALERT_EMAIL?.trim() ||
    process.env.VENTURE_NOTIFICATION_EMAIL?.trim() ||
    firstAdminEmail ||
    null
  );
}

// Emails Prince when the live site hits a server error. Never throws: an
// alert that fails must not turn into a second error for the visitor.
// Limits: one email per error per hour, 20 emails a day in total.
export async function sendErrorAlert(input: ErrorAlertInput): Promise<void> {
  try {
    if (!errorAlertsEnabled(process.env)) return;

    const apiKey = process.env.RESEND_API_KEY?.trim();
    const recipient = alertRecipient();
    if (!apiKey || !recipient) return;

    const environment = process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown";
    const alert = buildErrorAlert(input, environment, new Date());

    const perError = await consumeSharedRateLimit({
      key: `error-alert:${alert.fingerprint}`,
      limit: 1,
      windowMs: HOUR
    });
    if (!perError.allowed) return;

    const perDay = await consumeSharedRateLimit({
      key: "error-alert:all",
      limit: 20,
      windowMs: 24 * HOUR
    });
    if (!perDay.allowed) return;

    const from =
      process.env.VENTURE_EMAIL_FROM?.trim() ||
      "Venture by Boogie Bangers <onboarding@resend.dev>";

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "Venture-by-Boogie-Bangers/1.0"
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: alert.subject,
        text: alert.text
      }),
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      console.error("Error alert email failed:", response.status);
    }
  } catch (error) {
    console.error(
      "Error alert email failed:",
      error instanceof Error ? error.message : String(error)
    );
  }
}
