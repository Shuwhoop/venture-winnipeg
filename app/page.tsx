import {
  TodayDiscovery
} from "@/components/today-discovery";

import {
  getPublishedEventListings
} from "@/lib/data/events";

import {
  getPublishedPlaceListings
} from "@/lib/data/places";

import { getLiveFeaturedOuting } from "@/lib/data/featured-outing";
import { getWinnipegWeather } from "@/lib/data/weather";

export const dynamic =
  "force-dynamic";

export default async function HomePage() {
  const [events, places, weather, featuredOuting] =
    await Promise.all([
      getPublishedEventListings(40),
      getPublishedPlaceListings(40),
      getWinnipegWeather(),
      getLiveFeaturedOuting().catch(() => null)
    ]);

  return (
    <TodayDiscovery
      events={events}
      places={places}
      weather={weather}
      featuredOuting={featuredOuting}
    />
  );
}
