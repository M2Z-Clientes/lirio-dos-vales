import { afterEach, describe, expect, test } from "bun:test";
import {
	ghlAtivo,
	logEstadoGhl,
	segredosGhlFaltando,
	validarSegredos,
} from "./segredos";
import { AVISO_GHL_DESLIGADO, AVISO_GTM_AUSENTE, ghlAtivoNoStudio, ROTA_ESTADO } from "../sanity/estado-ghl";

/**
 * O GoHighLevel é opcional: sem os segredos o site sobe e o lead só não vai ao
 * CRM. O Sanity continua obrigatório — sem ele o site não tem conteúdo.
 */

const original = { ...process.env };

afterEach(() => {
	for (const chave of ["GHL_TOKEN", "GHL_LOCATION_ID", "SANITY_API_READ_TOKEN"]) {
		const valor = original[chave];
		if (valor === undefined) delete process.env[chave];
		else process.env[chave] = valor;
	}
});

function sem(ambiente: Record<string, string | undefined>) {
	delete process.env.GHL_TOKEN;
	delete process.env.GHL_LOCATION_ID;
	for (const [chave, valor] of Object.entries(ambiente)) {
		if (valor === undefined) delete process.env[chave];
		else process.env[chave] = valor;
	}
}

describe("flags do GoHighLevel", () => {
	test("sem segredos o GHL fica desligado, e diz o que falta", () => {
		sem({});
		expect(ghlAtivo()).toBe(false);
		expect(segredosGhlFaltando()).toEqual(["GHL_TOKEN", "GHL_LOCATION_ID"]);
	});

	test("os dois segredos ligam a integração", () => {
		sem({ GHL_TOKEN: "t", GHL_LOCATION_ID: "l" });
		expect(ghlAtivo()).toBe(true);
		expect(segredosGhlFaltando()).toEqual([]);
	});

	test("um segredo só não liga: a API falharia em toda requisição", () => {
		sem({ GHL_TOKEN: "t" });
		expect(ghlAtivo()).toBe(false);
		expect(segredosGhlFaltando()).toEqual(["GHL_LOCATION_ID"]);

		sem({ GHL_LOCATION_ID: "l" });
		expect(ghlAtivo()).toBe(false);
		expect(segredosGhlFaltando()).toEqual(["GHL_TOKEN"]);
	});

	test("valor em branco é ausente", () => {
		sem({ GHL_TOKEN: "  ", GHL_LOCATION_ID: "l" });
		expect(ghlAtivo()).toBe(false);
	});

	test("o aviso de boot não imprime valores", () => {
		sem({ GHL_TOKEN: "segredo-do-cliente" });
		const logs: string[] = [];
		const log = console.log;
		console.log = (...args: unknown[]) => logs.push(args.join(" "));
		try {
			logEstadoGhl();
		} finally {
			console.log = log;
		}
		const texto = logs.join("\n");
		expect(texto).toContain("desativado");
		expect(texto).toContain("GHL_LOCATION_ID");
		expect(texto).not.toContain("segredo-do-cliente");
	});
});

describe("validarSegredos", () => {
	const comEspioes = (fn: (estado: { codigo?: number; erros: string[]; avisos: string[] }) => void) => {
		// `process.exit` encerraria o test runner: troca por espião.
		const originalExit = process.exit;
		const originalError = console.error;
		const originalWarn = console.warn;
		const originalNodeEnv = process.env.NODE_ENV;
		const estado: { codigo?: number; erros: string[]; avisos: string[] } = {
			erros: [],
			avisos: [],
		};
		process.exit = ((n?: number) => {
			estado.codigo = n;
			throw new Error("exit");
		}) as typeof process.exit;
		console.error = (...args: unknown[]) => estado.erros.push(args.join(" "));
		console.warn = (...args: unknown[]) => estado.avisos.push(args.join(" "));
		try {
			fn(estado);
		} finally {
			process.exit = originalExit;
			console.error = originalError;
			console.warn = originalWarn;
			if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
			else process.env.NODE_ENV = originalNodeEnv;
		}
	};

	test("em produção, o Sanity é obrigatório e encerra o processo", () => {
		comEspioes((estado) => {
			process.env.NODE_ENV = "production";
			sem({ SANITY_API_READ_TOKEN: undefined });
			expect(() => validarSegredos()).toThrow();
			expect(estado.codigo).toBe(1);
			expect(estado.erros.join("\n")).toContain("SANITY_API_READ_TOKEN");

			// Com o do Sanity e sem os do GHL, sobe normalmente.
			estado.codigo = undefined;
			sem({ SANITY_API_READ_TOKEN: "token", GHL_TOKEN: undefined });
			expect(() => validarSegredos()).not.toThrow();
			expect(estado.codigo).toBeUndefined();
		});
	});

	test("em dev, avisa mas NÃO derruba o dev server", () => {
		// Regressão: no clone novo, `bun dev` subia e morria na primeira requisição
		// com "Segredos ausentes", porque o middleware chamava isto.
		comEspioes((estado) => {
			process.env.NODE_ENV = "development";
			sem({ SANITY_API_READ_TOKEN: undefined });
			expect(() => validarSegredos()).not.toThrow();
			expect(estado.codigo).toBeUndefined();
			expect(estado.avisos.join("\n")).toContain("SANITY_API_READ_TOKEN");
		});
	});
});

describe("estado no Studio", () => {
	test("sem ambiente de processo, o schema assume ligado", () => {
		// O schema é empacotado sem acesso a segredo. Errar para "ligado" só deixa os
		// campos editáveis; quem mostra o estado real é a página, via endpoint.
		sem({});
		expect(ghlAtivoNoStudio()).toBe(true);
	});

	test("no schema extract, lê o ambiente do processo", () => {
		sem({ GHL_TOKEN: "t", GHL_LOCATION_ID: "l" });
		expect(ghlAtivoNoStudio()).toBe(true);
		sem({ GHL_TOKEN: "t" });
		expect(ghlAtivoNoStudio()).toBe(false);
	});

	test("o endpoint é a fonte do estado no navegador", () => {
		// Regressão: o estado era um script na página /studio, mas o
		// `@sanity/astro` injeta a rota `/studio/[...params]` e em `dev` ela vence —
		// o script nunca aparecia e a página dizia "tudo configurado".
		expect(ROTA_ESTADO).toBe("/api/integracoes");
	});

	test("no navegador, onde nem Bun nem process existem, não lança", async () => {
		// Regressão: `process.env` direto derrubava a hidratação do Studio com
		// `ReferenceError: process is not defined`. O módulo roda no bundle do
		// navegador, onde só `window` existe.
		//
		// `Bun` é readonly no runtime do teste, então o módulo é avaliado num
		// contexto isolado (`node:vm`) sem `Bun` nem `process` próprios: nada de
		// reconstruir o globo e arriscar vazar para os outros testes.
		const vm = await import("node:vm");
		const fonte = await Bun.file(
			new URL("../sanity/estado-ghl.ts", import.meta.url).pathname,
		).text();
		const semTipos = fonte.replace(/export /g, "");
		const js = new Bun.Transpiler({ loader: "ts" }).transformSync(semTipos);

		// O contexto tem `window` e mais nada: nem `Bun` nem `process` próprios.
		const contexto = vm.createContext({ window: {} });
		const corpo = `(function(){\n${js}\nreturn { ghlAtivoNoStudio };\n})()`;
		const mod = vm.runInContext(corpo, contexto) as {
			ghlAtivoNoStudio: () => boolean;
		};

		// Sem ambiente, o schema assume ligado — e não lança.
		expect(mod.ghlAtivoNoStudio()).toBe(true);
	});

	test("o aviso explica que o formulário funciona e o lead não vai ao CRM", () => {
		expect(AVISO_GHL_DESLIGADO).toContain("GHL_TOKEN");
		expect(AVISO_GHL_DESLIGADO).toContain("GHL_LOCATION_ID");
		expect(AVISO_GHL_DESLIGADO.toLowerCase()).toContain("não são enviados");
	});

	test("o aviso do GTM diz que nada é medido e como corrigir", () => {
		expect(AVISO_GTM_AUSENTE).toContain("PUBLIC_GTM_ID");
		expect(AVISO_GTM_AUSENTE).toContain("build");
	});
});
