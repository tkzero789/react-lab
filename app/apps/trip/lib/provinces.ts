/* Vietnam province boundaries, after the 2025 merger into 34 units, and a lookup of the province at a point */

import { queryOptions, useQuery } from "@tanstack/react-query"
import React from "react"
import type { Day } from "../types"
import { getRoutePoints, type LngLat } from "./geometry"

export type ProvinceCollection = GeoJSON.FeatureCollection<
  GeoJSON.MultiPolygon,
  { id: number; name: string }
>

type Box = [minX: number, minY: number, maxX: number, maxY: number]

type ProvinceIndex = {
  collection: ProvinceCollection
  boxes: Box[]
}

function boxOf(polygons: GeoJSON.Position[][][]): Box {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of polygons.flat(2)) {
    box[0] = Math.min(box[0], x)
    box[1] = Math.min(box[1], y)
    box[2] = Math.max(box[2], x)
    box[3] = Math.max(box[3], y)
  }
  return box
}

/* Ray casting. A point on the shared border of two provinces can match either one. */
function inRing([x, y]: LngLat, ring: GeoJSON.Position[]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

function inPolygon(point: LngLat, [outer, ...holes]: GeoJSON.Position[][]) {
  return inRing(point, outer) && !holes.some((hole) => inRing(point, hole))
}

/* The file is about 260 KB, so it loads as a separate chunk with the map. A file in public would break on the apps subdomain, because the proxy rewrites its path. */
async function loadProvinces(): Promise<ProvinceIndex> {
  const data = await import("../data/vn-provinces.json")
  const collection = data.default as unknown as ProvinceCollection
  return {
    collection,
    boxes: collection.features.map((feature) =>
      boxOf(feature.geometry.coordinates)
    ),
  }
}

export const provinceQueries = {
  all: () =>
    queryOptions({
      queryKey: ["trip", "provinces"],
      queryFn: loadProvinces,
      staleTime: Infinity,
      gcTime: Infinity,
    }),
}

export function useProvinces() {
  return useQuery(provinceQueries.all()).data ?? null
}

/* The IDs keep the order of the first visit */
export function findProvinces(index: ProvinceIndex, points: LngLat[]) {
  const ids: number[] = []
  for (const point of points) {
    const [x, y] = point
    const match = index.collection.features.find(
      (feature, i) =>
        x >= index.boxes[i][0] &&
        x <= index.boxes[i][2] &&
        y >= index.boxes[i][1] &&
        y <= index.boxes[i][3] &&
        feature.geometry.coordinates.some((polygon) =>
          inPolygon(point, polygon)
        )
    )
    if (match && !ids.includes(match.properties.id)) {
      ids.push(match.properties.id)
    }
  }
  return ids
}

export function provinceNames(index: ProvinceIndex, ids: number[]) {
  return ids.flatMap((id) => {
    const feature = index.collection.features.find(
      (item) => item.properties.id === id
    )
    return feature ? [feature.properties.name] : []
  })
}

/* Names of the provinces that the pinned stops of these days are in, in visit order */
export function useProvinceNames(days: Day[]) {
  const index = useProvinces()
  return React.useMemo(() => {
    if (!index) return []
    const positions = getRoutePoints(days).map((point) => point.position)
    return provinceNames(index, findProvinces(index, positions))
  }, [index, days])
}
