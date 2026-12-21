/**
 * Travas de estrutura.
 *
 * O CLAUDE.md pede; este arquivo impede. As regras aqui sao as que a IA mais
 * costuma quebrar sozinha, e cujo sintoma e silencioso: o site continua
 * bonito e o formulario continua enviando, mas o projeto virou outro projeto
 * — ou o lead parou de chegar no relatorio.
 *
 * Roda junto com `bun test`. Falhou? A mensagem diz o que fazer.
 */
import { expect, test } from "bun:test";
import { Glob } from "bun";

const RAIZ = Bun.fileURLToPath(
	new URL("..", new URL(".", import.meta.url)),
).replace(/[\\/]$/, "");
const IGNORAR = new Set(["node_modules", ".astro", ".git", "test", "dist"]);

/** `Bun.file` de um diretório reporta tamanho infinito. Arquivo ausente fica em 0. */
function diretorio(caminho: string) {
	return Bun.file(caminho).size === Number.POSITIVE_INFINITY;
}

function varrer(dir: string, arquivos: string[] = [], pastas: string[] = []) {
	for (const nome of new Glob("*").scanSync({
		cwd: dir,
		onlyFiles: false,
		dot: true,
	})) {
		if (IGNORAR.has(nome)) continue;
		const caminho = `${dir}/${nome}`;
		if (diretorio(caminho)) {
			pastas.push(nome);
			varrer(caminho, arquivos, pastas);
		} else if (/\.(ts|tsx|astro)$/.test(nome)) {
			arquivos.push(caminho);
		}
	}
	return { arquivos, pastas };
}

const { arquivos, pastas } = varrer(RAIZ);
// Barra normal em todo SO: as regras comparam caminhos como "src/lib/tracking/datalayer.ts".
const rel = (p: string) => {
	const normal = p.replaceAll("\\", "/");
	const base = RAIZ.replaceAll("\\", "/").replace(/\/$/, "");
	return normal.startsWith(`${base}/`) ? normal.slice(base.length + 1) : normal;
};

// ---------------------------------------------------------------------------

const PASTAS_PROIBIDAS = [
	"services",
	"controllers",
	"repositories",
	"dto",
	"dtos",
	"usecases",
	"use-cases",
	"domain",
	"infra",
	"adapters",
	"entities",
];

test("nao existe pasta de arquitetura em camadas", () => {
	const achadas = pastas.filter((p) =>
		PASTAS_PROIBIDAS.includes(p.toLowerCase()),
	);
	expect(
		achadas,
		`Pasta proibida: ${achadas.join(", ")}.\n` +
			`  Um site institucional tem um endpoint de lead — nao precisa de camadas.\n` +
			`  Move o codigo para src/lib/ (logica) ou src/components/ (visual) e apaga a pasta.`,
	).toEqual([]);
});

// ---------------------------------------------------------------------------

test("dataLayer.push so existe em src/lib/tracking/datalayer.ts", async () => {
	const fora: string[] = [];
	for (const f of arquivos) {
		if (
			rel(f) === "src/lib/tracking/datalayer.ts" ||
			!/\.(ts|tsx|astro)$/.test(f)
		)
			continue;
		if (/dataLayer\s*(\.|\[)/.test(await Bun.file(f).text())) fora.push(rel(f));
	}

	expect(
		fora,
		`dataLayer usado fora do datalayer.ts: ${fora.join(", ")}.\n` +
			`  Usa trackFormSubmit / trackWhatsAppDirect / trackClick.\n` +
			`  O nome do evento vive num lugar so — senao cada pagina manda um nome diferente.`,
	).toEqual([]);
});

// ---------------------------------------------------------------------------

test("token de GHL ou Meta nunca sai do servidor", async () => {
	// No Astro, ilha React (tsx) vai para o navegador, e um `.astro` quando o
	// bloco de cliente dele importa módulo de tracking / formulário. Arquivo .ts
	// fica no servidor, salvo se alguém marcar "use client".
	const vazando: string[] = [];
	for (const f of arquivos) {
		const caminho = rel(f);
		const src = await Bun.file(f).text();
		const noBrowser =
			caminho.endsWith(".tsx") ||
			// `.astro` só vai para o navegador o script de cliente e a ilha. É onde
			// entram tracking e formulário — o resto do template é servidor.
			(caminho.endsWith(".astro") && /<script\b/.test(src)) ||
			src.includes('"use client"') ||
			src.includes("'use client'");
		if (!noBrowser) continue;
		if (
			/(GHL_TOKEN|SANITY_API_READ_TOKEN|META_ACCESS_TOKEN|leadconnectorhq\.com|graph\.facebook\.com)/.test(
				src,
			)
		)
			vazando.push(caminho);
	}

	expect(
		vazando,
		`Componente de client tocando em token/API externa: ${vazando.join(", ")}.\n` +
			`  Isso expoe o token do cliente no navegador. O envio vai por /api/lead.`,
	).toEqual([]);
});

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------

test("componente que renderiza conteudo do Sanity nao usa client:only", async () => {
	// client:only entrega `<main>` vazio e injeta o texto por JavaScript: o
	// Google pode nao ver o conteudo e o LCP vira um spinner. O site nao tem
	// ilha de conteudo nenhuma: bloco e pagina sao `.astro`, renderizados
	// no servidor. client:only so vale para o que depende do browser de
	// verdade (visual editing), e esses arquivos estao na lista abaixo.
	const SO_NAVEGADOR = new Set([
		"src/components/SanityVisualEditing.tsx",
		"src/components/DisableDraftMode.tsx",
	]);
	const infratores: string[] = [];
	for (const f of arquivos) {
		const caminho = rel(f);
		if (SO_NAVEGADOR.has(caminho)) continue;
		const src = await Bun.file(f).text();
		// Só a diretiva usada em template conta; a menção em comentário, não.
		// O Layout tem os dois únicos usos legítimos, na linha do visual editing.
		const semEditing = src
			.split("\n")
			.filter(
				(linha) => !/<(SanityVisualEditing|DisableDraftMode)\b/.test(linha),
			)
			.join("\n");
		if (/<[^>]*\sclient:only=/.test(semEditing)) infratores.push(caminho);
	}

	expect(
		infratores,
		`client:only em componente com conteudo: ${infratores.join(", ")}.\n` +
			`  Trocado por client:load: o HTML sai pronto do servidor e a ilha hidrata.` +
			`\n  client:only so para SanityVisualEditing e DisableDraftMode.`,
	).toEqual([]);
});

// ---------------------------------------------------------------------------

test("conteudo e renderizado no servidor: nenhuma ilha de pagina ou de bloco", async () => {
	// A regra do CLAUDE.md: `.astro` renderiza, React so onde ha interacao. Uma
	// pagina, um bloco ou o PageBuilder que virar ilha leva o HTML inteiro para
	// o cliente — e traz de volta o "site vazio para o Google".
	const ILHAS_PERMITIDAS = new Set([
		// Única interação do site: envio do formulário.
		"src/components/LeadForm.tsx",
		"src/components/blocks/FormSection.astro",
		// Só existem no browser, e só na pré-visualização.
		"src/components/SanityVisualEditing.tsx",
		"src/components/DisableDraftMode.tsx",
	]);
	const PASSTHROUGH = /<(Layout|SanityVisualEditing|DisableDraftMode)\b/;
	const infratores: string[] = [];
	for (const f of arquivos) {
		const caminho = rel(f);
		if (ILHAS_PERMITIDAS.has(caminho) || !caminho.endsWith(".astro")) continue;
		const src = await Bun.file(f).text();
		for (const linha of src.split("\n")) {
			if (PASSTHROUGH.test(linha)) continue;
			if (/<[^>]*\sclient:(load|idle|visible|media|only)/.test(linha)) {
				infratores.push(`${caminho}: ${linha.trim()}`);
			}
		}
	}

	expect(
		infratores,
		`Ilha em pagina ou bloco de conteudo: ${infratores.join(", ")}.\n` +
			`  Conteudo e .astro: sai no HTML do servidor, sem hidratar. React so no` +
			`\n  que precisa de interacao (LeadForm) e na pre-visualizacao.`,
	).toEqual([]);
});

// ---------------------------------------------------------------------------

test("key de campo do GHL nao vai no HTML da pagina", async () => {
	// A query da pagina projeta o formulario para a ilha. Se `ghlFieldKey` entrar
	// nessa projecao, a key do campo da conta do cliente vai no HTML de todo
	// visitante — e o navegador passa a poder escolher em que campo do CRM o
	// valor cai. Quem resolve a key e o servidor, em `tracking/mapear-lead.ts`.
	const src = await Bun.file(`${RAIZ}/src/sanity/queries.ts`).text();
	const projecao = src.match(/const FORMULARIO = \/\* groq \*\/ `([^`]*)`/);

	expect(
		projecao,
		"a projecao do formulario sumiu de queries.ts",
	).not.toBeNull();
	expect(
		projecao?.[1] ?? "",
		`a projecao publica do formulario inclui ghlFieldKey.\n` +
			`  Isso manda a key do campo do GoHighLevel para o navegador de todo visitante.\n` +
			`  Tire o campo da query; o envio continua funcionando (a key e lida no servidor).`,
	).not.toContain("ghlFieldKey");
});

// ---------------------------------------------------------------------------

test("formulario novo nasce com Nome, E-mail e WhatsApp", async () => {
	// Sem isto o editor cria um formulario vazio, publica, e o lead nao gera
	// contato nenhum: o contato no GHL e criado pelo e-mail ou telefone.
	const schema = await Bun.file(
		`${RAIZ}/src/sanity/schemaTypes/blocks/form.ts`,
	).text();
	const basico = await Bun.file(`${RAIZ}/src/sanity/camposBasicos.ts`).text();

	expect(
		schema.includes("initialValue: camposIniciais"),
		`o campo \`fields\` do formulario perdeu o valor inicial.\n` +
			`  Sem ele, formulario novo comeca vazio e o lead nao vira contato.`,
	).toBe(true);

	for (const rotulo of ["nome", "email", "telefone"]) {
		expect(
			basico.includes(`ROTULO_DO_TIPO.${rotulo}`),
			`o tipo básico \`${rotulo}\` sumiu de CAMPOS_BASICOS.\n` +
				`  Todo formulario precisa dos tres: eles vao para campos NATIVOS.`,
		).toBe(true);
	}
	// Nenhum deles pode pedir key: key e para campo personalizado.
	expect(basico).not.toContain("ghlFieldKey");
	// Empresa e opcional: se voltar para o padrao, o lead volta a ser barrado
	// por um campo que o CRM de muitos clientes nem usa.
	const padrao = basico.slice(basico.indexOf("export const CAMPOS_BASICOS"));
	expect(padrao).not.toContain('tipo: "empresa"');
});

// ---------------------------------------------------------------------------

/** Adicionar aqui exige conversa — e esse atrito e o ponto. */
const DEPS_APROVADAS = new Set([
	"astro",
	// Linter e formatador. Fica em devDependency para `bun run lint` funcionar
	// sem baixar na hora — e a versão ser a mesma em todas as máquinas.
	"@biomejs/biome",
	"@astrojs/node",
	"@astrojs/react",
	"react",
	"react-dom",
	"zod",
	"groq",
	// Studio embutido em /studio e conteúdo no site
	"sanity",
	"@sanity/astro",
	"@sanity/client",
	"@sanity/icons",
	"@sanity/vision",
	"@sanity/preview-url-secret",
	"@sanity/visual-editing",
	"styled-components",
	"@portabletext/react",
	"@sanity/image-url",
	"@sanity/codegen",
	"@tailwindcss/vite",
	"@types/bun",
	"@types/react",
	"@types/react-dom",
	"tailwindcss",
	"typescript",
]);

test("nenhuma dependencia nova sem aprovacao", async () => {
	const pkg = await Bun.file(`${RAIZ}/package.json`).json();
	const instaladas = [
		...Object.keys(pkg.dependencies ?? {}),
		...Object.keys(pkg.devDependencies ?? {}),
	];
	const novas = instaladas.filter((d: string) => !DEPS_APROVADAS.has(d));

	expect(
		novas,
		`Dependencia fora da lista: ${novas.join(", ")}.\n` +
			`  Quase sempre da pra resolver com o que ja tem (CSS, <dialog>, <details>, fetch).\n` +
			`  Se precisa mesmo: fala com o time e adiciona em DEPS_APROVADAS aqui.`,
	).toEqual([]);
});

// ---------------------------------------------------------------------------

test("os nomes dos eventos continuam os combinados", async () => {
	const src = await Bun.file(`${RAIZ}/src/lib/tracking/datalayer.ts`).text();
	for (const evento of ["envio_formulario", "click_whatsapp"]) {
		expect(
			src.includes(`"${evento}"`),
			`Evento "${evento}" sumiu do datalayer.ts.\n` +
				`  Renomear evento quebra as tags do GTM de TODOS os clientes e corta o` +
				` historico do GA4.\n  Se a mudanca e intencional, avisa o time antes.`,
		).toBe(true);
	}
});

test("os parametros que o container-base le continuam sendo enviados", async () => {
	const src = await Bun.file(`${RAIZ}/src/lib/tracking/datalayer.ts`).text();
	// Sao as Variaveis da camada de dados do gtm-container-base.json. Um nome
	// trocado aqui nao da erro nenhum: o parametro so chega vazio no GA4.
	for (const param of [
		"form_name",
		"event_category",
		"event_label",
		"element_type",
		"event_id",
		"area",
		"page_path",
		"user_data",
	]) {
		expect(
			src.includes(`${param}:`),
			`Parametro "${param}" sumiu do datalayer.ts.\n` +
				`  O GTM de todos os clientes le esse nome. Sem ele, o campo chega vazio no GA4.`,
		).toBe(true);
	}
});
