import { describe, expect, test } from "bun:test";
import { problemasDeIntegracao } from "./PaginaDeIntegracoes";

/**
 * O aviso no Studio é um botão na barra que abre um diálogo. Antes era uma
 * faixa ocupando a tela toda e depois badges flutuando por cima dos botões do
 * Sanity. A regra de quais problemas aparecem é testável sem React.
 */

describe("aviso de integração no Studio", () => {
	test("com tudo configurado, nenhum problema", () => {
		expect(problemasDeIntegracao({ ghl: true, gtm: true })).toEqual([]);
	});

	test("cada integração desligada vira um problema", () => {
		const ids = (estado: Parameters<typeof problemasDeIntegracao>[0]) =>
			problemasDeIntegracao(estado).map((p) => p.id);

		expect(ids({ ghl: false, gtm: true })).toEqual(["ghl"]);
		expect(ids({ ghl: true, gtm: false })).toEqual(["gtm"]);
		expect(ids({ ghl: false, gtm: false })).toEqual(["gtm", "ghl"]);
	});

	test("cada problema diz o que causa e o que fazer", () => {
		for (const problema of problemasDeIntegracao({ ghl: false, gtm: false })) {
			expect(problema.titulo.length).toBeGreaterThan(0);
			expect(problema.consequencia.length).toBeGreaterThan(0);
			// A ação tem de ser acionável: aponta a variável a preencher.
			expect(problema.acao).toBeTruthy();
		}
	});

	test("a ação cita a variável de ambiente de cada integração", () => {
		const [gtm, ghl] = problemasDeIntegracao({ ghl: false, gtm: false });
		const texto = (p: unknown) => JSON.stringify(p);
		expect(texto(gtm)).toContain("PUBLIC_GTM_ID");
		expect(texto(ghl)).toContain("GHL_TOKEN");
		expect(texto(ghl)).toContain("GHL_LOCATION_ID");
	});
});
