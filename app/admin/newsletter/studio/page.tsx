import Link from "next/link";

import { requireVentureAdmin } from "@/lib/auth/admin";
import { getNewsletterProductionOverview } from "@/lib/newsletter/production";
import {
  isNewsletterDeliveryConfigured,
  isNewsletterPostalAddressConfigured,
  isNewsletterWebhookConfigured
} from "@/lib/newsletter/resend";

import { NewsletterEditorialBuilder } from "./editorial-builder";
import { NewsletterProductionPanel } from "./production-panel";
import { NewsletterVoiceGuide } from "./voice-guide";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function NewsletterStudioPage() {
  await requireVentureAdmin();
  const overview = await getNewsletterProductionOverview();

  const setupReady =
    isNewsletterDeliveryConfigured() &&
    isNewsletterWebhookConfigured() &&
    isNewsletterPostalAddressConfigured() &&
    Boolean(overview.resources.segment && overview.resources.topic) &&
    !overview.resources.error &&
    !overview.subscriberError;

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span>Newsletter studio · Winnipeg, MB</span>
          <h1>The Thursday <em>Venture.</em></h1>
          <p>
            Cut, paste and write it like a zine. Pull real events from Venture
            so the dates are right, then spend your words on why each one is
            worth putting your boots on for.
          </p>
        </div>

        <nav aria-label="Newsletter admin navigation">
          <Link href="/admin/newsletter">Subscribers ({overview.activeSubscribers})</Link>
          <Link href="/newsletter">Public page</Link>
        </nav>
      </header>

      <NewsletterVoiceGuide />

      <NewsletterEditorialBuilder />

      <details className={styles.setup} open={!setupReady}>
        <summary>
          Sending setup · {setupReady ? "all ready" : "needs attention"}
        </summary>
        <NewsletterProductionPanel
          initialOverview={{
            activeSubscribers: overview.activeSubscribers,
            subscriberError: overview.subscriberError,
            resources: {
              segment: overview.resources.segment,
              topic: overview.resources.topic,
              error: overview.resources.error
            },
            deliveryConfigured: isNewsletterDeliveryConfigured(),
            webhookConfigured: isNewsletterWebhookConfigured(),
            postalAddressConfigured: isNewsletterPostalAddressConfigured()
          }}
        />
      </details>
    </main>
  );
}
