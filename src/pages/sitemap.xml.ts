import type { APIRoute } from "astro"
import { urlAbsoluta } from "@/lib/env"
import { loadQuery } from "@/sanity/load"
import { SITEMAP_QUERY } from "@/sanity/queries"
import { hrefFor } from "@/sanity/routes"
import type { SITEMAP_QUERY_RESULT } from "@/sanity/types"

/** Tudo que é publicado e não está marcado "não indexar" no SEO do documento. */
export const GET: APIRoute = async ({ url: pedido }) => {
  const { data } = await loadQuery<SITEMAP_QUERY_RESULT>({ query: SITEMAP_QUERY, stega: false })
  const urls = [...data.singletons, ...data.documents].flatMap((doc) => {
    const href = hrefFor(doc)
    if (!href) return []
    const lastmod = doc._updatedAt ? `<lastmod>${doc._updatedAt}</lastmod>` : ""
    return [`  <url><loc>${urlAbsoluta(href, pedido.origin)}</loc>${lastmod}</url>`]
  })
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
  return new Response(xml, { headers: { "Content-Type": "application/xml" } })
}
