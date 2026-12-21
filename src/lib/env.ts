import { z } from "zod";

export { segredo, validarSegredos } from "./segredos";

import { segredo } from "./segredos";

/**
 * Variáveis são gravadas no JavaScript no `astro build`. IDs de cliente
 * (`GHL_*`) não têm prefixo `PUBLIC_` porque o navegador nunca precisa deles:
 * o envio sai todo do servidor. Mas são validados aqui pelo mesmo motivo que
 * os públicos — ID errado = lead de um cliente caindo na conta de outro, e o
 * build tem que quebrar antes do deploy.
 *
 * `GHL_CF_*` **não** estão aqui: são keys de campo personalizado lidas em
 * execução por `tracking/ghl-config.ts`, pelo mesmo motivo dos ids de conta —
 * no container elas vêm do ambiente, e compiladas ficariam presas na imagem.
 * Antes ficavam neste arquivo, e o container subia sem elas: o valor do
 * formulário chegava vazio no GoHighLevel, sem erro.
 *
 * `GHL_LOCATION_ID` e `GHL_PIPELINE_ID` **não** estão aqui: são por cliente e
 * mudam sem código, então são lidos em runtime (`segredos.ts`), como o token.
 * Compilados, ficariam presos na imagem e no `dist/`.
 *
 * Segredos (GHL_TOKEN, GHL_LOCATION_ID, GHL_PIPELINE_ID,
 * SANITY_API_READ_TOKEN) são lidos de `Bun.env` na execução, com acesso
 * dinâmico. Não passam pela injeção do Vite, senão o valor seria gravado no
 * bundle. No container eles existem só em runtime, nunca no build.
 *
 * ATENÇÃO ao comentar este arquivo: não escreva a expressão de ambiente do
 * Vite sozinha, sem uma propriedade depois. O Astro procura essa expressão com
 * regex **no texto cru**, comentários inclusive, e ao encontrá-la injeta o
 * objeto inteiro — com os segredos do processo — no módulo. Foi assim que o
 * token vazou para o `dist/`. Escreva sempre com uma chave depois, ou por
 * extenso ("o objeto de ambiente do Vite").
 */

/** Id de location/pipeline: alfanumérico, sem pontuação. */
const ID_GHL = /^[A-Za-z0-9]+$/;

/** Campo ausente e campo vazio são a mesma coisa aqui: a variável não foi preenchida. */
function vazioComoUndefined<T>(valor: T): T | undefined {
	return typeof valor === "string" && valor.trim() === "" ? undefined : valor;
}

const publico = z
	.object({
		// **Opcional**: sem URL o site sobe e serve normalmente; o sitemap, o
		// robots e o `canonical` caem no próprio host da requisição (ver
		// `src/sanity/metadata.ts`). Num clone novo, ninguém precisa preencher
		// nada para rodar `bun dev`.
		PUBLIC_SITE_URL: z
			.string()
			.url("precisa ser uma URL completa, com https://")
			.optional(),
		// **Opcional**: sem container o site funciona, só não mede nada. O build não
		// quebra — a página Integrações do Studio avisa que nada está sendo medido.
		// Se vier preenchido, tem de ser um ID válido: `GTM-XXX` errado é pior que
		// nenhum, porque o container não carrega e ninguém percebe.
		PUBLIC_GTM_ID: z
			.string()
			.regex(/^GTM-[A-Z0-9]+$/, "formato GTM-XXXXXXX")
			.optional(),
	})
	.safeParse({
		PUBLIC_SITE_URL: vazioComoUndefined(import.meta.env.PUBLIC_SITE_URL),
		PUBLIC_GTM_ID: vazioComoUndefined(import.meta.env.PUBLIC_GTM_ID),
	});

if (!publico.success) {
	const faltando = publico.error.issues.map(
		(i) => `  ${i.path.join(".")}: ${i.message}`,
	);
	throw new Error(`Variaveis de ambiente invalidas:\n${faltando.join("\n")}`);
}

export const env = publico.data;

/**
 * URL absoluta de um caminho do site, para sitemap, robots e `canonical`.
 *
 * `PUBLIC_SITE_URL` é **opcional** (clone novo sobe sem `.env`), mas esses três
 * precisam de endereço absoluto. Sem a variável, cai na origem da requisição:
 * é o endereço real por onde o site está sendo servido, então `canonical` e
 * `sitemap` continuam corretos nele — em produção o domínio do cliente seria a
 * origem de qualquer jeito.
 *
 * Com a variável preenchida ela manda, que é o caso de produção atrás de proxy
 * ou domínio canônico diferente do que atende a requisição.
 */
export function urlAbsoluta(caminho: string, origem: URL | string): string {
	const base = env.PUBLIC_SITE_URL ?? String(origem);
	return new URL(caminho, base).href;
}

const ghl = z
	.object({
		GHL_PIPELINE_STAGE_ID: z
			.string()
			.regex(ID_GHL, "id da etapa no GHL")
			.optional(),
	})
	.safeParse({
		GHL_PIPELINE_STAGE_ID: vazioComoUndefined(
			import.meta.env.GHL_PIPELINE_STAGE_ID,
		),
	});

if (!ghl.success) {
	const faltando = ghl.error.issues.map(
		(i) => `  ${i.path.join(".")}: ${i.message}`,
	);
	throw new Error(
		`Variaveis do GoHighLevel invalidas:\n${faltando.join("\n")}`,
	);
}

export const ghlEnv = ghl.data;

/**
 * Ids de conta lidos em **runtime**, não no build.
 *
 * `validarSegredos()` (chamado no boot) garante os obrigatórios; o `?? ""` é só
 * para o tipo. **`pipelineId` pode vir vazio**: sem ele nenhuma oportunidade é
 * aberta, e o lead segue como contato.
 */
export const ghlRuntime = {
	locationId: segredo("GHL_LOCATION_ID") ?? "",
	pipelineId: segredo("GHL_PIPELINE_ID") ?? "",
};

/**
 * Keys de campo personalizado do contato (formulário, origem, mídia, UTM).
 *
 * Lidas em **execução** (`tracking/ghl-config.ts`), não no build: o container
 * recebe as do cliente como variável de ambiente, e uma key faltando não pode
 * depender de rebuild para aparecer.
 */
export { cfGhl } from "./tracking/ghl-config";
