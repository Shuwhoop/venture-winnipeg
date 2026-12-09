"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import maplibregl from "maplibre-gl";

import "maplibre-gl/dist/maplibre-gl.css";

import {
  buildGoogleMapsRouteUrl
} from "@/lib/google-maps-route";

import {
  getVentureMapConfiguration
} from "@/lib/venture-map-style";

import {
  followVentureMapTheme
} from "@/lib/venture-map-palette";

import type {
  GeneratedOutingPlan
} from "@/lib/saved-outings";

import {
  LineIcon,
  type LineIconName
} from "@/components/line-icon";

import styles from "./outing-route-map.module.css";

type OutingRouteMapProps = {
  plan: GeneratedOutingPlan;
};

type CoordinateStop = {
  stop:
    GeneratedOutingPlan["stops"][number];
  latitude: number;
  longitude: number;
};

type MapStatus =
  | "loading"
  | "ready"
  | "error";

const WINNIPEG_CENTER: [
  number,
  number
] = [
  -97.1384,
  49.8951
];

function createPopupContent(
  coordinateStop: CoordinateStop
): HTMLDivElement {
  const { stop } =
    coordinateStop;

  const popup =
    document.createElement(
      "div"
    );

  popup.className =
    "venture-map-popup";

  const order =
    document.createElement(
      "span"
    );

  order.textContent =
    `Stop ${stop.order}`;

  const heading =
    document.createElement(
      "strong"
    );

  heading.textContent =
    stop.listing.name;

  const time =
    document.createElement(
      "small"
    );

  time.textContent =
    `${stop.startTime}–${stop.endTime}`;

  const link =
    document.createElement(
      "a"
    );

  link.href =
    `/listings/${stop.listing.slug}`;

  link.textContent =
    "View details";

  popup.append(
    order,
    heading,
    time,
    link
  );

  return popup;
}

function getStopIcon(
  stop:
    GeneratedOutingPlan["stops"][number]
): LineIconName {
  if (
    stop.kind === "event" ||
    stop.listing.type === "event"
  ) {
    return "event";
  }

  return stop.kind === "drinks"
    ? "drinks"
    : "food";
}

export function OutingRouteMap({
  plan
}: OutingRouteMapProps) {
  const containerRef =
    useRef<HTMLDivElement>(null);

  const mapRef =
    useRef<maplibregl.Map | null>(
      null
    );

  const [
    mapStatus,
    setMapStatus
  ] = useState<MapStatus>(
    "loading"
  );

  const [
    retryVersion,
    setRetryVersion
  ] = useState(0);

  const [
    activeOrder,
    setActiveOrder
  ] = useState<number | null>(null);

  const markersRef =
    useRef(
      new Map<number, maplibregl.Marker>()
    );

  const orderedStops =
    useMemo(
      () =>
        [...plan.stops].sort(
          (first, second) =>
            first.order -
            second.order
        ),
      [plan.stops]
    );

  const coordinateStops =
    useMemo<CoordinateStop[]>(
      () =>
        orderedStops.flatMap(
          (stop) => {
            const latitude =
              Number(
                stop.listing
                  .latitude
              );

            const longitude =
              Number(
                stop.listing
                  .longitude
              );

            if (
              !Number.isFinite(
                latitude
              ) ||
              !Number.isFinite(
                longitude
              )
            ) {
              return [];
            }

            return [
              {
                stop,
                latitude,
                longitude
              }
            ];
          }
        ),
      [orderedStops]
    );

  const googleMapsUrl =
    useMemo(
      () =>
        buildGoogleMapsRouteUrl(
          plan
        ),
      [plan]
    );

  useEffect(() => {
    const container =
      containerRef.current;

    if (
      !container ||
      coordinateStops.length === 0
    ) {
      return;
    }

    setMapStatus("loading");

    const markerByOrder =
      markersRef.current;

    const mapConfiguration =
      getVentureMapConfiguration();

    const firstStop =
      coordinateStops[0];

    const map =
      new maplibregl.Map({
        container,
        style:
          mapConfiguration.style,
        center:
          firstStop
            ? [
                firstStop.longitude,
                firstStop.latitude
              ]
            : WINNIPEG_CENTER,
        zoom:
          coordinateStops.length === 1
            ? 13
            : 11,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true,
        attributionControl: false
      });

    mapRef.current = map;

    // Venture's calm colours on the base map (night colours in dark
    // mode, switching live with the theme); no shop icons.
    const stopFollowingTheme =
      followVentureMapTheme(map);

    map.addControl(
      new maplibregl.NavigationControl({
        showCompass: false,
        showZoom: true
      }),
      "top-right"
    );

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true
      }),
      "bottom-right"
    );

    const bounds =
      new maplibregl.LngLatBounds();

    const markers:
      maplibregl.Marker[] = [];

    for (
      const coordinateStop
      of coordinateStops
    ) {
      const element =
        document.createElement(
          "button"
        );

      element.type = "button";
      element.draggable = false;
      element.className =
        styles.marker;

      element.textContent =
        String(
          coordinateStop.stop.order
        );

      element.setAttribute(
        "aria-label",
        `Stop ${coordinateStop.stop.order}: ${coordinateStop.stop.listing.name}`
      );

      const popup =
        new maplibregl.Popup({
          offset: 20,
          closeButton: false,
          closeOnClick: true
        }).setDOMContent(
          createPopupContent(
            coordinateStop
          )
        );

      const marker =
        new maplibregl.Marker({
          element,
          anchor: "center",
          draggable: false
        })
          .setLngLat([
            coordinateStop.longitude,
            coordinateStop.latitude
          ])
          .setPopup(popup)
          .addTo(map);

      markers.push(marker);
      markerByOrder.set(
        coordinateStop.stop.order,
        marker
      );

      element.addEventListener(
        "click",
        () =>
          setActiveOrder(
            coordinateStop.stop.order
          )
      );

      bounds.extend([
        coordinateStop.longitude,
        coordinateStop.latitude
      ]);
    }

    let mapReady = false;

    const loadTimeout =
      window.setTimeout(() => {
        if (!mapReady) {
          setMapStatus("error");
        }
      }, 12000);

    const fitRoute = () => {
      map.resize();

      if (coordinateStops.length === 1) {
        map.easeTo({
          center: [
            coordinateStops[0].longitude,
            coordinateStops[0].latitude
          ],
          zoom: 14,
          duration: 500
        });
        return;
      }

      map.fitBounds(bounds, {
        padding: {
          top: 66,
          right: 54,
          bottom: 72,
          left: 54
        },
        maxZoom: 14,
        duration: 700
      });
    };

    // Route line in the app's own colours (coral on a base-colour halo),
    // read from the theme so light and dark mode both match.
    const themeStyles =
      getComputedStyle(container);
    const routeColors = {
      line:
        themeStyles
          .getPropertyValue("--v-primary")
          .trim() || "#e5484d",
      halo:
        themeStyles
          .getPropertyValue("--v-base")
          .trim() || "#ffffff"
    };

    const handleLoad = () => {
      mapReady = true;
      window.clearTimeout(
        loadTimeout
      );

      if (coordinateStops.length > 1) {
        const coordinates =
          coordinateStops.map(
            (coordinateStop) => [
              coordinateStop.longitude,
              coordinateStop.latitude
            ]
          );

        map.addSource(
          "venture-outing-route",
          {
            type: "geojson",
            data: {
              type: "Feature",
              properties: {},
              geometry: {
                type: "LineString",
                coordinates
              }
            }
          }
        );

        map.addLayer({
          id:
            "venture-outing-route-halo",
          type: "line",
          source:
            "venture-outing-route",
          layout: {
            "line-cap": "round",
            "line-join": "round"
          },
          paint: {
            "line-color": routeColors.halo,
            "line-width": 9,
            "line-opacity": 0.9
          }
        });

        map.addLayer({
          id:
            "venture-outing-route-line",
          type: "line",
          source:
            "venture-outing-route",
          layout: {
            "line-cap": "round",
            "line-join": "round"
          },
          paint: {
            "line-color": routeColors.line,
            "line-width": 4,
            "line-opacity": 0.96,
            "line-dasharray": [
              1.2,
              1.1
            ]
          }
        });
      }

      window.requestAnimationFrame(
        () => {
          fitRoute();
          setMapStatus("ready");
        }
      );
    };

    const handleError = (
      event: maplibregl.ErrorEvent
    ) => {
      console.error(
        "Venture outing map error",
        event.error
      );

      if (!mapReady) {
        setMapStatus("error");
      }
    };

    map.on("load", handleLoad);
    map.on("error", handleError);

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
      map.off("load", handleLoad);
      map.off("error", handleError);

      markers.forEach(
        (marker) => marker.remove()
      );
      markerByOrder.clear();

      stopFollowingTheme();
      map.remove();
      mapRef.current = null;
    };
  }, [
    coordinateStops,
    retryVersion
  ]);

  function focusStop(
    order: number
  ) {
    setActiveOrder(order);

    const map = mapRef.current;
    const marker =
      markersRef.current.get(order);

    if (!map || !marker) {
      return;
    }

    markersRef.current.forEach(
      (other) => {
        if (
          other !== marker &&
          other.getPopup()?.isOpen()
        ) {
          other.togglePopup();
        }
      }
    );

    map.easeTo({
      center: marker.getLngLat(),
      zoom: Math.max(map.getZoom(), 14),
      duration: 500
    });

    if (!marker.getPopup()?.isOpen()) {
      marker.togglePopup();
    }
  }

  useEffect(() => {
    markersRef.current.forEach(
      (marker, order) => {
        marker
          .getElement()
          .classList.toggle(
            styles.markerActive,
            order === activeOrder
          );
      }
    );
  }, [activeOrder, mapStatus]);

  return (
    <section
      className={styles.panel}
      aria-label="Route map"
    >
      <div className={styles.header}>
        <div>
          <h2>Route map</h2>
          <p>
            {coordinateStops.length > 1
              ? "Tap a stop to find it on the map."
              : "Tap the marker for details."}
          </p>
        </div>

        {googleMapsUrl ? (
          <a
            className={styles.googleLink}
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
          >
            Google Maps
            <LineIcon name="external" />
          </a>
        ) : null}
      </div>

      {coordinateStops.length > 1 ? (
        <ol className={styles.stops}>
          {coordinateStops.map(
            ({ stop }) => (
              <li
                key={`${stop.listing.type}-${stop.listing.id}-${stop.order}`}
              >
                <button
                  type="button"
                  className={`${styles.stop} ${
                    activeOrder === stop.order
                      ? styles.stopActive
                      : ""
                  }`}
                  aria-pressed={
                    activeOrder === stop.order
                  }
                  onClick={() =>
                    focusStop(stop.order)
                  }
                >
                  <span className={styles.stopNumber}>
                    {stop.order}
                  </span>
                  <LineIcon
                    name={getStopIcon(stop)}
                  />
                  <span className={styles.stopName}>
                    {stop.listing.name}
                  </span>
                </button>
              </li>
            )
          )}
        </ol>
      ) : null}

      {coordinateStops.length > 0 ? (
        <div className={styles.mapShell}>
          <div
            ref={containerRef}
            className={styles.map}
            role="region"
            aria-label="Map showing the outing route"
          />

          {mapStatus !== "ready" ? (
            <div
              className={styles.status}
              role={
                mapStatus === "error"
                  ? "alert"
                  : "status"
              }
            >
              <LineIcon name="map" />

              <strong>
                {mapStatus === "error"
                  ? "The route map could not load"
                  : "Loading your route map"}
              </strong>

              {mapStatus === "error" ? (
                <>
                  <small>
                    Your stops are still listed below.
                    Check your connection and retry.
                  </small>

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
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <p className={styles.unavailable}>
          <LineIcon name="pin" />
          A map preview isn&apos;t available
          because some stops don&apos;t have a
          confirmed location yet.
        </p>
      )}
    </section>
  );
}
