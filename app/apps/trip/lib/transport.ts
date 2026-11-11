/* Label and icon of each transport mode */

import {
  BikeIcon,
  BusFrontIcon,
  CarIcon,
  FootprintsIcon,
  PlaneIcon,
  ShipIcon,
  TrainFrontIcon,
  type LucideIcon,
} from "lucide-react"
import type { Transport } from "@/types/trip"

export const TRANSPORT_INFO: Record<
  Transport,
  { label: string; icon: LucideIcon }
> = {
  walk: { label: "Walk", icon: FootprintsIcon },
  motorbike: { label: "Motorbike", icon: BikeIcon },
  car: { label: "Car", icon: CarIcon },
  bus: { label: "Bus", icon: BusFrontIcon },
  train: { label: "Train", icon: TrainFrontIcon },
  boat: { label: "Boat", icon: ShipIcon },
  plane: { label: "Plane", icon: PlaneIcon },
}
