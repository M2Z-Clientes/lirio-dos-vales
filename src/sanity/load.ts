import type { ClientPerspective, QueryParams } from "@sanity/client"
import { sanityClient } from "sanity:client"
import { segredo } from "@/lib/env"

function parsePerspective(raw: string | undefined): ClientPerspective | undefined {
  if (!raw) return undefined
  const decoded = decodeURIComponent(raw)
  if (decoded.startsWith("[")) {
    try {
      return JSON.parse(decoded) as ClientPerspective
    } catch {
      return undefined
    }
  }
  return decoded as ClientPerspective
}

/**
 * Única forma de ler conteúdo nas páginas. Fora da pré-visualização lê o
 * publicado. Com o cookie do Presentation, lê rascunhos e marca o texto com
 * stega para o clique-para-editar. `stega: false` força o publicado limpo
 * (SEO, JSON-LD, sitemap) mesmo com o cookie ligado.
 */
export async function loadQuery<T>({
  query,
  params,
  perspectiveCookie,
  stega = true,
}: {
  query: string
  params?: QueryParams
  perspectiveCookie?: string
  stega?: boolean
}): Promise<{ data: T }> {
  const draft = Boolean(perspectiveCookie) && stega
  const token = segredo("SANITY_API_READ_TOKEN")
  if (draft && !token) {
    throw new Error("SANITY_API_READ_TOKEN é obrigatório na pré-visualização.")
  }

  const perspective: ClientPerspective = draft ? (parsePerspective(perspectiveCookie) ?? "drafts") : "published"
  const { result } = await sanityClient.fetch<T>(query, params ?? {}, {
    filterResponse: false,
    perspective,
    resultSourceMap: draft ? "withKeyArraySelector" : false,
    stega: draft,
    // Rascunho autenticado não pode ir pelo CDN: o CDN ignora o token.
    useCdn: !draft,
    ...(draft ? { token } : {}),
  })

  return { data: result }
}
