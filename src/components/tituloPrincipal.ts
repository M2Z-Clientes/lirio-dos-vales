/**
 * Qual seção vira o `<h1>` da página.
 *
 * A regra é "a primeira seção que tem título", não "o primeiro bloco": uma
 * página que abre com outro bloco de título e só depois tem o Destaque ficava
 * sem `<h1>` nenhum. Isso custa SEO (página sem assunto) e acessibilidade
 * (leitor de tela sem âncora).
 *
 * A lista abaixo é a única fonte: bloco com `heading` renderizável precisa
 * estar nela. Bloco novo com título → adicione aqui, senão ele nunca vira h1.
 */

/** Blocos em que `heading` vira o título da seção. */
export const BLOCOS_COM_TITULO = new Set([
	"hero",
	"textImage",
	"cardGrid",
	"featureGrid",
	"cta",
	"gallery",
	"logoCloud",
	"testimonials",
	"formSection",
	"contactInfo",
]);

type SecaoComTitulo = { _type: string; heading?: string | null };

export function secaoTemTitulo(secao: SecaoComTitulo): boolean {
	return BLOCOS_COM_TITULO.has(secao._type) && Boolean(secao.heading?.trim());
}

/** Índice da primeira seção que tem um título renderizável, ou -1. */
export function indiceDoTitulo(secoes: readonly SecaoComTitulo[]): number {
	return secoes.findIndex(secaoTemTitulo);
}
