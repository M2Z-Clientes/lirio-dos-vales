import { expect, test } from "bun:test"
import { montarContainer, resolverIds, serializarContainer } from "./gtm-container"

test("sem IDs, as variáveis do cliente ficam em PREENCHER", () => {
  const { ids, erros } = resolverIds()
  expect(erros).toEqual([])
  expect(ids).toEqual({
    ga4: "G-PREENCHER",
    adsId: "PREENCHER",
    adsLabel: "PREENCHER",
    pixel: "PREENCHER",
  })
})

test("ID fora do formato não entra no container", () => {
  expect(resolverIds({ ga4: "UA-123" }).erros.length).toBeGreaterThan(0)
  expect(() => montarContainer({ pixel: "123" })).toThrow()
})

test("a tag de botão usa o nome do evento e ignora o WhatsApp", () => {
  const container = montarContainer()
  const botao = container.containerVersion.tag.find((tag) => tag.name === "GA4 - Click Botao")
  const acionador = container.containerVersion.trigger.find((trigger) => trigger.name === "CE - click_botao")
  expect(botao).toBeDefined()
  expect(JSON.stringify(botao)).toContain("{{Event}}")
  expect(botao?.blockingTriggerId).toEqual(["508"])
  expect(JSON.stringify(acionador)).toContain("^click_.+")
  expect(JSON.stringify(acionador)).toContain("MATCH_REGEX")
})

test("o arquivo do repositório é o que o gerador produz", async () => {
  const arquivo = await Bun.file(new URL("../../../gtm-container-base.json", import.meta.url)).text()
  expect(arquivo).toBe(serializarContainer(montarContainer()))
})
