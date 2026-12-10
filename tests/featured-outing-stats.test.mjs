import test from "node:test";
import assert from "node:assert/strict";

const stats = await import(
  new URL("../lib/admin/featured-outing-stats.ts", import.meta.url).href
);

const OUTING = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-2222-4333-8444-555555555555";

function row(event_name, properties, visitor_id = "v1") {
  return {
    session_id: `s-${visitor_id}`,
    visitor_id,
    event_name,
    properties: { environment: "production", ...properties }
  };
}

const featured = (props) => ({ source: "featured-outing", featuredOutingId: OUTING, ...props });

test("reads the outing id from a featured plan id", () => {
  assert.equal(stats.getOutingIdFromPlanId(`featured-${OUTING}-2026-12-11`), OUTING);
  assert.equal(stats.getOutingIdFromPlanId("plan-123"), null);
  assert.equal(stats.getOutingIdFromPlanId(`featured-${OUTING}`), null);
  assert.equal(stats.getOutingIdFromPlanId(undefined), null);
});

test("counts views, people, stop taps, starts and saves per outing", () => {
  const result = stats.summarizeFeaturedOutingEvents([
    row("featured_outing_viewed", featured(), "v1"),
    row("featured_outing_viewed", featured(), "v1"),
    row("featured_outing_viewed", featured(), "v2"),
    row("listing_card_selected", featured({ listingId: "place-a" })),
    row("listing_card_selected", featured({ listingId: "place-a" })),
    row("listing_card_selected", featured({ listingId: "event-b" })),
    row("outing_builder_opened", featured()),
    row("outing_saved", { planId: `featured-${OUTING}-2026-12-11` }),
    row("outing_saved", { planId: `featured-${OTHER}-2026-12-11` }),
    row("outing_shared", { planId: `featured-${OUTING}-2026-12-11`, shareCode: "abc" }),
    row("outing_shared", { planId: "plan-123", shareCode: "def" })
  ]);

  assert.deepEqual(result.get(OUTING), {
    views: 3,
    viewers: 2,
    stopTaps: 3,
    stopTapsByListing: { "place-a": 2, "event-b": 1 },
    starts: 1,
    saves: 1,
    shares: 1
  });
  assert.equal(result.get(OTHER).saves, 1);
});

test("ignores test environments and taps from other sources", () => {
  const result = stats.summarizeFeaturedOutingEvents([
    row("featured_outing_viewed", featured({ environment: "development" })),
    row("featured_outing_viewed", featured({ environment: "vercel" })),
    row("listing_card_selected", { source: "explore", listingId: "place-a" }),
    row("outing_saved", { planId: "plan-123" })
  ]);

  assert.equal(result.size, 0);
});
