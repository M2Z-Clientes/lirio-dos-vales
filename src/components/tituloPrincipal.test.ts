import { expect, test } from "bun:test";
import { indiceDoTitulo } from "./tituloPrincipal";

/**
 * Toda página precisa de um `<h1>` — e o `<h1>` é o título da primeira seção
 * que tem título, não necessariamente o Destaque. Uma página que abre com
 * "Logos de clientes" e só depois tem o Destaque ficava sem `<h1>` nenhum.
 */
const secao = (tipo: string, heading: string | null = "Título") => ({
	_type: tipo,
	heading,
});

test("a primeira seção com título vira o h1, mesmo sem ser o Destaque", () => {
	const secoes = [
		secao("cardGrid", "Resultados"),
		secao("hero", "Soluções"),
		secao("formSection"),
	];
	expect(indiceDoTitulo(secoes)).toBe(0);
});

test("seção sem título na frente não segura o h1", () => {
	const secoes = [
		secao("cardGrid", null),
		secao("logoCloud", "Quem confia na gente"),
	];
	expect(indiceDoTitulo(secoes)).toBe(1);
});

test("o formulário com título também pode ser o h1", () => {
	const secoes = [
		secao("hero", null),
		secao("formSection", "Fale com a gente"),
	];
	expect(indiceDoTitulo(secoes)).toBe(1);
});

test("página montada só com blocos sem título não tem h1 — indice -1", () => {
	const secoes = [
		secao("hero", null),
		secao("logoCloud", null),
		secao("cta", null),
	];
	expect(indiceDoTitulo(secoes)).toBe(-1);
});
