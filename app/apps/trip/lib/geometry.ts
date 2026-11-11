/* Map geometry of a trip: the located stops in visit order and the legs between them */

import type { Day, Stop } from "../types"

export type LngLat = [longitude: number, latitude: number]

export type RoutePoint = {
  stop: Stop
  dayId: Day["_id"]
  /* Position in the day, from 1, as the itinerary shows it */
  number: number
  position: LngLat
}

export type Leg = {
  from: LngLat
  to: LngLat
  /* The day of the stop at the end of the leg */
  dayId: Day["_id"]
}

/* A stop without a pin has no place on the map, so a leg skips it */
export function getRoutePoints(days: Day[]): RoutePoint[] {
  return days.flatMap((day) =>
    day.stops.flatMap((stop, index) =>
      stop.coordinates
        ? [
            {
              stop,
              dayId: day._id,
              number: index + 1,
              position: [
                stop.coordinates.longitude,
                stop.coordinates.latitude,
              ] as LngLat,
            },
          ]
        : []
    )
  )
}

export function getLegs(points: RoutePoint[]): Leg[] {
  return points.slice(1).map((point, index) => ({
    from: points[index].position,
    to: point.position,
    dayId: point.dayId,
  }))
}

export function legsToGeoJson(
  legs: Leg[],
  activeDayId: Day["_id"] | null
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return {
    type: "FeatureCollection",
    features: legs.map((leg) => ({
      type: "Feature",
      properties: {
        active: activeDayId === null || leg.dayId === activeDayId,
      },
      geometry: { type: "LineString", coordinates: [leg.from, leg.to] },
    })),
  }
}

/* Mean radius of the Earth in meters, as MapLibre uses it */
const EARTH_RADIUS = 6_371_008.8

/* Haversine distance in meters. It treats the Earth as a sphere, so the error is below 0.5%. */
export function getDistance(from: LngLat, to: LngLat) {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180
  const latitude1 = toRadians(from[1])
  const latitude2 = toRadians(to[1])
  const halfLatitude = (latitude2 - latitude1) / 2
  const halfLongitude = toRadians(to[0] - from[0]) / 2
  const a =
    Math.sin(halfLatitude) ** 2 +
    Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(halfLongitude) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(a)))
}

/* Null when there is nothing to fit */
export function getBounds(positions: LngLat[]): [LngLat, LngLat] | null {
  if (positions.length === 0) return null
  const longitudes = positions.map(([longitude]) => longitude)
  const latitudes = positions.map(([, latitude]) => latitude)
  return [
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)],
  ]
}
