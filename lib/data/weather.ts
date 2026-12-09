import "server-only";

import { parseCityPageWeather, WINNIPEG_WEATHER_URL, type HomeWeather } from "@/lib/weather";

/** Winnipeg's current weather, cached for 10 minutes. Null when unavailable: the page hides it. */
export async function getWinnipegWeather(): Promise<HomeWeather | null> {
  try {
    const response = await fetch(WINNIPEG_WEATHER_URL, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(3000)
    });

    if (!response.ok) {
      return null;
    }

    return parseCityPageWeather(await response.json());
  } catch {
    return null;
  }
}
