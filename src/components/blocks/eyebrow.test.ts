/**
 * Travas do rótulo de seção (`eyebrow`).
 *
 * O risco é silencioso: o campo existe no Studio, o editor preenche, e a seção
 * não mostra nada porque a query não projetou o campo ou o componente não o
 * repassou. Nada quebra — só some.
 *
 * Roda junto com `bun test`.
 */
import { expect, test } from "bun:test";

// O teste mora em `src/components/blocks/`: três níveis até a raiz.
const RAIZ = new URL("../../..", import.meta.url).pathname.replace(/\/$/, "");
const ler = (relativo: string) => Bun.file(`${RAIZ}/${relativo}`).text();

/** Os blocos que exibem rótulo, e onde cada um o desenha. */
const COM_ROTULO: Array<[bloco: string, componente: string]> = [
	["hero", "Hero.astro"],
	["textImage", "TextImage.astro"],
	["cardGrid", "CardGrid.astro"],
	["featureGrid", "FeatureGrid.astro"],
	["cta", "Cta.astro"],
	["gallery", "Gallery.astro"],
	["logoCloud", "LogoCloud.astro"],
	["testimonials", "Testimonials.astro"],
	["formSection", "FormSection.astro"],
	["contactInfo", "ContactInfo.astro"],
];

test("todo bloco com título projeta o eyebrow na query", async () => {
	const queries = await ler("src/sanity/queries.ts");
	for (const [bloco] of COM_ROTULO) {
		const projecao =
			queries.match(new RegExp(`_type == "${bloco}" => \\{([^}]*)`))?.[1] ?? "";
		expect(projecao, `a projeção de ${bloco} sumiu`).not.toBe("");
		expect(projecao, `${bloco} não projeta eyebrow`).toContain("eyebrow");
	}
});

test("todo componente repassa ou desenha o eyebrow", async () => {
	for (const [bloco, arquivo] of COM_ROTULO) {
		const codigo = await ler(`src/components/blocks/${arquivo}`);
		expect(codigo, `${arquivo} não lê o eyebrow de ${bloco}`).toContain("eyebrow");
	}
});

test("o estilo do rótulo mora no design system", async () => {
	const css = await ler("src/styles/globals.css");
	// A classe não é utility montada no componente: o traço vem do `::before`.
	expect(css).toContain(".eyebrow");
	expect(css).toContain(".eyebrow::before");
	// Sobre foto escura (a abertura de página) o rótulo fica branco, não dourado.
	expect(css).toContain(".eyebrow.eyebrow--claro");
});

test("o rótulo pode ser o texto mais curto da seção sem quebrar o cabeçalho", async () => {
	// Só rótulo, sem título nem texto: o `<header>` ainda precisa renderizar.
	const cabecalho = await ler("src/components/blocks/SecaoCabecalho.astro");
	expect(cabecalho).toContain("!eyebrow && !heading && !text");
});
