import { api } from "@/convex/_generated/api"
import { FunctionReturnType } from "convex/server"

export type BoxSummary = FunctionReturnType<typeof api.boxes.list>[number]

export type BoxDetail = NonNullable<FunctionReturnType<typeof api.boxes.get>>

export type Item = BoxDetail["items"][number]

export type Tag = BoxDetail["tags"][number]

export type PictureFile = BoxSummary["pictureFile"]
