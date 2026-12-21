import { z } from "zod";

/**
 * Configuração pública do Sanity. O Studio roda no navegador, então estes
 * valores são PUBLIC_ — o Astro só expõe ao client o que tem esse prefixo.
 *
 * Validada no build: projeto errado = Studio e site lendo o conteúdo de outro cliente.
 */
function publico(
	nome: "PUBLIC_SANITY_PROJECT_ID" | "PUBLIC_SANITY_DATASET",
): string | undefined {
	// `astro.config` importa este módulo fora do Vite: o ambiente não existe lá.
	const doBuild = import.meta.env?.[nome];
	if (typeof doBuild === "string" && doBuild) return doBuild;
	// O `schema extract` sobe este módulo com o binário do Node, onde `Bun` não existe.
	const ambiente = typeof Bun === "undefined" ? process.env : Bun.env;
	return ambiente[nome];
}

const resultado = z
	.object({
		projectId: z
			.string()
			.regex(/^[a-z0-9]+$/, "id do projeto no sanity.io/manage"),
		dataset: z
			.string()
			.regex(/^[a-z0-9_-]+$/, "nome do dataset (ex.: production)"),
	})
	.safeParse({
		projectId: publico("PUBLIC_SANITY_PROJECT_ID"),
		dataset: publico("PUBLIC_SANITY_DATASET"),
	});

if (!resultado.success) {
	// O nome exato da variável na mensagem: `projectId` -> `PUBLIC_SANITY_PROJECT_ID`.
	// Antes saía `PUBLIC_SANITY_PROJECTID`, e quem clonava o repo não achava a
	// variável para preencher.
	const NOMES = {
		projectId: "PUBLIC_SANITY_PROJECT_ID",
		dataset: "PUBLIC_SANITY_DATASET",
	} as const;
	const faltando = resultado.error.issues.map(
		(i) => `  ${NOMES[i.path[0] as keyof typeof NOMES] ?? String(i.path[0])}: ${i.message}`,
	);
	throw new Error(
		`Variaveis do Sanity invalidas:\n${faltando.join("\n")}\n\n` +
			"Copie o .env.example para .env.local e preencha com os dados do projeto " +
			"(sanity.io/manage). Sem projeto do Sanity o site não tem conteúdo.",
	);
}

export const { projectId, dataset } = resultado.data;

/** Data fixa: o Sanity congela o comportamento da API nesta versão. */
export const apiVersion = "2026-11-01";
