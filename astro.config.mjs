import node from "@astrojs/node";
import react from "@astrojs/react";
import sanity from "@sanity/astro";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { loadEnv } from "vite";

// O config roda antes do Vite injetar PUBLIC_*. Sem isso, projectId chega vazio.
//
// Só `PUBLIC_*` entra em `Bun.env`. Copiar o `.env.local` inteiro fazia o Vite
// inlinar segredos (GHL_TOKEN, SANITY_API_READ_TOKEN) no `dist/`: o token ia
// gravado na imagem e nunca mais era lido da execução. Segredo fica de fora
// daqui e é lido em runtime por `src/lib/segredos.ts`.
//
// **`process.cwd()`, não `import.meta.dir`.** No `bun run dev` o Astro carrega
// este arquivo pelo *module runner* do Vite, onde `import.meta.dir` (e
// `import.meta.url`) chegam `undefined`. O `loadEnv` repassa a raiz para
// `path.join`, que estoura com
// `The "paths[0]" property must be of type string, got undefined` — num clone
// novo o projeto nem subia. O `cwd` é a raiz do projeto nos dois modos (é de lá
// que o Astro lê o config) e não depende do loader.
const raiz = process.cwd();
const arquivo = loadEnv(Bun.env.NODE_ENV ?? "development", raiz, "");
for (const [chave, valor] of Object.entries(arquivo)) {
	if (!chave.startsWith("PUBLIC_")) continue;
	if (Bun.env[chave] === undefined) Bun.env[chave] = valor;
}

const { apiVersion, dataset, projectId } = await import("./src/sanity/env.ts");

/** Studio embutido na mesma origem do site. O Presentation abre /studio. */
const STUDIO_BASE_PATH = "/studio";

/**
 * Gera `public/tracking.js` a partir de `src/tracking.ts`, no início do build.
 *
 * O listener de clique não é ilha: é DOM puro, servido como script clássico
 * `defer` (ver `DeferredScript.astro`). Gerar no build, dentro do próprio
 	 * `astro build` (`buildStart` é async e o Astro espera), evita um passo extra
 	 * esquecido no deploy. O arquivo é commitado para o `dev` também servi-lo.
 	 *
 	 * Caminhos por `process.cwd()`, não `import.meta.url`: dentro do module runner
 	 * do Vite (o `bun run dev`) esse valor é `undefined` e o `new URL` estoura.
 	 */
 	const trackingPlugin = () => ({
 		name: "tracking",
 		apply: "build",
 		async buildStart() {
 			const raizDoProjeto = process.cwd();
 			const { success, logs } = await Bun.build({
 				entrypoints: [`${raizDoProjeto}/src/tracking.ts`],
 				outdir: `${raizDoProjeto}/public`,
			naming: "tracking.js",
			target: "browser",
			format: "iife",
			minify: true,
		});
		if (!success) {
			for (const log of logs) console.error(log);
			throw new Error("Falha ao gerar public/tracking.js");
		}
	},
});

export default defineConfig({
	output: "server",
	// O site não usa sessão do Astro. Sem isso o adapter grava em disco na subida.
	session: false,
	adapter: node({ mode: "standalone" }),
	integrations: [
		sanity({
			projectId,
			dataset,
			apiVersion,
			useCdn: true,
			studioBasePath: STUDIO_BASE_PATH,
			stega: { studioUrl: STUDIO_BASE_PATH },
		}),
		react(),
	],
	vite: {
		plugins: [trackingPlugin(), tailwindcss()],
		resolve: {
			alias: {
				"@": `${process.cwd()}/src`,
			},
		},
	},
});
