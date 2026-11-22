import { api } from "@/convex/_generated/api"
import { FunctionReturnType } from "convex/server"

export type TripSummary = FunctionReturnType<typeof api.trips.list>[number]

export type TripDetail = NonNullable<FunctionReturnType<typeof api.trips.get>>

export type Day = TripDetail["days"][number]

export type Stop = Day["stops"][number]

export type Link = Stop["links"][number]

export type Stay = TripDetail["stays"][number]

export type TripLeg = NonNullable<TripDetail["arrival"]>
