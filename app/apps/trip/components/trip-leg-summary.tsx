/* Read-only row for the trip arrival or departure */

import { PlaneLandingIcon, PlaneTakeoffIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { LinkList } from "../../components/links-field"
import { formatDay } from "../lib/dates"
import { TRANSPORT_INFO } from "../lib/transport"
import type { TripLeg } from "../types"

const COPY = {
  arrival: { title: "Arrival", icon: PlaneLandingIcon },
  departure: { title: "Departure", icon: PlaneTakeoffIcon },
}

type Props = {
  kind: "arrival" | "departure"
  leg: TripLeg
  /* The slide lines the row up with the day rows, which have a wider label column */
  variant?: "panel" | "slide"
  className?: string
}

export default function TripLegSummary({
  kind,
  leg,
  variant = "panel",
  className,
}: Props) {
  const { title, icon: KindIcon } = COPY[kind]
  const transport = leg.transport ? TRANSPORT_INFO[leg.transport] : null
  const Icon = transport?.icon ?? KindIcon
  const details = [
    transport?.label,
    leg.date ? formatDay(leg.date) : null,
    leg.time,
  ].filter(Boolean)

  return (
    <div className={cn("flex items-start gap-3", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center",
          variant === "slide" ? "h-6 w-14" : "h-5"
        )}
      >
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p>
          <span className="font-medium">{title}</span>
          {details.length > 0 ? (
            <span className="text-muted-foreground">
              {" · "}
              {details.join(" · ")}
            </span>
          ) : null}
        </p>
        <LinkList links={leg.links} />
      </div>
    </div>
  )
}
