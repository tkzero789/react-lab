/* Link kinds that come from the host name, so the user does not pick a kind */

import {
  BedDoubleIcon,
  GlobeIcon,
  MailIcon,
  MapIcon,
  TicketIcon,
  VideoIcon,
  type LucideIcon,
} from "lucide-react"
import { hostOf } from "@/lib/url"
import type { Infer } from "convex/values"
import type { linkInput } from "@/convex/schema"

export type Link = Infer<typeof linkInput>

type LinkKind = "video" | "stay" | "ticket" | "map" | "mail" | "web"

/* A static map, so a component reads the icon without creating a component in render */
export const LINK_ICONS: Record<LinkKind, LucideIcon> = {
  video: VideoIcon,
  stay: BedDoubleIcon,
  ticket: TicketIcon,
  map: MapIcon,
  mail: MailIcon,
  web: GlobeIcon,
}

const KINDS: { kind: LinkKind; hosts: string[] }[] = [
  {
    kind: "video",
    hosts: ["youtube.com", "youtu.be", "tiktok.com", "vimeo.com"],
  },
  {
    kind: "stay",
    hosts: ["booking.com", "agoda.com", "airbnb.com", "hotels.com"],
  },
  {
    kind: "ticket",
    hosts: [
      "klook.com",
      "traveloka.com",
      "trip.com",
      "12go.asia",
      "vexere.com",
      "vietnamairlines.com",
      "vietjetair.com",
      "dsvn.vn",
    ],
  },
  { kind: "map", hosts: ["maps.app.goo.gl", "goo.gl", "maps.google.com"] },
  { kind: "mail", hosts: ["mail.google.com", "outlook.live.com"] },
]

function matches(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`)
}

export function linkKind(url: string): LinkKind {
  const host = hostOf(url)
  if (host.startsWith("google.") && url.includes("/maps")) return "map"
  return (
    KINDS.find((item) => item.hosts.some((domain) => matches(host, domain)))
      ?.kind ?? "web"
  )
}

export function linkLabel(link: Link) {
  return link.label || hostOf(link.url)
}
