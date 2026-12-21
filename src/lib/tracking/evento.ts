/**
 * Nome de evento de botão. O editor grava o valor no Sanity; o GA4 recebe
 * esse mesmo texto. Formulário e WhatsApp não passam por aqui: os nomes
 * deles são fixos no dataLayer, porque o GTM marca conversão neles.
 *
 * O prefixo `click_` é o que o acionador do container reconhece. Sem ele,
 * o clique sobe no dataLayer e a tag do GA4 não dispara.
 */

export const EVENTO_FORMULARIO = "envio_formulario";
export const EVENTO_WHATSAPP = "click_whatsapp";

/** Onde o componente coloca o botão. O editor não escolhe isso. */
export const LUGARES_BOTAO = ["hero", "header", "secao", "pagina"] as const;
export type LugarBotao = (typeof LUGARES_BOTAO)[number];

/** 40 caracteres é o limite de nome de evento do GA4. `click_` ocupa 6. */
const EVENTO_BOTAO = /^click_[a-z0-9_]{1,34}$/;

export function eventoDeBotaoValido(nome: string): boolean {
	return EVENTO_BOTAO.test(nome) && nome !== EVENTO_WHATSAPP;
}

export function lugarDeBotao(valor: string): LugarBotao | null {
	return LUGARES_BOTAO.find((lugar) => lugar === valor) ?? null;
}
