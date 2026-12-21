/**
 * Contrato de eventos — o mesmo em TODO cliente.
 *
 * Nomes em portugues, os mesmos em todos os projetos da agencia. No GTM, cada
 * um vira um acionador de "evento personalizado" com uma tag nativa "Evento
 * do GA4", e la a conversao e marcada como evento principal.
 *
 * O GA4 tem nomes recomendados equivalentes (`generate_lead`, `contact`) que
 * populam os relatorios nativos sem configuracao. A agencia escolheu os nomes
 * proprios mesmo assim (2026-09-23), porque sao os que os containers dos
 * clientes ja usam — adotar os recomendados obrigaria a refazer acionador em
 * cada conta e abriria uma janela sem conversao em cada deploy.
 *
 * Os parametros sao os que o container-base do GTM le (`event_category`,
 * `event_label`, `element_type`, `area`). Parametro renomeado aqui chega vazio
 * no GA4 de todos os clientes, sem erro nenhum.
 *
 * Nenhuma tag HTML personalizada, em nenhum cliente — e onde a configuracao
 * diverge entre projetos.
 *
 * O dev nunca chama `dataLayer.push` direto: usa as funcoes abaixo. Trocar um
 * nome de evento de conversao passa a ser uma linha aqui, nao uma cacada por
 * trinta repos. O nome do clique de botao nao mora aqui: vem do Sanity e so
 * dispara se passar em `eventoDeBotaoValido`.
 */

import { eventoDeBotaoValido, lugarDeBotao } from "./evento"

type DL = Record<string, unknown>

/** Primeiro trecho do caminho ("/" = "home"). Separa as areas do site no GA4. */
function area(): string {
  return location.pathname.split("/")[1] || "home"
}

function push(payload: DL) {
  const w = window as unknown as { dataLayer?: DL[] }
  w.dataLayer ??= []
  w.dataLayer.push({
    area: area(),
    page_path: location.pathname,
    page_location: location.href,
    ...payload,
  })
}

/**
 * Homologacao: `?mode=debug` ou o Preview do GTM (`gtm_debug`) liberam o
 * reteste da conversao durante a sessao da aba. O `gtm_debug` so vem na
 * primeira pagina do Preview, por isso a marca e gravada ja na carga.
 */
function debugAtivo(): boolean {
  if (typeof window === "undefined") return false
  const q = new URLSearchParams(location.search)
  try {
    if (q.get("mode") === "debug" || q.has("gtm_debug")) sessionStorage.setItem("cat_debug", "1")
    return sessionStorage.getItem("cat_debug") === "1"
  } catch {
    return q.get("mode") === "debug" || q.has("gtm_debug")
  }
}
debugAtivo()

/**
 * Conversao de formulario — uma vez por visitante, por `form_name`.
 * Sem essa trava, quem envia duas vezes gera duas conversoes no GA4 e no
 * Google Ads. Para retestar em homologacao: Preview do GTM ou `?mode=debug`.
 */
export function trackFormSubmit(formName: string, eventId: string, userData?: DL) {
  const key = `cat_conv:${formName}`
  try {
    if (debugAtivo()) {
      localStorage.removeItem(key)
    } else {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, "1")
    }
  } catch {
    // localStorage bloqueado (modo restrito): dispara mesmo assim.
    // Perder uma conversao e pior que contar duas.
  }
  push({
    event: "envio_formulario",
    form_name: formName,
    event_category: "form_submit",
    event_label: formName,
    element_type: "form",
    event_id: eventId, // Event ID da tag do Pixel no GTM e ID da transacao do Google Ads
    ...(userData ? { user_data: userData } : {}),
  })
}

/**
 * Abriu o WhatsApp (wa.me). `elementType` diz de onde: o container segmenta
 * por ele, e o WhatsApp de depois do formulario nao e o mesmo de um link solto.
 * Botao flutuante que so leva a outra pagina nao e evento — nao chamar aqui.
 */
export const trackWhatsAppDirect = (elementType = "whatsapp_link") =>
  push({ event: "click_whatsapp", event_category: "whatsapp", element_type: elementType })

/**
 * Clique num botao de destaque. `eventName` e o que o editor gravou no link.
 * Nome invalido ou reservado nao dispara: o GTM nao teria tag para ele, e
 * `click_whatsapp` nao pode sair por este caminho.
 */
export function trackClick(eventName: string, elementType: string) {
  const lugar = lugarDeBotao(elementType)
  if (!lugar || !eventoDeBotaoValido(eventName)) return
  push({
    event: eventName,
    event_category: "cta",
    event_label: eventName,
    element_type: lugar,
  })
}

/**
 * E-mail e telefone no formato que Google e Meta cruzam: e-mail minusculo,
 * telefone com +55. Telefone cru, como "(41) 99999-0000", cruza pior nos dois.
 */
export function userDataDe(email?: string | null, phone?: string | null): DL | undefined {
  const out: { email?: string; phone_number?: string } = {}
  const mail = email?.trim().toLowerCase()
  if (mail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) out.email = mail

  const digits = phone?.replace(/\D/g, "") ?? ""
  if (digits.length === 10 || digits.length === 11) out.phone_number = `+55${digits}`
  else if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    out.phone_number = `+${digits}`
  }

  return Object.keys(out).length ? out : undefined
}
