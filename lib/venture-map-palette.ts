// Recolours the base map (OpenFreeMap or MapTiler, both use the
// OpenMapTiles layer names) in Venture's calm palette and hides shop /
// restaurant icons so Venture's own pins stand out. Works from each
// layer's "source-layer", so it doesn't depend on one provider's layer ids.

export const VENTURE_MAP_COLOURS = {
  land: "#f6f1ea",
  landuse: "#f1eae0",
  park: "#e1ead5",
  water: "#cddfe8",
  building: "#ebe3d8",
  road: "#ffffff",
  roadCasing: "#e3d9cc",
  label: "#6b6460",
  labelHalo: "#f6f1ea"
} as const;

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
  layers: MapLayerInfo[]
): MapStyleChange[] {
  const colours = VENTURE_MAP_COLOURS;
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
      }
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
export function applyVentureMapPalette(map: StylableMap): void {
  const layers = map.getStyle()?.layers ?? [];

  for (const change of getVentureMapStyleChanges(layers)) {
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
