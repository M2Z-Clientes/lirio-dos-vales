import { defineMiddleware } from "astro:middleware"
import { validarSegredos } from "@/lib/env"
import {
  ATTR_MAX_AGE,
  classify,
  cookiesDeAtribuicao,
  urlComUtmDoMeta,
} from "@/lib/tracking/attribution"

const PULAR = /^\/(api|studio)(\/|$)/

let segredosOk = false

/**
 * Grava a atribuição como cookie HTTP (não document.cookie): o Safari corta
 * cookie escrito por JS em 7 dias, e a janela de conversão é maior que isso.
 * /studio fica de fora: editor não é visita.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  if (!segredosOk) {
    validarSegredos()
    segredosOk = true
  }

  const { pathname } = context.url
  if (PULAR.test(pathname) || pathname.includes(".")) return next()

  /*
   * Clique pago sem UTM: o GA4 não atribui a sessão a campanha pelo `fbclid`
   * (ele é do Meta), e a linha de `meta.cpc` no Ads aparece sem sessão e com
   * 0s. Um redirect único acrescenta a UTM canônica — é o que o GA4 entende
   * nativamente.
   *
   * Só GET: um POST com redirect perderia o corpo, e o `/api/lead` já está
   * fora por `PULAR`. O `headers` evita que um proxy ou CDN sirva o redirect
   * no lugar do conteúdo.
   */
  if (context.request.method === "GET") {
    const comUtm = urlComUtmDoMeta(context.url)
    if (comUtm) {
      return new Response(null, {
        status: 302,
        headers: { Location: comUtm, "Cache-Control": "no-store" },
      })
    }
  }

  const response = await next()
  const attr = classify(context.url, context.request.headers.get("referer") ?? "")
  const opts = { maxAge: ATTR_MAX_AGE, sameSite: "lax" as const, path: "/" }

  // A regra de first/last-touch mora em `cookiesDeAtribuicao` (com teste).
  for (const { nome, valor } of cookiesDeAtribuicao(attr, (n) => context.cookies.has(n))) {
    context.cookies.set(nome, valor, opts)
  }
  return response
})
