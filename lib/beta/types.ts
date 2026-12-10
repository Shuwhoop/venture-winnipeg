export const BETA_EVENT_NAMES = [
  "session_started",
  "page_view",
  "discovery_viewed",
  "navigation_selected",
  "discovery_search_submitted",
  "discovery_filter_selected",
  "discovery_sort_changed",
  "discovery_view_changed",
  "discovery_results_viewed",
  "discovery_zero_results",
  "listing_card_selected",
  "listing_detail_opened",
  "listing_map_selected",
  "listing_saved",
  "listing_unsaved",
  "listing_shared",
  "listing_directions_opened",
  "saved_page_viewed",
  "outing_builder_opened",
  "featured_outing_viewed",
  "outing_result_viewed",
  "experiment_exposure",
  "outing_generated",
  "outing_saved",
  "outing_unsaved",
  "outing_stop_replaced",
  "outing_stop_added",
  "outing_stop_removed",
  "outing_shared",
  "outing_completed",
  "visit_logged",
  "visit_removed",
  "shared_outing_viewed",
  "newsletter_signup",
  "report_submitted",
  "listing_claim_requested",
  "feedback_opened",
  "feedback_submitted",
  "pipeline_test"
] as const;

export type BetaEventName =
  (typeof BETA_EVENT_NAMES)[number];

export const BETA_FEEDBACK_CATEGORIES = [
  "bug",
  "confusing",
  "idea",
  "listing",
  "outing",
  "other"
] as const;

export type BetaFeedbackCategory =
  (typeof BETA_FEEDBACK_CATEGORIES)[number];

export type BetaPrimitive =
  | string
  | number
  | boolean
  | null;

export type BetaEventPayload = {
  sessionId: string;
  visitorId?: string | null;
  eventName: BetaEventName;
  pagePath: string;
  clientCreatedAt?: string;
  eventVersion?: number;
  properties?: Record<string, BetaPrimitive>;
  website?: string;
};

export type BetaFeedbackPayload = {
  sessionId: string;
  pagePath: string;
  category: BetaFeedbackCategory;
  rating: number | null;
  message: string;
  contactEmail: string | null;
  permissionToContact: boolean;
  website?: string;
};
