import type { APIRoute } from "astro"
import { validatePreviewUrl } from "@sanity/preview-url-secret"
import { perspectiveCookieName } from "@sanity/preview-url-secret/constants"
import { sanityClient } from "sanity:client"
import { segredo } from "@/lib/env"

export const GET: APIRoute = async ({ request, cookies, redirect }) => {
  const token = segredo("SANITY_API_READ_TOKEN")
  if (!token) return new Response("SANITY_API_READ_TOKEN ausente", { status: 500 })

  const { isValid, redirectTo = "/", studioPreviewPerspective } = await validatePreviewUrl(
    sanityClient.withConfig({ token }),
    request.url,
  )
  if (!isValid) return new Response("Invalid secret", { status: 401 })

  // Safari descarta cookie de iframe entre origens sem Partitioned.
  const partitioned = request.headers.get("sec-fetch-dest") === "iframe" && request.headers.get("sec-fetch-site") === "cross-site"

  cookies.set(perspectiveCookieName, studioPreviewPerspective ?? "drafts", {
    httpOnly: false,
    sameSite: "none",
    secure: true,
    path: "/",
    partitioned,
  })

  return redirect(redirectTo, 307)
}
