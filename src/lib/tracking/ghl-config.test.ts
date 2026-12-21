import { describe, expect, test } from "bun:test";
import { cfGhl, logKeysDeCampo } from "./ghl-config";

/**
 * As keys saem do `Bun.env` na execução, não do build. Era isso que fazia o
 * container subir sem `GHL_CF_*` e o valor do formulário chegar vazio no CRM.
 */

describe("ghl-config", () => {
	test("a key da mensagem reflete o ambiente da execução", () => {
		const definido = Bun.env.GHL_CF_MSG?.trim();
		expect(
			definido ? cfGhl.mensagem === definido : cfGhl.mensagem === undefined,
		).toBe(true);
	});

	test("nenhuma key com valor inválido vaza para o envio", () => {
		for (const valor of Object.values(cfGhl)) {
			if (typeof valor !== "string") continue;
			expect(valor).toMatch(/^(?:(?:contact|opportunity)\.)?[a-z0-9_]+$/i);
		}
	});

	test("o aviso de boot lista as keys sem imprimir valores", () => {
		const logs: string[] = [];
		const original = console.log;
		console.log = (msg: string) => logs.push(msg);
		try {
			logKeysDeCampo();
		} finally {
			console.log = original;
		}
		const texto = logs.join("\n");
		expect(texto).toContain("keys padrão de campo personalizado");
		// O log não pode virar cópia de configuração de conta.
		expect(texto).not.toContain("contact.");
	});
});
