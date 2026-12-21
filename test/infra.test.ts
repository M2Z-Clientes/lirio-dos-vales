/**
 * Travas de infraestrutura da imagem e dos estáticos.
 *
 * Dois sintomas silenciosos que este arquivo impede:
 *
 * - **Cache**: `/fonts`, `/logo` e `/tracking.js` saíam com `max-age=0`, porque
 *   o adapter só marca `/_astro/*`. É o item "Use efficient cache lifetimes"
 *   do PageSpeed, e não aparece em teste de página.
 * - **Boot**: o runner do Dockerfile copia arquivo por arquivo, não o `src/`
 *   inteiro. Um import novo no `boot.ts` sem `COPY` correspondente sobe o
 *   container e o mata com `Cannot find module` — o build não pega.
 *
 * Roda junto com `bun test`.
 */
import { expect, test } from "bun:test";
import { CACHE, ehEstaticoComCache, PREFIXOS } from "@/lib/estaticos";

const RAIZ = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

// --- cache dos estáticos ----------------------------------------------------

test("os prefixos do build e de public/ ganham cache longo", () => {
	// `/_astro` é o bundle; os outros três vêm de `public/`.
	for (const prefixo of ["/_astro/", "/fonts/", "/logo/", "/tracking.js"]) {
		expect(PREFIXOS as readonly string[]).toContain(prefixo);
		expect(ehEstaticoComCache(`${prefixo}arquivo`)).toBe(true);
	}
});

test("a query string não atrapalha o cache", () => {
	// O PageSpeed versiona por `?v=2`; o caminho é o que importa.
	expect(ehEstaticoComCache("/logo/logo.svg?v=2")).toBe(true);
	expect(ehEstaticoComCache("/fonts/dm-sans-latin.woff2#x")).toBe(true);
});

test("página e API nunca ganham cache imutável", () => {
	expect(ehEstaticoComCache("/")).toBe(false);
	expect(ehEstaticoComCache("/sobre")).toBe(false);
	expect(ehEstaticoComCache("/api/lead")).toBe(false);
	expect(ehEstaticoComCache(undefined)).toBe(false);
});

test("o cache é de 1 ano e imutável", () => {
	expect(CACHE).toContain("max-age=31536000");
	expect(CACHE).toContain("immutable");
});

test("o boot aplica o cache e não usa o autostart do Astro", async () => {
	// Sem o proxy, o header nunca sai: os estáticos ficam em `max-age=0`.
	const boot = await Bun.file(`${RAIZ}/boot.ts`).text();
	expect(boot).toContain("ehEstaticoComCache");
	expect(boot).toContain("CACHE");
	// Autostart ligado = dois `listen` na mesma porta, ou o proxy fica de fora.
	expect(boot).toContain('ASTRO_NODE_AUTOSTART = "disabled"');
});

// --- imagem final -----------------------------------------------------------

test("todo import do boot.ts existe na imagem final", async () => {
	// A imagem de execução copia arquivo por arquivo (não o `src/` inteiro).
	// Quando o `boot.ts` importou `estaticos.ts`, o container subiu e morreu com
	// "Cannot find module" — o build não pega isso, só o deploy.
	const dockerfile = await Bun.file(`${RAIZ}/Dockerfile`).text();
	const runner = dockerfile.slice(dockerfile.indexOf("AS runner"));
	// `COPY --from=build --chown=bun:bun /app/x ./x` -> destino relativo ao /app.
	const copiados = new Set<string>();
	for (const linha of runner.split("\n")) {
		const m = /^COPY\s.+?\/app\/(\S+)\s+(\S+)\s*$/.exec(linha.trim());
		if (m) copiados.add(m[2].replace(/^\.\//, ""));
	}

	// Segue a cadeia de imports relativos a partir do boot.ts.
	const vistos = new Set<string>();
	const fila = ["boot.ts"];
	while (fila.length > 0) {
		const arquivo = fila.pop();
		if (!arquivo || vistos.has(arquivo)) continue;
		vistos.add(arquivo);
		if (!copiados.has(arquivo)) continue; // ja quebrou; relatado abaixo

		const fonte = await Bun.file(`${RAIZ}/${arquivo}`).text();
		for (const m of fonte.matchAll(/from\s+"\.{1,2}\/([^"]+)"/g)) {
			const bruto = m[1];
			const caminho = new URL(bruto, `file://${RAIZ}/${arquivo}`).pathname;
			fila.push(caminho.replace(`${RAIZ}/`, ""));
		}
	}

	const faltando = [...vistos].filter((arquivo) => !copiados.has(arquivo));
	expect(
		faltando,
		`o runner do Dockerfile nao copia ${faltando.join(", ")}.\n` +
			`  O boot.ts importa esses arquivos; sem eles o container morre no boot.\n` +
			`  Adicione um COPY no estagio \`runner\` do Dockerfile.`,
	).toEqual([]);
});

test("o Dockerfile fica no contexto do build", async () => {
	// O teste acima lê o Dockerfile DURANTE o `bun test` do build da imagem.
	// Excluído do contexto, ele não teria o que conferir no CI.
	const ignore = await Bun.file(`${RAIZ}/.dockerignore`).text();
	const linhas = ignore
		.split("\n")
		.map((l) => l.trim())
		.filter((l) => l && !l.startsWith("#"));

	expect(linhas).not.toContain("Dockerfile");
});
