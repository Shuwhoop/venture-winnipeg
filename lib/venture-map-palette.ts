// Recolours the base map (OpenFreeMap or MapTiler, both use the
// OpenMapTiles layer names) in Venture's calm palette and hides shop /
// restaurant icons so Venture's own pins stand out. Works from each
// layer's "source-layer", so it doesn't depend on one provider's layer ids.
// Dark mode uses a night palette matching the app's Night Out theme.

export type MapTheme = "light" | "dark";

type MapColours = {
  land: string;
  landuse: string;
  park: string;
  water: string;
  building: string;
  road: string;
  roadCasing: string;
  label: string;
  labelHalo: string;
  // Rail, boundaries and other lines/areas not listed above. Light mode
  // keeps the provider's own (already light) colours; dark mode needs them
  // dimmed so nothing bright is left on the night map.
  otherLine?: string;
  otherFill?: string;
};

export const VENTURE_MAP_COLOURS: MapColours = {
  land: "#f6f1ea",
  landuse: "#f1eae0",
  park: "#e1ead5",
  water: "#cddfe8",
  building: "#ebe3d8",
  road: "#ffffff",
  roadCasing: "#e3d9cc",
  label: "#6b6460",
  labelHalo: "#f6f1ea"
};

export const VENTURE_MAP_COLOURS_DARK: MapColours = {
  land: "#181818",
  landuse: "#1c1c1c",
  park: "#1d261d",
  water: "#14212a",
  building: "#232323",
  road: "#2f2f2f",
  roadCasing: "#1c1c1c",
  label: "#a8a29e",
  labelHalo: "#121212",
  otherLine: "#333333",
  otherFill: "#1c1c1c"
};

export function getVentureMapColours(theme: MapTheme): MapColours {
  return theme === "dark" ? VENTURE_MAP_COLOURS_DARK : VENTURE_MAP_COLOURS;
}

export type MapLayerInfo = {
  id: string;
  type: string;
  "source-layer"?: string;
};

export type MapStyleChange =
  | { kind: "hide"; layerId: string }
  | {
      kind: "paint";
      layerId: string;
      property: string;
      value: string | number;
    };

// Layers that are noise on a discovery map: other businesses, house
// numbers, airports, peaks.
const HIDDEN_SOURCE_LAYERS = new Set([
  "poi",
  "housenumber",
  "aerodrome_label",
  "mountain_peak"
]);

const PARK_SOURCE_LAYERS = new Set(["park", "landcover"]);

export function getVentureMapStyleChanges(
  layers: MapLayerInfo[],
  theme: MapTheme = "light"
): MapStyleChange[] {
  const colours = getVentureMapColours(theme);
  const changes: MapStyleChange[] = [];

  const paint = (
    layerId: string,
    property: string,
    value: string | number
  ) => changes.push({ kind: "paint", layerId, property, value });

  for (const layer of layers) {
    const source = layer["source-layer"] ?? "";
    const id = layer.id.toLowerCase();

    if (layer.type === "background") {
      paint(layer.id, "background-color", colours.land);
      continue;
    }

    if (HIDDEN_SOURCE_LAYERS.has(source)) {
      changes.push({ kind: "hide", layerId: layer.id });
      continue;
    }

    if (layer.type === "fill") {
      if (source === "water") {
        paint(layer.id, "fill-color", colours.water);
      } else if (PARK_SOURCE_LAYERS.has(source)) {
        paint(layer.id, "fill-color", colours.park);
      } else if (source === "building") {
        paint(layer.id, "fill-color", colours.building);
        paint(layer.id, "fill-outline-color", colours.building);
      } else if (source === "landuse") {
        paint(layer.id, "fill-color", colours.landuse);
      } else if (colours.otherFill) {
        paint(layer.id, "fill-color", colours.otherFill);
      }
      continue;
    }

    if (layer.type === "fill-extrusion" && source === "building") {
      paint(layer.id, "fill-extrusion-color", colours.building);
      continue;
    }

    if (layer.type === "line") {
      if (source === "waterway") {
        paint(layer.id, "line-color", colours.water);
      } else if (
        source === "transportation" &&
        !id.includes("rail") &&
        !id.includes("ferry")
      ) {
        paint(
          layer.id,
          "line-color",
          id.includes("casing") ? colours.roadCasing : colours.road
        );
      } else if (colours.otherLine) {
        paint(layer.id, "line-color", colours.otherLine);
      }
      continue;
    }

    if (
      layer.type === "symbol" &&
      (source === "place" ||
        source === "transportation_name" ||
        source === "water_name")
    ) {
      paint(layer.id, "text-color", colours.label);
      paint(layer.id, "text-halo-color", colours.labelHalo);
    }
  }

  return changes;
}

type StylableMap = {
  getStyle: () => { layers?: MapLayerInfo[] } | undefined;
  setLayoutProperty: (
    layerId: string,
    property: string,
    value: unknown
  ) => unknown;
  setPaintProperty: (
    layerId: string,
    property: string,
    value: unknown
  ) => unknown;
};

// Applies the changes; a layer that rejects one is left as it was.
export function applyVentureMapPalette(
  map: StylableMap,
  theme: MapTheme = "light"
): void {
  const layers = map.getStyle()?.layers ?? [];

  for (const change of getVentureMapStyleChanges(layers, theme)) {
    try {
      if (change.kind === "hide") {
        map.setLayoutProperty(change.layerId, "visibility", "none");
      } else {
        map.setPaintProperty(change.layerId, change.property, change.value);
      }
    } catch {
      // Keep the provider's own look for that layer.
    }
  }
}

// The theme set on <html data-theme> by the header toggle.
export function readPageMapTheme(): MapTheme {
  return typeof document !== "undefined" &&
    document.documentElement.dataset.theme === "dark"
    ? "dark"
    : "light";
}

type ThemedMap = StylableMap & {
  on: (event: "style.load", listener: () => void) => unknown;
  off: (event: "style.load", listener: () => void) => unknown;
  isStyleLoaded: () => boolean | void;
};

// Colours the map when its style loads and again whenever the page theme
// changes. Returns a function that stops following the theme.
export function followVentureMapTheme(map: ThemedMap): () => void {
  const apply = () => applyVentureMapPalette(map, readPageMapTheme());

  map.on("style.load", apply);

  const observer = new MutationObserver(() => {
    if (map.isStyleLoaded()) apply();
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  return () => {
    observer.disconnect();
    map.off("style.load", apply);
  };
}
