import type { AstroCookies } from "astro"
import { perspectiveCookieName } from "@sanity/preview-url-secret/constants"

/** Cookie que o Presentation grava. Sem ele, a página lê só o publicado. */
export function draftOf(cookies: AstroCookies) {
  return { perspectiveCookie: cookies.get(perspectiveCookieName)?.value }
}
