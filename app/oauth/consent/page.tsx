/* OAuth consent page where the user lets an AI agent access their trips */

import type { Metadata } from "next"
import ConsentScreen from "./consent-screen"

export const metadata: Metadata = { title: "Connect an app · React Lab" }

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { request } = await searchParams
  return (
    <ConsentScreen requestKey={typeof request === "string" ? request : null} />
  )
}
