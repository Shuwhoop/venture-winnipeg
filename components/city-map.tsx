"use client";

import { forgetStoredLocation } from "@/lib/location-privacy";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState
} from "react";

import {
  getListingPoint,
  type GeoPoint,
  type MapBounds
} from "@/lib/explore-map-utils";

import {
  getVentureMapConfiguration
} from "@/lib/venture-map-style";

import {
  followVentureMapTheme
} from "@/lib/venture-map-palette";

import maplibregl from "maplibre-gl";

import "maplibre-gl/dist/maplibre-gl.css";

import type {
  Listing
} from "@/lib/types";

import { clusterScreenPoints } from "@/lib/map-clusters";

import styles from "@/app/explore/explore.module.css";

// Pins closer than this on screen are grouped into one numbered circle.
// Pins are small dots now, so they can sit closer before grouping.
const CLUSTER_RADIUS_PX = 24;
// From this zoom on, every pin shows on its own.
const CLUSTER_MAX_ZOOM = 16;

type CityMapProps = {
  listings?: Listing[];
  selectedListingKey?: string | null;
  selectionVersion?: number;
  fitVersion?: number;
  isVisible?: boolean;
  userLocation?: GeoPoint | null;
  onSelectListing?: (
    listing: Listing
  ) => void;
  onViewportChanged?: (
    bounds: MapBounds
  ) => void;
  onUserLocationChange?: (
    location: GeoPoint
  ) => void;
};

type MarkerRecord = {
  marker: maplibregl.Marker;
  popup: maplibregl.Popup;
  listing: Listing;
};

type MapStatus =
  | "loading"
  | "ready"
  | "error";

type LocationStatus =
  | "idle"
  | "locating"
  | "ready"
  | "error";

const WINNIPEG_CENTER: [
  number,
  number
] = [
  -97.1384,
  49.8951
];

function mapMotionDuration(
  duration: number
): number {
  if (typeof window === "undefined") {
    return duration;
  }

  return window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches
    ? 0
    : duration;
}

function getListingKey(
  listing: Listing
): string {
  return `${listing.type}-${listing.id}`;
}

// The selected pin's label: just the name. The card in the results
// sheet carries the details.
function createPopupContent(
  listing: Listing
): HTMLDivElement {
  const popupContent =
    document.createElement("div");

  popupContent.className =
    styles.mapPopup;

  const heading =
    document.createElement("strong");

  heading.textContent =
    listing.name;

  popupContent.append(heading);

  return popupContent;
}

function getCurrentBounds(
  map: maplibregl.Map
): MapBounds {
  const bounds = map.getBounds();

  return {
    north: bounds.getNorth(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    west: bounds.getWest()
  };
}

export function CityMap({
  listings = [],
  selectedListingKey = null,
  selectionVersion = 0,
  fitVersion = 0,
  isVisible = true,
  userLocation = null,
  onSelectListing,
  onViewportChanged,
  onUserLocationChange
}: CityMapProps) {
  const mapContainerRef =
    useRef<HTMLDivElement>(null);

  const mapRef =
    useRef<maplibregl.Map | null>(
      null
    );

  const markersRef =
    useRef<
      Map<string, MarkerRecord>
    >(new Map());

  const userMarkerRef =
    useRef<maplibregl.Marker | null>(
      null
    );

  const boundsRef =
    useRef<maplibregl.LngLatBounds | null>(
      null
    );

  const lastFitVersionRef =
    useRef(-1);

  const userMovedMapRef =
    useRef(false);

  const clusterMarkersRef =
    useRef<maplibregl.Marker[]>([]);

  const selectedKeyRef =
    useRef<string | null>(
      selectedListingKey ?? null
    );

  // Always call the parent's latest callbacks without listing them as
  // effect dependencies, so a parent passing a new function each render
  // can't tear down and rebuild the map or its pins.
  const notifyViewportChanged =
    useEffectEvent(
      (bounds: Parameters<NonNullable<CityMapProps["onViewportChanged"]>>[0]) => {
        onViewportChanged?.(bounds);
      }
    );

  const notifySelectListing =
    useEffectEvent(
      (listing: Parameters<NonNullable<CityMapProps["onSelectListing"]>>[0]) => {
        onSelectListing?.(listing);
      }
    );

  // Hide pins that overlap on screen and show one "N" circle for them.
  // Tapping a circle zooms in until the pins split apart.
  const refreshClusters =
    useCallback(() => {
      const map = mapRef.current;

      clusterMarkersRef.current.forEach(
        (marker) => marker.remove()
      );
      clusterMarkersRef.current = [];

      if (!map) {
        return;
      }

      const records = markersRef.current;
      const radius =
        map.getZoom() >= CLUSTER_MAX_ZOOM
          ? 0
          : CLUSTER_RADIUS_PX;

      const clusters = clusterScreenPoints(
        Array.from(records, ([key, record]) => {
          const point = map.project(
            record.marker.getLngLat()
          );
          return { key, x: point.x, y: point.y };
        }),
        radius,
        selectedKeyRef.current
      );

      clusters.forEach((cluster) => {
        const grouped = cluster.keys.length > 1;

        cluster.keys.forEach((key) => {
          const element = records
            .get(key)
            ?.marker.getElement();

          if (element) {
            element.style.display = grouped
              ? "none"
              : "";
          }
        });

        if (!grouped) {
          return;
        }

        const groupBounds =
          new maplibregl.LngLatBounds();

        cluster.keys.forEach((key) => {
          const record = records.get(key);
          if (record) {
            groupBounds.extend(
              record.marker.getLngLat()
            );
          }
        });

        const button =
          document.createElement("button");
        button.type = "button";
        button.className = styles.clusterMarker;
        button.textContent = String(
          cluster.keys.length
        );
        button.setAttribute(
          "aria-label",
          `${cluster.keys.length} places close together. Zoom in to see them.`
        );
        button.addEventListener(
          "click",
          (event) => {
            event.stopPropagation();
            map.fitBounds(groupBounds, {
              padding: 90,
              maxZoom: Math.min(
                map.getZoom() + 3,
                CLUSTER_MAX_ZOOM + 1
              ),
              duration:
                mapMotionDuration(450),
              essential: false
            });
          }
        );

        clusterMarkersRef.current.push(
          new maplibregl.Marker({
            element: button,
            anchor: "center"
          })
            .setLngLat(
              map.unproject([
                cluster.x,
                cluster.y
              ])
            )
            .addTo(map)
        );
      });
    }, []);

  const [mapStatus, setMapStatus] =
    useState<MapStatus>("loading");

  const [locationStatus, setLocationStatus] =
    useState<LocationStatus>("idle");

  const [locationMessage, setLocationMessage] =
    useState("");

  const [retryVersion, setRetryVersion] =
    useState(0);

  const fitAll =
    useCallback(() => {
      const map = mapRef.current;
      const bounds = boundsRef.current;

      if (!map) {
        return;
      }

      map.resize();

      if (!bounds || bounds.isEmpty()) {
        map.easeTo({
          center: WINNIPEG_CENTER,
          zoom: 10.5,
          duration:
            mapMotionDuration(450),
          essential: false
        });
        return;
      }

      // Phones: room for the floating search bar, the low results
      // sheet and the bottom nav.
      const isPhone =
        window.innerWidth < 700;

      map.fitBounds(bounds, {
        padding: isPhone
          ? {
              top: 90,
              right: 40,
              bottom: 300,
              left: 40
            }
          : {
              top: 78,
              right: 72,
              bottom: 210,
              left: 48
            },
        maxZoom: 13.5,
        duration:
          mapMotionDuration(550),
        essential: false
      });
    }, []);

  const locateUser =
    useCallback(() => {
      if (
        typeof navigator === "undefined" ||
        !navigator.geolocation
      ) {
        setLocationStatus("error");
        setLocationMessage(
          "Location is not available on this device."
        );
        return;
      }

      setLocationStatus("locating");
      setLocationMessage(
        "Finding your location..."
      );

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const nextLocation = {
            latitude:
              position.coords.latitude,
            longitude:
              position.coords.longitude
          };

          setLocationStatus("ready");
          setLocationMessage(
            "Showing distance from you."
          );

          onUserLocationChange?.(
            nextLocation
          );

          mapRef.current?.flyTo({
            center: [
              nextLocation.longitude,
              nextLocation.latitude
            ],
            zoom: Math.max(
              mapRef.current?.getZoom() ??
                12,
              13
            ),
            duration:
              mapMotionDuration(650),
            essential: false
          });
        },
        (error) => {
          setLocationStatus("error");

          if (
            error.code ===
            error.PERMISSION_DENIED
          ) {
            forgetStoredLocation();
            setLocationMessage(
              "Location permission was not granted."
            );
          } else {
            setLocationMessage(
              "Venture could not find your location."
            );
          }
        },
        {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 300000
        }
      );
    }, [onUserLocationChange]);

  useEffect(() => {
    const container =
      mapContainerRef.current;

    if (!container) {
      return;
    }

    setMapStatus("loading");

    const mapConfiguration =
      getVentureMapConfiguration();

    const map =
      new maplibregl.Map({
        container,
        style:
          mapConfiguration.style,
        center: WINNIPEG_CENTER,
        zoom: 10.5,
        // One finger moves the map, pinch or scroll zooms. The map fills
        // the screen on phones, so the page doesn't need that drag.
        scrollZoom: true,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: false,
        attributionControl: false
      });

    map.touchZoomRotate.disableRotation();

    // No + / - buttons: pinch and scroll zoom. Credits stay (required by
    // the map data licence), folded into a small "i" at the top left.
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true
      }),
      "top-left"
    );

    mapRef.current = map;

    // Venture's calm colours on the base map (night colours in dark
    // mode, switching live with the theme); no shop icons.
    const stopFollowingTheme =
      followVentureMapTheme(map);

    let mapReady = false;

    const loadTimeout =
      window.setTimeout(() => {
        if (!mapReady) {
          setMapStatus("error");
        }
      }, 12000);

    const handleLoad = () => {
      mapReady = true;
      window.clearTimeout(
        loadTimeout
      );
      map.resize();
      setMapStatus("ready");
    };

    const handleError = (
      event: maplibregl.ErrorEvent
    ) => {
      console.error(
        "Venture Explore map error",
        event.error
      );

      if (!mapReady) {
        setMapStatus("error");
      }
    };

    const handleMoveStart = (
      event: unknown
    ) => {
      const originalEvent =
        (
          event as {
            originalEvent?: Event;
          }
        ).originalEvent;

      if (originalEvent) {
        userMovedMapRef.current =
          true;
      }
    };

    const handleMoveEnd = () => {
      refreshClusters();

      if (
        !userMovedMapRef.current
      ) {
        return;
      }

      userMovedMapRef.current = false;
      notifyViewportChanged(
        getCurrentBounds(map)
      );
    };

    map.on("load", handleLoad);
    map.on("error", handleError);
    map.on("movestart", handleMoveStart);
    map.on("moveend", handleMoveEnd);

    const resizeObserver =
      new ResizeObserver(() => {
        map.resize();
      });

    resizeObserver.observe(container);

    const resizeFrame =
      window.requestAnimationFrame(
        () => map.resize()
      );

    return () => {
      window.clearTimeout(
        loadTimeout
      );
      window.cancelAnimationFrame(
        resizeFrame
      );
      resizeObserver.disconnect();

      markersRef.current.forEach(
        ({ marker, popup }) => {
          popup.remove();
          marker.remove();
        }
      );

      markersRef.current.clear();
      clusterMarkersRef.current.forEach(
        (marker) => marker.remove()
      );
      clusterMarkersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;

      map.off("load", handleLoad);
      map.off("error", handleError);
      map.off(
        "movestart",
        handleMoveStart
      );
      map.off("moveend", handleMoveEnd);
      stopFollowingTheme();
      map.remove();
      mapRef.current = null;
    };
  }, [
    refreshClusters,
    retryVersion
  ]);

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    const firstFrame =
      window.requestAnimationFrame(() => {
        mapRef.current?.resize();

        window.setTimeout(() => {
          mapRef.current?.resize();

          if (
            lastFitVersionRef.current < 0
          ) {
            fitAll();
          }
        }, 120);
      });

    return () => {
      window.cancelAnimationFrame(
        firstFrame
      );
    };
  }, [fitAll, isVisible]);

  useEffect(() => {
    const currentMap =
      mapRef.current;

    if (!currentMap) {
      return;
    }

    const activeMap:
      maplibregl.Map = currentMap;

    function displayMarkers() {
      markersRef.current.forEach(
        ({ marker, popup }) => {
          popup.remove();
          marker.remove();
        }
      );

      markersRef.current.clear();

      const bounds =
        new maplibregl.LngLatBounds();

      let markerCount = 0;

      listings.forEach(
        (listing, index) => {
          const point =
            getListingPoint(listing);

          if (!point) {
            return;
          }

          const coordinates: [
            number,
            number
          ] = [
            point.longitude,
            point.latitude
          ];

          const listingKey =
            getListingKey(listing);

          const markerButton =
            document.createElement(
              "button"
            );

          markerButton.type = "button";
          markerButton.draggable = false;
          markerButton.className =
            `${styles.mapMarker} ${
              listing.type === "event"
                ? styles.eventMarker
                : styles.placeMarker
            }`;

          // A small dot; the selected one grows into a pin (CSS).
          const markerDot =
            document.createElement(
              "span"
            );

          markerDot.setAttribute(
            "aria-hidden",
            "true"
          );

          markerButton.append(
            markerDot
          );

          markerButton.setAttribute(
            "aria-label",
            `${index + 1} of ${listings.length}. Show ${listing.name}`
          );

          markerButton.addEventListener(
            "click",
            (event) => {
              event.stopPropagation();
              notifySelectListing(
                listing
              );
            }
          );

          const popup =
            new maplibregl.Popup({
              offset: 50,
              closeButton: false,
              closeOnClick: false,
              className:
                styles.mapPopupShell
            })
              .setLngLat(coordinates)
              .setDOMContent(
                createPopupContent(
                  listing
                )
              );

          const marker =
            new maplibregl.Marker({
              element: markerButton,
              anchor: "bottom",
              draggable: false
            })
              .setLngLat(coordinates)
              .addTo(activeMap);

          markersRef.current.set(
            listingKey,
            {
              marker,
              popup,
              listing
            }
          );

          bounds.extend(coordinates);
          markerCount += 1;
        }
      );

      boundsRef.current =
        markerCount > 0
          ? bounds
          : null;

      refreshClusters();

      if (
        lastFitVersionRef.current !==
        fitVersion
      ) {
        lastFitVersionRef.current =
          fitVersion;

        window.setTimeout(
          fitAll,
          80
        );
      }
    }

    if (activeMap.loaded()) {
      displayMarkers();
    } else {
      activeMap.once(
        "load",
        displayMarkers
      );
    }

    return () => {
      activeMap.off(
        "load",
        displayMarkers
      );
    };
  }, [
    fitAll,
    fitVersion,
    listings,
    refreshClusters,
    retryVersion
  ]);

  useEffect(() => {
    const currentMap =
      mapRef.current;

    if (!currentMap) {
      return;
    }

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (!userLocation) {
      return;
    }

    const element =
      document.createElement("div");

    element.className =
      styles.userLocationMarker;

    element.setAttribute(
      "aria-label",
      "Your location"
    );

    const dot =
      document.createElement("span");

    element.append(dot);

    userMarkerRef.current =
      new maplibregl.Marker({
        element,
        anchor: "center"
      })
        .setLngLat([
          userLocation.longitude,
          userLocation.latitude
        ])
        .addTo(currentMap);

    return () => {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
    };
  }, [
    retryVersion,
    userLocation
  ]);

  useEffect(() => {
    const currentMap =
      mapRef.current;

    if (!currentMap) {
      return;
    }

    const activeMap:
      maplibregl.Map = currentMap;

    function updateSelection() {
      selectedKeyRef.current =
        selectedListingKey ?? null;
      refreshClusters();

      markersRef.current.forEach(
        ({ marker, popup }) => {
          marker
            .getElement()
            .classList.remove(
              styles.selectedMarker
            );

          popup.remove();
        }
      );

      if (!selectedListingKey) {
        return;
      }

      const selectedRecord =
        markersRef.current.get(
          selectedListingKey
        );

      if (!selectedRecord) {
        return;
      }

      const { marker, popup } =
        selectedRecord;

      marker
        .getElement()
        .classList.add(
          styles.selectedMarker
        );

      popup
        .setLngLat(
          marker.getLngLat()
        )
        .addTo(activeMap);

      activeMap.flyTo({
        center: marker.getLngLat(),
        zoom: Math.max(
          activeMap.getZoom(),
          14
        ),
        duration:
          mapMotionDuration(650),
        essential: false
      });
    }

    if (activeMap.loaded()) {
      updateSelection();
    } else {
      activeMap.once(
        "load",
        updateSelection
      );
    }

    return () => {
      activeMap.off(
        "load",
        updateSelection
      );
    };
  }, [
    listings,
    refreshClusters,
    retryVersion,
    selectedListingKey,
    selectionVersion
  ]);

  return (
    <div className={styles.mapShell}>
      <p
        id="venture-map-description"
        className="sr-only"
      >
        Interactive map of the listings in the current results. Every mapped place is also available in the listing cards below the map.
      </p>

      <div
        ref={mapContainerRef}
        className={styles.cityMap}
        role="region"
        aria-label="Map of Winnipeg listings"
        aria-describedby="venture-map-description"
      />

      {mapStatus !== "ready" ? (
        <div
          className={`${styles.mapStatus} ${
            mapStatus === "error"
              ? styles.mapStatusError
              : ""
          }`}
          role={
            mapStatus === "error"
              ? "alert"
              : "status"
          }
        >
          {/* Loading: a brand-colour pin that bobs over a soft shadow.
              Error: a folded map outline. */}
          <span className={styles.mapStatusIcon} aria-hidden="true">
            {mapStatus === "error" ? (
              <svg viewBox="0 0 24 24">
                <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
              </svg>
            ) : (
              <>
                <svg className={styles.mapStatusPin} viewBox="0 0 24 24">
                  <path d="M12 21.5s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
                  <circle cx="12" cy="10.5" r="2.4" />
                </svg>
                <i />
              </>
            )}
          </span>

          <strong>
            {mapStatus === "error"
              ? "The map could not load"
              : "Loading Winnipeg map"}
          </strong>

          <small>
            {mapStatus === "error"
              ? "Check your connection, then try again. The listings below still work."
              : "Bringing the streets and listings into view."}
          </small>

          {mapStatus === "error" ? (
            <button
              type="button"
              onClick={() =>
                setRetryVersion(
                  (current) =>
                    current + 1
                )
              }
            >
              Retry map
            </button>
          ) : null}
        </div>
      ) : null}

      <div className={styles.mapControlStack}>
        <button
          type="button"
          className={styles.fitMapButton}
          onClick={fitAll}
          disabled={mapStatus !== "ready"}
          aria-label="Fit all results on the map"
          title="Fit all"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </svg>
        </button>

        <button
          type="button"
          className={`${styles.locateMapButton} ${
            locationStatus === "ready"
              ? styles.locateMapButtonActive
              : ""
          }`}
          onClick={locateUser}
          disabled={
            mapStatus !== "ready" ||
            locationStatus === "locating"
          }
          aria-label={
            locationStatus === "locating"
              ? "Finding your location"
              : "Show my location"
          }
          title="My location"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3l7 18-7-4-7 4z" transform="rotate(45 12 12)" />
          </svg>
        </button>
      </div>

      {locationMessage ? (
        <div
          className={`${styles.locationMessage} ${
            locationStatus === "error"
              ? styles.locationMessageError
              : ""
          }`}
          role="status"
        >
          {locationMessage}
        </div>
      ) : null}

    </div>
  );
}
