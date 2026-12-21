/**
 * A receita do bloco, cobrada para todos os blocos do page builder.
 *
 * Faltou um passo, o editor cria a seção e ela **não aparece — sem erro**: o
 * `switch` do PageBuilder engole o `_type` desconhecido, e a query que não
 * projeta o campo entrega o bloco vazio. Este teste fecha as pontas:
 * schema registrado, projeção na query, `case` no PageBuilder, componente,
 * título no `<h1>` e rótulo. O bloco interativo (carrossel) é a única ilha.
 *
 * Roda junto com `bun test`.
 */
import { expect, test } from "bun:test";

const RAIZ = new URL("../../..", import.meta.url).pathname.replace(/\/$/, "");
const ler = (relativo: string) => Bun.file(`${RAIZ}/${relativo}`).text();

/** Bloco → componente que o desenha. */
const BLOCOS: Array<[tipo: string, componente: string]> = [
	["hero", "Hero"],
	["textImage", "TextImage"],
	["cardGrid", "CardGrid"],
	["featureGrid", "FeatureGrid"],
	["cta", "Cta"],
	["gallery", "Gallery"],
	["logoCloud", "LogoCloud"],
	["testimonials", "Testimonials"],
	["formSection", "FormSection"],
	["contactInfo", "ContactInfo"],
];

for (const [tipo, componente] of BLOCOS) {
	test(`o bloco ${tipo} cumpre a receita inteira`, async () => {
		const [pageBuilder, indice, queries, pagina, titulos] = await Promise.all([
			ler("src/sanity/schemaTypes/blocks/pageBuilder.ts"),
			ler("src/sanity/schemaTypes/index.ts"),
			ler("src/sanity/queries.ts"),
			ler("src/components/PageBuilder.astro"),
			ler("src/components/tituloPrincipal.ts"),
		]);

		expect(pageBuilder, `${tipo} não está em pageBuilder.ts`).toContain(
			`type: "${tipo}"`,
		);
		expect(indice, `${tipo} não está em schemaTypes/index.ts`).toMatch(
			new RegExp(`\\b${tipo}\\b`),
		);
		expect(queries, `${tipo} sem projeção em queries.ts`).toContain(
			`_type == "${tipo}" =>`,
		);
		expect(pagina, `PageBuilder sem case de ${tipo}`).toContain(
			`case "${tipo}"`,
		);
		expect(pagina, `PageBuilder não usa <${componente}>`).toContain(
			`<${componente}`,
		);
		expect(titulos, `${tipo} fora de BLOCOS_COM_TITULO`).toContain(
			`"${tipo}"`,
		);
		expect(
			await Bun.file(
				`${RAIZ}/src/components/blocks/${componente}.astro`,
			).exists(),
			`falta blocks/${componente}.astro`,
		).toBe(true);
	});
}

test("todo bloco do schema tem touch e spacing (camposDaSecao)", async () => {
	for (const [tipo] of BLOCOS) {
		const codigo = await ler(`src/sanity/schemaTypes/blocks/${tipo === "formSection" ? "form" : tipo}.ts`);
		expect(codigo, `${tipo} nasceu sem camposDaSecao()`).toContain(
			"camposDaSecao()",
		);
	}
});

test("só o carrossel de depoimentos e o formulário viram ilha", async () => {
	const pagina = await ler("src/components/PageBuilder.astro");
	// O PageBuilder em si não hidrata nada: as ilhas moram dentro do bloco.
	expect(pagina).not.toMatch(/client:(load|idle|visible|only)/);
	const depoimentos = await ler("src/components/blocks/Testimonials.astro");
	expect(depoimentos).toContain("client:visible");
	const formulario = await ler("src/components/blocks/FormSection.astro");
	expect(formulario).toContain("client:load");
});

test("o bigNumbers saiu do template: sem schema, componente ou projeção", async () => {
	const queries = await ler("src/sanity/queries.ts");
	expect(queries).not.toContain("bigNumbers");
	expect(
		await Bun.file(`${RAIZ}/src/components/blocks/BigNumbers.astro`).exists(),
	).toBe(false);
});
