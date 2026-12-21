import { describe, expect, test } from "bun:test";
import type { CampoDoFormulario } from "@/lib/formulario";
import { linhasDeCampos } from "./LeadForm";

const campo = (name: string, halfWidth = false): CampoDoFormulario => ({
	name,
	label: name,
	type: "text",
	required: false,
	halfWidth,
});

const nomes = (linhas: CampoDoFormulario[][]) =>
	linhas.map((l) => l.map((c) => c.name));

describe("linhasDeCampos", () => {
	test("campos de largura inteira ficam um por linha", () => {
		expect(nomes(linhasDeCampos([campo("a"), campo("b")]))).toEqual([
			["a"],
			["b"],
		]);
	});

	test("dois meia-largura seguidos formam uma linha", () => {
		expect(
			nomes(linhasDeCampos([campo("nome", true), campo("empresa", true)])),
		).toEqual([["nome", "empresa"]]);
	});

	test("meia largura sozinho nao deixa buraco: ocupa a linha toda", () => {
		// Seguido de um campo inteiro, ou no fim da lista.
		expect(nomes(linhasDeCampos([campo("a", true), campo("b")]))).toEqual([
			["a"],
			["b"],
		]);
		expect(nomes(linhasDeCampos([campo("b"), campo("a", true)]))).toEqual([
			["b"],
			["a"],
		]);
	});

	test("pares alternados viram linhas de dois na ordem original", () => {
		const campos = [
			campo("nome", true),
			campo("email", true),
			campo("mensagem"),
			campo("ddd", true),
			campo("tel", true),
		];
		expect(nomes(linhasDeCampos(campos))).toEqual([
			["nome", "email"],
			["mensagem"],
			["ddd", "tel"],
		]);
	});

	test("tres meia-largura: o terceiro fica sozinho", () => {
		expect(
			nomes(
				linhasDeCampos([campo("a", true), campo("b", true), campo("c", true)]),
			),
		).toEqual([["a", "b"], ["c"]]);
	});

	test("lista vazia nao gera linha", () => {
		expect(linhasDeCampos([])).toEqual([]);
	});
});
