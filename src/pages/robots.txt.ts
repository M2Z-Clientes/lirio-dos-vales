import type { APIRoute } from "astro"
import { urlAbsoluta } from "@/lib/env"

export const GET: APIRoute = ({ url: pedido }) => {
  const body = `User-agent: *\nAllow: /\nDisallow: /studio\nDisallow: /api/\n\nSitemap: ${urlAbsoluta("/sitemap.xml", pedido.origin)}\n`
  return new Response(body, { headers: { "Content-Type": "text/plain" } })
}
