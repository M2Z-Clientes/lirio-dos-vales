import { describe, expect, test } from "bun:test";

/**
 * O projeto tem de subir num clone novo, **sem `.env.local`**.
 *
 * Dois defeitos já chegaram aqui por falta deste teste:
 *
 * 1. `astro.config.mjs` usava `import.meta.dir` para achar a raiz do `loadEnv`.
 *    Em `bun run dev` o Astro carrega o config pelo *module runner* do Vite, onde
 *    `import.meta.dir` e `import.meta.url` vêm `undefined`; o `loadEnv` repassa a
 *    raiz para `path.join` e o projeto morria com
 *    `The "paths[0]" property must be of type string, got undefined`.
 * 2. `PUBLIC_SITE_URL` e `PUBLIC_META_PIXEL_ID` eram obrigatórios no build, então
 *    ninguém rodava `bun dev` sem preencher o `.env` inteiro.
 *
 * O teste roda o config de verdade num processo Bun novo, sem as variáveis — que
 * é exatamente a condição do clone.
 */

const RAIZ = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

describe("clone novo, sem .env", () => {
	test("o astro.config não depende de import.meta.dir/url", async () => {
		// `import.meta.*` no config é o que quebrava no module runner. Se voltar,
		// falha aqui antes de chegar em qualquer máquina.
		const config = await Bun.file(`${RAIZ}/astro.config.mjs`).text();
		// Menções em comentário são a explicação do porquê; o que não pode existir é
		// o uso no código.
		const codigo = config
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.split("\n")
			.filter((linha) => !linha.trim().startsWith("//"))
			.join("\n");
		expect(codigo).not.toMatch(/import\.meta\.(dir|url)/);
		// A raiz do `loadEnv` tem de vir de algo que exista nos dois modos.
		expect(codigo).toContain("process.cwd()");
	});

	test("o config carrega sem PUBLIC_SITE_URL e sem PUBLIC_META_PIXEL_ID", async () => {
		const proc = Bun.spawn({
			cmd: ["bun", "-e", 'await import("./astro.config.mjs"); console.log("ok")'],
			cwd: RAIZ,
			env: {
				...process.env,
				// O mínimo para o Sanity: é o único obrigatório que sobrou.
				PUBLIC_SANITY_PROJECT_ID: "teste",
				PUBLIC_SANITY_DATASET: "teste",
				PUBLIC_SITE_URL: "",
				PUBLIC_GTM_ID: "",
				PUBLIC_META_PIXEL_ID: "",
			},
			stdout: "pipe",
			stderr: "pipe",
		});
		const saida = await new Response(proc.stdout).text();
		const erro = await new Response(proc.stderr).text();
		await proc.exited;

		expect(`${saida}${erro}`).not.toContain("paths[0]");
		expect(`${saida}${erro}`).not.toContain("Variaveis");
		expect(saida.trim()).toBe("ok");
	});
});

describe("variáveis públicas", () => {
	test("SITE_URL e PIXEL são opcionais; o Sanity não é", async () => {
		const env = await Bun.file(`${RAIZ}/src/lib/env.ts`).text();
		// O Pixel é configurado na ferramenta Container GTM, não em variável.
		expect(env).not.toContain("PUBLIC_META_PIXEL_ID");
		// A URL passou a ser opcional (o canonical cai na origem da requisição).
		expect(env).toMatch(/PUBLIC_SITE_URL:[\s\S]{0,200}?\.optional\(\)/);
	});
});
