/* Public page that presents a shared trip to anyone with the link */

import type { Metadata } from "next"
import SharedTrip from "./shared-trip"

/* The token in the URL gives access, so search engines must not list the page and other sites must not get the URL */
export const metadata: Metadata = {
  title: "Shared trip · React Lab",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function SharedTripPage(
  props: PageProps<"/share/trip/[token]">
) {
  const { token } = await props.params
  return <SharedTrip token={token} />
}
