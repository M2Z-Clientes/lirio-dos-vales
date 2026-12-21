import type { APIRoute } from "astro";
import { env } from "@/lib/env";
import { ghlAtivo } from "@/lib/segredos";

/**
 * Estado das integrações externas, para o Studio exibir.
 *
 * **Por que um endpoint, e não um script na página do Studio:**
 * o `@sanity/astro` injeta a rota `/studio/[...params]` e, em `dev`, ela vence
 * qualquer página nossa do mesmo caminho. Um script injetado por nós nunca
 * aparecia em `bun dev` — o Studio caía no padrão "tudo configurado".
 *
 * Aqui o dado vem de uma URL separada, que existe nos dois modos:
 *
 * - `ghl`: segredo, lido em **execução** (`GHL_TOKEN` + `GHL_LOCATION_ID`);
 * - `gtm`: `PUBLIC_GTM_ID`, que é do **build** (o ID entra no HTML no build).
 *
 * Só booleanos, nenhum valor de configuração: o endpoint é público, como o
 * `/api/health`, e não pode virar oráculo de segredo.
 */
export const GET: APIRoute = () =>
	Response.json(
		{
			ghl: ghlAtivo(),
			gtm: Boolean(env.PUBLIC_GTM_ID?.trim()),
		},
		{ headers: { "cache-control": "no-store" } },
	);
