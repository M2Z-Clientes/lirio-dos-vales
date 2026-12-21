import { expect, test } from "bun:test";
import { eventoDeBotaoValido, lugarDeBotao } from "./evento";

test("aceita um nome de botão no padrão do GA4", () => {
	expect(eventoDeBotaoValido("click_orcamento")).toBe(true);
	expect(eventoDeBotaoValido(`click_${"a".repeat(34)}`)).toBe(true);
});

test("recusa o evento reservado do WhatsApp e nomes fora do padrão", () => {
	expect(eventoDeBotaoValido("click_whatsapp")).toBe(false);
	expect(eventoDeBotaoValido("envio_formulario")).toBe(false);
	expect(eventoDeBotaoValido("Click_orcamento")).toBe(false);
	expect(eventoDeBotaoValido("click_")).toBe(false);
	expect(eventoDeBotaoValido(`click_${"a".repeat(35)}`)).toBe(false);
});

test("o lugar do botão é do componente e tem uma lista fechada", () => {
	// `element_type` no GA4. Um valor novo aqui é evento com segmentação nova;
	// por isso a lista vive no código e não no Sanity.
	expect(lugarDeBotao("secao")).toBe("secao");
	expect(lugarDeBotao("header")).toBe("header");
	expect(lugarDeBotao("inventado")).toBeNull();
});
