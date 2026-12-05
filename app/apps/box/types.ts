import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { FunctionReturnType } from "convex/server"

export type BoxSummary = FunctionReturnType<typeof api.boxes.list>[number]

export type BoxDetail = NonNullable<FunctionReturnType<typeof api.boxes.get>>

export type Item = FunctionReturnType<typeof api.boxItems.list>[number]

export type Tag = FunctionReturnType<typeof api.boxTags.list>[number]

export type PictureFile = BoxSummary["pictureFile"]

/* The middle panel shows every item, the items without a box, or the items of one box */
export type ItemScope = "all" | "unboxed" | Id<"boxes">
