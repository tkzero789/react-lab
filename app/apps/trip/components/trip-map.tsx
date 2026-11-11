"use client"

/* Map of a trip with its route, its stops, and its stays. It moves to the active day. */

import "maplibre-gl/dist/maplibre-gl.css"
import {
  Layer,
  Map as MapView,
  Marker,
  Popup,
  Source,
  type MapRef,
} from "@vis.gl/react-maplibre"
import {
  BedDoubleIcon,
  MapPinOffIcon,
  MinusIcon,
  PlusIcon,
  ScanIcon,
} from "lucide-react"
import { useReducedMotion } from "motion/react"
import React from "react"
import MapAttribution from "@/components/map/map-attribution"
import MapButton from "@/components/map/map-button"
import { useMapStyle } from "@/components/map/map-style"
import { ButtonGroup } from "@/components/ui/button-group"
import { cn } from "@/lib/utils"
import type { Transport } from "@/types/trip"
import {
  getBounds,
  getDistance,
  getLegs,
  getRoutePoints,
  legsToGeoJson,
  type LngLat,
  type RoutePoint,
} from "../lib/geometry"
import { formatVnd } from "../lib/money"
import { coversDay, formatStayDays } from "../lib/stays"
import { TRANSPORT_INFO } from "../lib/transport"
import {
  estimateMinutes,
  formatDistance,
  formatDuration,
  isLocalTransport,
} from "../lib/travel"
import type { Day, Stay, Stop } from "../types"
import StopImage from "./stop-image"

/* Shows all of Vietnam when the trip has no pins yet */
const VIETNAM_VIEW = { longitude: 106.2, latitude: 16.2, zoom: 4.6 }
const FIT_PADDING = 56
const MAX_FIT_ZOOM = 14
const SINGLE_STOP_ZOOM = 13

type StayPoint = { stay: Stay; position: LngLat }

type Props = {
  days: Day[]
  stays?: Stay[]
  /* Null shows the whole trip */
  activeDayId: Day["_id"] | null
  selectedStopId?: Stop["_id"] | null
  /* Without it, the stop pins are not interactive */
  onSelectStop?: (id: Stop["_id"]) => void
  /* With it, a press on the map closes the card of the selected stop. Without it, the card follows the selection. */
  onClearStop?: () => void
  /* The host clears the stay when it selects a stop, so the map shows one card at a time */
  selectedStayId?: Stay["_id"] | null
  /* Without it, the stay pins are not interactive. Null closes the card. */
  onSelectStay?: (id: Stay["_id"] | null) => void
  /* An embedded map needs Ctrl with the wheel, so the wheel still scrolls the page */
  embedded?: boolean
}

/* The route stays readable on the next day when it includes the leg that arrives at the first stop */
function getFocus(points: RoutePoint[], activeDayId: Day["_id"] | null) {
  if (activeDayId === null) return points.map((point) => point.position)
  const first = points.findIndex((point) => point.dayId === activeDayId)
  if (first === -1) return []
  const active = points.filter((point) => point.dayId === activeDayId)
  const arrival = first > 0 ? [points[first - 1]] : []
  return [...arrival, ...active].map((point) => point.position)
}

/* MapLibre cannot read CSS variables or oklch, so draw each token on a canvas and read back RGBA */
function readTokenColors(names: string[]) {
  const context = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  })
  const style = getComputedStyle(document.documentElement)
  return names.map((name) => {
    if (!context) return "gray"
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = style.getPropertyValue(name).trim()
    context.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
    return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`
  })
}

/* The theme changes the class on the root element, so read the colors again on each change */
function useTokenColors(names: string[]) {
  const key = names.join(",")
  const [colors, setColors] = React.useState<string[] | null>(null)

  React.useEffect(() => {
    const tokens = key.split(",")
    const update = () => setColors(readTokenColors(tokens))
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    })
    return () => observer.disconnect()
  }, [key])

  return colors
}

function fitOptions(embedded: boolean) {
  return { padding: embedded ? 40 : FIT_PADDING, maxZoom: MAX_FIT_ZOOM }
}

export default function TripMap({
  days,
  stays = [],
  activeDayId,
  selectedStopId = null,
  onSelectStop,
  onClearStop,
  selectedStayId = null,
  onSelectStay,
  embedded = false,
}: Props) {
  const mapRef = React.useRef<MapRef>(null)
  const mapStyle = useMapStyle()
  const reduceMotion = useReducedMotion()
  const colors = useTokenColors(["--trip-route", "--trip-route-muted"])

  const points = React.useMemo(() => getRoutePoints(days), [days])
  const legs = React.useMemo(() => getLegs(points), [points])
  const lines = React.useMemo(
    () => legsToGeoJson(legs, activeDayId),
    [legs, activeDayId]
  )
  const stayPoints = React.useMemo<StayPoint[]>(
    () =>
      stays.flatMap((stay) =>
        stay.coordinates
          ? [
              {
                stay,
                position: [
                  stay.coordinates.longitude,
                  stay.coordinates.latitude,
                ],
              },
            ]
          : []
      ),
    [stays]
  )
  const stopFocus = getFocus(points, activeDayId)
  /* The camera also shows where the traveler sleeps on the active day */
  const focus = [
    ...stopFocus,
    ...stayPoints
      .filter(
        (point) => activeDayId === null || coversDay(point.stay, activeDayId)
      )
      .map((point) => point.position),
  ]
  /* A string key, so the camera moves only when the places change, not on every new array */
  const focusKey = JSON.stringify(focus)

  const [initialFocus] = React.useState(focus)
  const initialBounds = getBounds(initialFocus)
  const initialViewState =
    initialFocus.length === 1
      ? {
          longitude: initialFocus[0][0],
          latitude: initialFocus[0][1],
          zoom: SINGLE_STOP_ZOOM,
        }
      : initialBounds
        ? { bounds: initialBounds, fitBoundsOptions: fitOptions(embedded) }
        : VIETNAM_VIEW

  const moveTo = React.useCallback(
    (positions: LngLat[]) => {
      const map = mapRef.current
      if (!map || positions.length === 0) return
      const duration = reduceMotion ? 0 : 1200
      if (positions.length === 1) {
        map.flyTo({ center: positions[0], zoom: SINGLE_STOP_ZOOM, duration })
        return
      }
      const bounds = getBounds(positions)
      if (bounds) map.fitBounds(bounds, { ...fitOptions(embedded), duration })
    },
    [reduceMotion, embedded]
  )

  const lastFocusKey = React.useRef(focusKey)
  React.useEffect(() => {
    if (focusKey === lastFocusKey.current) return
    lastFocusKey.current = focusKey
    moveTo(JSON.parse(focusKey) as LngLat[])
  }, [focusKey, moveTo])

  const selectedStay = stayPoints.find(
    (point) => point.stay._id === selectedStayId
  )
  /* A stop can stay selected in the side panel while a stay card is open */
  const selectedPoint = selectedStay
    ? undefined
    : points.find((point) => point.stop._id === selectedStopId)
  const previousPoint = selectedPoint
    ? points[points.indexOf(selectedPoint) - 1]
    : undefined
  const [routeColor, mutedColor] = colors ?? []
  const isDayWithoutPins = activeDayId !== null && stopFocus.length === 0

  /* MapLibre closes a popup on a click only, so a drag keeps the card open. A press on the map surface closes it. */
  const handlePointerDown = (event: React.PointerEvent) => {
    if (event.target !== mapRef.current?.getCanvas()) return
    if (selectedStay) onSelectStay?.(null)
    else if (selectedPoint) onClearStop?.()
  }

  return (
    <div className="relative isolate h-full" onPointerDown={handlePointerDown}>
      <MapView
        ref={mapRef}
        initialViewState={initialViewState}
        mapStyle={mapStyle}
        attributionControl={false}
        /* The arrow keys move between slides or rows, so the map must not take them */
        keyboard={false}
        cooperativeGestures={embedded}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
      >
        {/* Every leg is a straight line between two pins and not the real path, so every leg is dashed */}
        {colors ? (
          <Source id="route" type="geojson" data={lines}>
            <Layer
              id="route-inactive"
              type="line"
              filter={["!", ["get", "active"]]}
              layout={{ "line-join": "round" }}
              paint={{
                "line-color": mutedColor,
                "line-width": 2,
                "line-dasharray": [2, 2],
              }}
            />
            <Layer
              id="route-active"
              type="line"
              filter={["get", "active"]}
              layout={{ "line-join": "round" }}
              paint={{
                "line-color": routeColor,
                "line-width": 3,
                "line-dasharray": [2, 1.5],
              }}
            />
          </Source>
        ) : null}

        {points.map((point) => {
          const isOverview = activeDayId === null
          const isActive = point.dayId === activeDayId
          const isSelected = point.stop._id === selectedStopId
          return (
            <Marker
              key={point.stop._id}
              longitude={point.position[0]}
              latitude={point.position[1]}
              /* Numbered pins sit above the faded pins of other days */
              style={{ zIndex: isSelected ? 2 : isActive ? 1 : 0 }}
              onClick={
                onSelectStop
                  ? (event) => {
                      event.originalEvent.stopPropagation()
                      onSelectStop(point.stop._id)
                    }
                  : undefined
              }
            >
              <span
                title={point.stop.name}
                className={cn(
                  "flex items-center justify-center rounded-full font-medium tabular-nums shadow-sm ring-2 ring-background transition-all",
                  onSelectStop && "cursor-pointer",
                  isActive
                    ? "size-7 bg-trip-route text-xs text-trip-route-foreground"
                    : isOverview
                      ? "size-3.5 bg-trip-route"
                      : "size-3 bg-trip-route-muted",
                  isSelected && "size-8 ring-foreground"
                )}
              >
                {isActive ? point.number : null}
              </span>
            </Marker>
          )
        })}

        {/* A square pin with an icon, so a stay differs from a stop by shape as well as by color */}
        {stayPoints.map(({ stay, position }) => {
          const isOverview = activeDayId === null
          const isActive = !isOverview && coversDay(stay, activeDayId)
          const isSelected = stay._id === selectedStay?.stay._id
          return (
            <Marker
              key={stay._id}
              longitude={position[0]}
              latitude={position[1]}
              style={{ zIndex: isSelected ? 2 : isActive ? 1 : 0 }}
              onClick={
                onSelectStay
                  ? (event) => {
                      event.originalEvent.stopPropagation()
                      onSelectStay(stay._id)
                    }
                  : undefined
              }
            >
              <span
                title={stay.name}
                className={cn(
                  "flex items-center justify-center rounded-md shadow-sm ring-2 ring-background transition-all",
                  onSelectStay && "cursor-pointer",
                  isActive || isOverview || isSelected
                    ? "bg-trip-stay text-trip-stay-foreground"
                    : "bg-trip-stay-muted text-trip-stay-foreground",
                  isSelected
                    ? "size-8 ring-foreground"
                    : isActive
                      ? "size-7"
                      : isOverview
                        ? "size-6"
                        : "size-4"
                )}
              >
                <BedDoubleIcon
                  aria-hidden
                  className={isActive || isSelected ? "size-4" : "size-3"}
                />
              </span>
            </Marker>
          )
        })}

        {selectedPoint ? (
          <Popup
            longitude={selectedPoint.position[0]}
            latitude={selectedPoint.position[1]}
            /* Half the selected pin plus a small gap */
            offset={22}
            closeButton={false}
            closeOnClick={false}
            maxWidth="none"
            className="trip-map-popup"
          >
            <StopCard
              point={selectedPoint}
              days={days}
              previous={previousPoint}
              stays={stayPoints.filter((point) =>
                coversDay(point.stay, selectedPoint.dayId)
              )}
            />
          </Popup>
        ) : null}

        {selectedStay ? (
          <Popup
            longitude={selectedStay.position[0]}
            latitude={selectedStay.position[1]}
            offset={22}
            closeButton={false}
            closeOnClick={false}
            maxWidth="none"
            className="trip-map-popup"
          >
            <StayCard stay={selectedStay.stay} days={days} />
          </Popup>
        ) : null}
      </MapView>

      {isDayWithoutPins ? (
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3">
          <p className="flex items-center gap-2 rounded-md bg-background px-3 py-1.5 text-sm text-muted-foreground shadow-md ring-1 ring-border">
            <MapPinOffIcon className="size-4" aria-hidden />
            No stop on this day has a location
          </p>
        </div>
      ) : null}

      <div className="absolute right-3 bottom-3 flex flex-col items-end gap-2">
        {points.length > 0 || stayPoints.length > 0 ? (
          <MapButton
            label={activeDayId ? "Fit the day" : "Fit the trip"}
            onClick={() =>
              moveTo(
                focus.length > 0
                  ? focus
                  : [...points, ...stayPoints].map((item) => item.position)
              )
            }
          >
            <ScanIcon />
          </MapButton>
        ) : null}
        <ButtonGroup orientation="vertical">
          <MapButton label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
            <PlusIcon />
          </MapButton>
          <MapButton label="Zoom out" onClick={() => mapRef.current?.zoomOut()}>
            <MinusIcon />
          </MapButton>
        </ButtonGroup>
      </div>

      <MapAttribution />
    </div>
  )
}

function StopCard({
  point,
  days,
  previous,
  stays,
}: {
  point: RoutePoint
  days: Day[]
  /* The located stop before this one in the route, which can be on an earlier day */
  previous: RoutePoint | undefined
  /* The located stays of the day of this stop */
  stays: StayPoint[]
}) {
  const { stop } = point
  const dayNumberOf = (dayId: Day["_id"]) =>
    days.findIndex((day) => day._id === dayId) + 1
  /* The transport is for the leg from the previous stop. A flight or a train does not go to a stay. */
  const stayTransport =
    stop.transport && isLocalTransport(stop.transport) ? stop.transport : null

  return (
    <MapCard
      media={
        /* A neutral tile adds no information next to the pin, so a stop without a thumbnail keeps the compact card */
        stop.thumbnailFile?.url ? (
          <StopImage
            file={stop.thumbnailFile}
            sizes="256px"
            iconClassName="size-5"
            className="aspect-2/1 w-full"
          />
        ) : null
      }
    >
      <p className="font-medium text-balance">{stop.name}</p>
      {previous || stays.length > 0 ? (
        <ul
          aria-label="Straight-line distance and estimated time"
          className="mt-1 grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 border-t border-border pt-2 text-xs"
        >
          {previous ? (
            <TravelRow
              marker={
                <span className="flex size-4 items-center justify-center rounded-full bg-trip-route text-[0.625rem] font-medium text-trip-route-foreground tabular-nums">
                  {previous.number}
                </span>
              }
              label={
                previous.dayId === point.dayId
                  ? `From stop ${previous.number}`
                  : `From day ${dayNumberOf(previous.dayId)}, stop ${previous.number}`
              }
              meters={getDistance(previous.position, point.position)}
              transport={stop.transport}
            />
          ) : null}
          {stays.map(({ stay, position }) => (
            <TravelRow
              key={stay._id}
              marker={
                <span className="flex size-4 items-center justify-center rounded-xs bg-trip-stay text-trip-stay-foreground">
                  <BedDoubleIcon className="size-3" />
                </span>
              }
              label={`From ${stay.name}`}
              meters={getDistance(position, point.position)}
              transport={stayTransport}
            />
          ))}
        </ul>
      ) : null}
      {stop.cost ? (
        <p className="pt-0.5 text-xs tabular-nums">{formatVnd(stop.cost)}</p>
      ) : null}
    </MapCard>
  )
}

/* The marker repeats the map pin, so the row needs no place name. The label stays for the tooltip and screen readers. */
function TravelRow({
  marker,
  label,
  meters,
  transport,
}: {
  marker: React.ReactNode
  label: string
  meters: number
  transport: Transport | null | undefined
}) {
  const info = transport ? TRANSPORT_INFO[transport] : null
  return (
    <li
      title={label}
      className="col-span-3 grid grid-cols-subgrid items-center"
    >
      <span aria-hidden>{marker}</span>
      <span className="tabular-nums">
        <span className="sr-only">{label}: </span>
        {formatDistance(meters)}
      </span>
      {info && transport ? (
        <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
          <info.icon aria-hidden className="size-3.5" />
          <span className="sr-only">{info.label}, about </span>
          <span aria-hidden>~</span>
          {formatDuration(estimateMinutes(meters, transport))}
        </span>
      ) : null}
    </li>
  )
}

function StayCard({ stay, days }: { stay: Stay; days: Day[] }) {
  return (
    <MapCard>
      <p className="text-xs text-muted-foreground">
        Stay · {formatStayDays(stay.dayIds, days)}
      </p>
      <p className="font-medium text-balance">{stay.name}</p>
    </MapCard>
  )
}

function MapCard({
  media = null,
  children,
}: {
  /* Full-bleed content above the text, such as a cover image */
  media?: React.ReactNode
  children: React.ReactNode
}) {
  /* The MapLibre stylesheet sets a 12px Arial font on the map. Arial has no medium weight, so set the app font again. */
  return (
    <div className="flex w-64 flex-col overflow-hidden rounded-md bg-popover font-sans text-sm text-popover-foreground shadow-md ring-1 ring-overlay-ring">
      {media}
      <div className="flex flex-col gap-1 p-3">{children}</div>
    </div>
  )
}
