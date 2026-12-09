/* Current Winnipeg weather from Environment Canada's city page feed
   (api.weather.gc.ca, Open Government Licence). Pure parsing helpers only:
   the fetch lives in lib/data/weather.ts. */

export const WINNIPEG_WEATHER_URL =
  "https://api.weather.gc.ca/collections/citypageweather-realtime/items/mb-38?f=json&lang=en";

export type HomeWeather = {
  /** Whole degrees Celsius. */
  temperature: number;
  /** Wind chill or humidex, when Environment Canada reports one. */
  feelsLike: number | null;
  condition: string | null;
};

/** Older readings are hidden rather than shown as "now". */
const MAX_AGE_MS = 3 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readEnglish(value: unknown): unknown {
  return isRecord(value) ? value.en : undefined;
}

/** `{ value: { en: -18.2 } }` → -18 */
function readDegrees(field: unknown): number | null {
  const raw = isRecord(field) ? readEnglish(field.value) : undefined;
  const number = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;

  return typeof number === "number" && Number.isFinite(number) && number > -70 && number < 60
    ? Math.round(number) + 0
    : null;
}

export function parseCityPageWeather(json: unknown, now = Date.now()): HomeWeather | null {
  const properties = isRecord(json) && isRecord(json.properties) ? json.properties : null;
  const current = properties && isRecord(properties.currentConditions)
    ? properties.currentConditions
    : null;

  if (!current) {
    return null;
  }

  const temperature = readDegrees(current.temperature);

  if (temperature === null) {
    return null;
  }

  const stamp = readEnglish(current.timestamp);
  const time = typeof stamp === "string" ? Date.parse(stamp) : Number.NaN;

  if (!Number.isFinite(time) || now - time > MAX_AGE_MS) {
    return null;
  }

  const feelsLike = readDegrees(current.windChill) ?? readDegrees(current.humidex);
  const condition = readEnglish(current.condition);

  return {
    temperature,
    feelsLike: feelsLike !== null && feelsLike !== temperature ? feelsLike : null,
    condition: typeof condition === "string" && condition.trim() ? condition.trim().slice(0, 60) : null
  };
}

/** "−18°", with a real minus sign. */
export function formatDegrees(value: number): string {
  return `${value < 0 ? "−" : ""}${Math.abs(value)}°`;
}
