/* Data credits for the OpenFreeMap basemap. The OpenStreetMap license requires visible attribution. */

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export default function MapAttribution({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "absolute bottom-2 left-2 flex gap-1.5 rounded-xs bg-background px-1.5 py-0.5 text-xs text-muted-foreground",
        className
      )}
    >
      <Credit href="https://openfreemap.org">OpenFreeMap</Credit>
      <Credit href="https://www.openmaptiles.org">© OpenMapTiles</Credit>
      <Credit href="https://www.openstreetmap.org/copyright">
        © OpenStreetMap
      </Credit>
    </div>
  )
}

function Credit({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="hover:text-foreground active:text-foreground"
    >
      {children}
    </a>
  )
}
