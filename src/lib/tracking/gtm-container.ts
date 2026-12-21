/**
 * Container do GTM no formato de importação (`exportFormatVersion` 2).
 *
 * A estrutura é fixa: as tags de GA4, Google Ads, formulário, WhatsApp e Pixel
 * do padrão da agência, mais uma tag só para botão. O nome de cada botão não
 * entra aqui. Ele vem do Sanity e o acionador `^click_.+` já cobre.
 *
 * Os IDs de conta e de container são os do export de origem. Na importação o
 * GTM troca pelos do container de destino. O template do Pixel da comunidade
 * referencia esse container; reescrevê-lo quebraria a tag.
 */
import metaPixel from "./meta-pixel-template.json"

const CONTA = "6079312010"
const CONTAINER = "106094223"
const PUBLIC_ID = "GTM-MMXG7WK"

/** Acionadores nativos do GTM, os mesmos do export que já importa. */
const ACIONADOR_PAGINA = "2147479553"
const ACIONADOR_ADS = "2147479573"

const TRIGGER_WHATSAPP = "508"
const TRIGGER_FORMULARIO = "515"
const TRIGGER_BOTAO = "532"

const GA4_VAZIO = "G-PREENCHER"
const VAZIO = "PREENCHER"

const FORMATO_GA4 = /^G-[A-Z0-9]+$/
const FORMATO_ADS_ID = /^\d+$/
const FORMATO_ADS_LABEL = /^[A-Za-z0-9_-]+$/
const FORMATO_PIXEL = /^\d{15,16}$/

export type IdsCliente = {
  ga4?: string
  adsId?: string
  adsLabel?: string
  pixel?: string
}

export type IdsResolvidos = {
  ga4: string
  adsId: string
  adsLabel: string
  pixel: string
}

type Parametro = {
  type: string
  key: string
  value?: string
  list?: unknown[]
}

type Entidade = Record<string, unknown>

export function resolverIds(entrada: IdsCliente = {}): { ids: IdsResolvidos; erros: string[] } {
  const erros: string[] = []

  function campo(valor: string | undefined, vazio: string, formato: RegExp, mensagem: string) {
    const limpo = valor?.trim() ?? ""
    if (!limpo) return vazio
    if (!formato.test(limpo)) {
      erros.push(mensagem)
      return vazio
    }
    return limpo
  }

  return {
    ids: {
      ga4: campo(entrada.ga4, GA4_VAZIO, FORMATO_GA4, "GA4 ID no formato G-XXXX"),
      adsId: campo(entrada.adsId, VAZIO, FORMATO_ADS_ID, "Google Ads ID só com números"),
      adsLabel: campo(entrada.adsLabel, VAZIO, FORMATO_ADS_LABEL, "Google Ads Label só com letras, números, _ e -"),
      pixel: campo(entrada.pixel, VAZIO, FORMATO_PIXEL, "Meta Pixel ID com 15 ou 16 dígitos"),
    },
    erros,
  }
}

function texto(key: string, value: string): Parametro {
  return { type: "TEMPLATE", key, value }
}

function booleano(key: string, value: boolean): Parametro {
  return { type: "BOOLEAN", key, value: value ? "true" : "false" }
}

function parametroGa4(nome: string, variavel: string) {
  return {
    type: "MAP",
    map: [texto("parameter", nome), texto("parameterValue", variavel)],
  }
}

function tag(tagId: string, campos: Entidade): Entidade {
  return {
    accountId: CONTA,
    containerId: CONTAINER,
    tagId,
    ...campos,
    fingerprint: "0",
    tagFiringOption: "ONCE_PER_EVENT",
    monitoringMetadata: { type: "MAP" },
    consentSettings: { consentStatus: "NOT_SET" },
  }
}

function tagGa4(tagId: string, name: string, eventName: string, parametros: [string, string][], firing: string, blocking?: string) {
  return tag(tagId, {
    name,
    type: "gaawe",
    parameter: [
      booleano("sendEcommerceData", false),
      { type: "LIST", key: "eventSettingsTable", list: parametros.map(([nome, variavel]) => parametroGa4(nome, variavel)) },
      texto("eventName", eventName),
      texto("measurementIdOverride", "{{Cliente - GA4 ID}}"),
    ],
    firingTriggerId: [firing],
    ...(blocking ? { blockingTriggerId: [blocking] } : {}),
  })
}

function acionador(triggerId: string, name: string, filtro: string, valor: string): Entidade {
  const parameter = [texto("arg0", "{{_event}}"), texto("arg1", valor)]
  if (filtro === "MATCH_REGEX") parameter.unshift(booleano("negate", false))
  return {
    accountId: CONTA,
    containerId: CONTAINER,
    triggerId,
    name,
    type: "CUSTOM_EVENT",
    customEventFilter: [{ type: filtro, parameter }],
    fingerprint: "0",
  }
}

function variavelDados(variableId: string, nome: string): Entidade {
  return {
    accountId: CONTA,
    containerId: CONTAINER,
    variableId,
    name: `DLV - ${nome}`,
    type: "v",
    parameter: [
      { type: "INTEGER", key: "dataLayerVersion", value: "2" },
      booleano("setDefaultValue", false),
      texto("name", nome),
    ],
    fingerprint: "0",
  }
}

function variavelCliente(variableId: string, name: string, value: string): Entidade {
  return {
    accountId: CONTA,
    containerId: CONTAINER,
    variableId,
    name,
    type: "c",
    parameter: [texto("value", value)],
    fingerprint: "0",
    notes: "Trocar pelo ID deste cliente antes de publicar. PREENCHER = ainda não trocado.",
  }
}

const PARAMETROS_CONTEXTO: [string, string][] = [
  ["event_category", "{{DLV - event_category}}"],
  ["event_label", "{{DLV - event_label}}"],
  ["element_type", "{{DLV - element_type}}"],
  ["area", "{{DLV - area}}"],
  ["page_path", "{{DLV - page_path}}"],
]

const BUILT_INS: [string, string][] = [
  ["PAGE_URL", "Page URL"],
  ["PAGE_HOSTNAME", "Page Hostname"],
  ["PAGE_PATH", "Page Path"],
  ["REFERRER", "Referrer"],
  ["EVENT", "Event"],
  ["CLICK_ELEMENT", "Click Element"],
  ["CLICK_CLASSES", "Click Classes"],
  ["CLICK_ID", "Click ID"],
  ["CLICK_TARGET", "Click Target"],
  ["CLICK_URL", "Click URL"],
  ["CLICK_TEXT", "Click Text"],
  ["FORM_ELEMENT", "Form Element"],
  ["FORM_CLASSES", "Form Classes"],
  ["FORM_ID", "Form ID"],
  ["FORM_TARGET", "Form Target"],
  ["FORM_URL", "Form URL"],
  ["FORM_TEXT", "Form Text"],
  ["ERROR_MESSAGE", "Error Message"],
  ["ERROR_URL", "Error URL"],
  ["ERROR_LINE", "Error Line"],
  ["NEW_HISTORY_FRAGMENT", "New History Fragment"],
  ["OLD_HISTORY_FRAGMENT", "Old History Fragment"],
  ["NEW_HISTORY_STATE", "New History State"],
  ["OLD_HISTORY_STATE", "Old History State"],
  ["HISTORY_SOURCE", "History Source"],
  ["CONTAINER_VERSION", "Container Version"],
  ["DEBUG_MODE", "Debug Mode"],
  ["RANDOM_NUMBER", "Random Number"],
  ["CONTAINER_ID", "Container ID"],
  ["HTML_ID", "HTML ID"],
  ["ENVIRONMENT_NAME", "Environment Name"],
  ["VIDEO_PROVIDER", "Video Provider"],
  ["VIDEO_URL", "Video URL"],
  ["VIDEO_TITLE", "Video Title"],
  ["VIDEO_DURATION", "Video Duration"],
  ["VIDEO_PERCENT", "Video Percent"],
  ["VIDEO_VISIBLE", "Video Visible"],
  ["VIDEO_STATUS", "Video Status"],
  ["VIDEO_CURRENT_TIME", "Video Current Time"],
  ["SCROLL_DEPTH_THRESHOLD", "Scroll Depth Threshold"],
  ["SCROLL_DEPTH_UNITS", "Scroll Depth Units"],
  ["SCROLL_DEPTH_DIRECTION", "Scroll Direction"],
  ["ELEMENT_VISIBILITY_RATIO", "Percent Visible"],
  ["ELEMENT_VISIBILITY_TIME", "On-Screen Duration"],
  ["ANALYTICS_CLIENT_ID", "Analytics Client ID"],
  ["ANALYTICS_SESSION_ID", "Analytics Session ID"],
  ["ANALYTICS_SESSION_NUMBER", "Analytics Session Number"],
]

const PIXEL_BASE = [
  texto("pixelId", "{{Cliente - Meta Pixel ID}}"),
  texto("eventName", "standard"),
  booleano("enhancedEcommerce", false),
  booleano("useGA4Ecommerce", false),
  booleano("consent", true),
  booleano("optInMetaCAPI", false),
  booleano("dpoLDU", false),
  booleano("disableAutoConfig", true),
  booleano("disablePushState", false),
]

function tags(): Entidade[] {
  return [
    tag("501", {
      name: "GA4 - Config",
      type: "googtag",
      parameter: [texto("tagId", "{{Cliente - GA4 ID}}")],
      firingTriggerId: [ACIONADOR_PAGINA],
    }),
    tag("503", {
      name: "ADS - Vinculador de Conversão",
      type: "gclidw",
      parameter: [
        booleano("enableCrossDomain", false),
        booleano("enableUrlPassthrough", true),
        booleano("enableCookieOverrides", false),
      ],
      firingTriggerId: [ACIONADOR_ADS],
    }),
    tag("504", {
      name: "ADS - Config",
      type: "googtag",
      parameter: [texto("tagId", "AW-{{Cliente - Google Ads ID}}")],
      firingTriggerId: [ACIONADOR_ADS],
      setupTag: [{ tagName: "ADS - Vinculador de Conversão", stopOnSetupFailure: true }],
    }),
    tagGa4(
      "517",
      "GA4 - Envio Formulario",
      "envio_formulario",
      [["form_name", "{{DLV - form_name}}"], ...PARAMETROS_CONTEXTO],
      TRIGGER_FORMULARIO,
    ),
    tagGa4(
      "518",
      "GA4 - Click WhatsApp",
      "click_whatsapp",
      [
        ["event_category", "{{DLV - event_category}}"],
        ["element_type", "{{DLV - element_type}}"],
        ["area", "{{DLV - area}}"],
        ["page_path", "{{DLV - page_path}}"],
      ],
      TRIGGER_WHATSAPP,
    ),
    tagGa4("533", "GA4 - Click Botao", "{{Event}}", PARAMETROS_CONTEXTO, TRIGGER_BOTAO, TRIGGER_WHATSAPP),
    tag("519", {
      name: "Google Ads - User-Provided Data - Envio Formulario",
      type: "awud",
      parameter: [
        texto("userDataVariable", "{{UPD - Envio Formulario}}"),
        texto("conversionId", "{{Cliente - Google Ads ID}}"),
      ],
      firingTriggerId: [TRIGGER_FORMULARIO],
    }),
    tag("529", {
      name: "ADS - Envio de Formulário",
      type: "awct",
      parameter: [
        booleano("enableNewCustomerReporting", false),
        booleano("enableConversionLinker", true),
        booleano("enableProductReporting", false),
        texto("conversionValue", "0"),
        texto("orderId", "{{DLV - event_id}}"),
        booleano("enableShippingData", false),
        texto("conversionId", "{{Cliente - Google Ads ID}}"),
        texto("currencyCode", "BRL"),
        texto("conversionLabel", "{{Cliente - Google Ads Label}}"),
        booleano("rdp", false),
      ],
      firingTriggerId: [TRIGGER_FORMULARIO],
      setupTag: [{ tagName: "Google Ads - User-Provided Data - Envio Formulario" }],
    }),
    tag("530", {
      name: "Meta - Pixel Base",
      type: `cvt_${CONTAINER}_530`,
      parameter: [...PIXEL_BASE.slice(0, 2), texto("standardEventName", "PageView"), ...PIXEL_BASE.slice(2), booleano("advancedMatching", false)],
      firingTriggerId: [ACIONADOR_PAGINA],
    }),
    tag("531", {
      name: "Meta - Lead",
      type: `cvt_${CONTAINER}_530`,
      parameter: [
        ...PIXEL_BASE.slice(0, 2),
        texto("standardEventName", "Lead"),
        ...PIXEL_BASE.slice(2),
        booleano("advancedMatching", true),
        {
          type: "LIST",
          key: "advancedMatchingList",
          list: [
            { type: "MAP", map: [texto("name", "em"), texto("value", "{{DLV - user_data.email}}")] },
            { type: "MAP", map: [texto("name", "ph"), texto("value", "{{DLV - user_data.phone_number}}")] },
          ],
        },
        texto("eventId", "{{DLV - event_id}}"),
      ],
      firingTriggerId: [TRIGGER_FORMULARIO],
    }),
  ]
}

function variaveis(ids: IdsResolvidos): Entidade[] {
  const dados = [
    ["494", "form_name"],
    ["495", "event_category"],
    ["496", "page_path"],
    ["497", "user_data.email"],
    ["498", "user_data.phone_number"],
    ["507", "element_type"],
    ["511", "event_id"],
    ["514", "area"],
    ["516", "event_label"],
  ] as const

  return [
    ...dados.map(([id, nome]) => variavelDados(id, nome)),
    {
      accountId: CONTA,
      containerId: CONTAINER,
      variableId: "499",
      name: "UPD - Envio Formulario",
      type: "awec",
      parameter: [
        texto("mode", "MANUAL"),
        texto("phone_number", "{{DLV - user_data.phone_number}}"),
        texto("email", "{{DLV - user_data.email}}"),
      ],
      fingerprint: "0",
    },
    variavelCliente("517", "Cliente - GA4 ID", ids.ga4),
    variavelCliente("518", "Cliente - Google Ads ID", ids.adsId),
    variavelCliente("519", "Cliente - Google Ads Label", ids.adsLabel),
    variavelCliente("520", "Cliente - Meta Pixel ID", ids.pixel),
  ]
}

export function montarContainer(entrada: IdsCliente = {}) {
  const { ids, erros } = resolverIds(entrada)
  if (erros.length) throw new Error(erros.join("\n"))

  const caminho = `accounts/${CONTA}/containers/${CONTAINER}`

  return {
    exportFormatVersion: 2,
    exportTime: "2026-11-13 00:00:00",
    containerVersion: {
      path: `${caminho}/versions/0`,
      accountId: CONTA,
      containerId: CONTAINER,
      containerVersionId: "0",
      container: {
        path: caminho,
        accountId: CONTA,
        containerId: CONTAINER,
        name: "Site institucional - WEB",
        publicId: PUBLIC_ID,
        usageContext: ["WEB"],
        fingerprint: "0",
        tagManagerUrl: `https://tagmanager.google.com/#/container/${caminho}/workspaces`,
        features: {
          supportUserPermissions: true,
          supportEnvironments: true,
          supportWorkspaces: true,
          supportGtagConfigs: false,
          supportBuiltInVariables: true,
          supportClients: false,
          supportFolders: true,
          supportTags: true,
          supportTemplates: true,
          supportTriggers: true,
          supportVariables: true,
          supportVersions: true,
          supportZones: true,
          supportTransformations: false,
        },
        tagIds: [PUBLIC_ID],
      },
      tag: tags(),
      trigger: [
        acionador(TRIGGER_WHATSAPP, "CE - click_whatsapp", "EQUALS", "click_whatsapp"),
        acionador(TRIGGER_FORMULARIO, "CE - envio_formulario", "EQUALS", "envio_formulario"),
        acionador(TRIGGER_BOTAO, "CE - click_botao", "MATCH_REGEX", "^click_.+"),
      ],
      variable: variaveis(ids),
      builtInVariable: BUILT_INS.map(([type, name]) => ({
        accountId: CONTA,
        containerId: CONTAINER,
        type,
        name,
      })),
      customTemplate: [metaPixel],
      tagManagerUrl: `https://tagmanager.google.com/#/versions/${caminho}/versions/0`,
    },
  }
}

export function serializarContainer(container: ReturnType<typeof montarContainer>) {
  return `${JSON.stringify(container, null, 2)}\n`
}
