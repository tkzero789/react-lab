"use client"

/* MapLibre setup and the basemap style for the current theme */

import { setWorkerUrl } from "maplibre-gl"
import { useTheme } from "@/components/theme/theme-provider"

/* MapLibre looks for its worker next to its own module. The bundler moves that module, so give the URL of the emitted worker file. */
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href
)

/* OpenFreeMap serves OpenStreetMap tiles with no API key. The tile.openstreetmap.org policy does not allow app use. */
const MAP_STYLES = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
}

export function useMapStyle() {
  const { resolvedTheme } = useTheme()
  return resolvedTheme === "dark" ? MAP_STYLES.dark : MAP_STYLES.light
}
