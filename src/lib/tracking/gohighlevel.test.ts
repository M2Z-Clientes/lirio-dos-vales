import { afterEach, describe, expect, test } from "bun:test";
import { type GhlLead, sendGhlLead } from "./gohighlevel";

/**
 * O envio fala com a API do GoHighLevel; aqui o `fetch` e trocado por um
 * roteador para ver o corpo que sai e simular as recusas — em especial a
 * atribuicao nativa, que nao e documentada como campo de entrada.
 */

const original = globalThis.fetch;
/** Chamadas de escrita (`POST`): o que o teste inspeciona. */
let chamadas: Array<{ url: string; body: Record<string, unknown> }> = [];
/** Todas as requisicoes, inclusive as de leitura (`GET /businesses`). */
let todas: Array<{ url: string; metodo: string }> = [];

/**
 * Troca o `fetch` por um roteador: cada chamada responde pelo caminho, nao pela
 * ordem. A ordem muda quando o codigo passa a buscar empresa antes do contato.
 */
function responder(rotas: {
	buscarEmpresa?: () => Response;
	criarEmpresa?: () => Response;
	contato?: () => Response;
	oportunidade?: () => Response;
}) {
	globalThis.fetch = (async (url: string, init?: RequestInit) => {
		const metodo = init?.method ?? "GET";
		todas.push({ url, metodo });
		if (metodo === "POST") {
			chamadas.push({
				url,
				body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
			});
		}

		if (url.includes("/businesses")) {
			return metodo === "GET"
				? (rotas.buscarEmpresa ?? empresasVazias)()
				: (rotas.criarEmpresa ?? empresaCriada)();
		}
		if (url.includes("/contacts/upsert")) return (rotas.contato ?? contatoOk)();
		return (rotas.oportunidade ?? oportunidadeOk)();
	}) as unknown as typeof fetch;
}

const contatoOk = () =>
	new Response(JSON.stringify({ new: true, contact: { id: "contact-1" } }), {
		status: 201,
	});
const oportunidadeOk = () =>
	new Response(JSON.stringify({ opportunity: { id: "opp-1" } }), {
		status: 201,
	});
const empresasVazias = () =>
	new Response(JSON.stringify({ businesses: [] }), { status: 200 });
const empresaExiste = (nome: string, id = "biz-1") =>
	new Response(JSON.stringify({ businesses: [{ id, name: nome }] }), {
		status: 200,
	});
const empresaCriada = (id = "biz-new") =>
	new Response(JSON.stringify({ success: true, buiseness: { id } }), {
		status: 201,
	});
const recusa = () =>
	new Response(JSON.stringify({ message: "unknown field" }), { status: 400 });

const lead: GhlLead = {
	locationId: "loc-1",
	pipelineId: "pipe-1",
	name: "Contato — Ana",
	email: "ana@cliente.com",
	status: "open",
	attributionSource: { url: "/origem", utmSource: "google" },
	lastAttributionSource: { url: "/lp/black", utmSource: "fb_ads_black" },
	contactCustomFields: [{ key: "formulario", fieldValue: "form-contato" }],
};

afterEach(() => {
	globalThis.fetch = original;
	chamadas = [];
	todas = [];
	delete process.env.GHL_TOKEN;
	delete process.env.GHL_LOCATION_ID;
});

/**
 * Liga a integração: o envio exige **os dois** ids (`ghlAtivo`). Com um só,
 * o contato não saberia em que sub-account nascer.
 */
function ligarGhl() {
	process.env.GHL_TOKEN = "token";
	process.env.GHL_LOCATION_ID = "loc-1";
}

describe("sendGhlLead", () => {
	test("manda atribuicao nativa E custom fields no mesmo upsert", async () => {
		ligarGhl();
		responder({});

		await sendGhlLead(lead);

		const contato = chamadas.find((c) => c.url.includes("upsert"))?.body;
		expect(contato?.attributionSource).toEqual({
			url: "/origem",
			utmSource: "google",
		});
		expect(contato?.lastAttributionSource).toEqual({
			url: "/lp/black",
			utmSource: "fb_ads_black",
		});
		expect(contato?.customFields).toEqual([
			{ key: "formulario", fieldValue: "form-contato" },
		]);
	});

	test("400 por campo desconhecido: reenvia sem os campos nao documentados", async () => {
		ligarGhl();
		let tentativas = 0;
		responder({
			contato: () => {
				tentativas += 1;
				return tentativas === 1 ? recusa() : contatoOk();
			},
		});

		await sendGhlLead(lead);

		const upserts = chamadas.filter((c) => c.url.includes("upsert"));
		expect(upserts).toHaveLength(2);
		expect(upserts[1]?.body.attributionSource).toBeUndefined();
		expect(upserts[1]?.body.lastAttributionSource).toBeUndefined();
		// O lead nao se perde: os custom fields continuam no recuo.
		expect(upserts[1]?.body.customFields).toEqual([
			{ key: "formulario", fieldValue: "form-contato" },
		]);
	});

	test("401 nao tenta de novo: nao e recusa de campo", async () => {
		ligarGhl();
		responder({
			contato: () =>
				new Response(JSON.stringify({ message: "unauthorized" }), {
					status: 401,
				}),
		});

		await sendGhlLead(lead);

		expect(chamadas.filter((c) => c.url.includes("upsert"))).toHaveLength(1);
	});

	test("sem campo otimista, erro 400 nao vira retry inutil", async () => {
		ligarGhl();
		responder({ contato: recusa });

		await sendGhlLead({
			...lead,
			attributionSource: undefined,
			lastAttributionSource: undefined,
		});

		expect(chamadas.filter((c) => c.url.includes("upsert"))).toHaveLength(1);
	});

	test("sem token, nao chama a API", async () => {
		responder({});
		await sendGhlLead(lead);
		expect(todas).toHaveLength(0);
	});

	// --- empresa ---

	test("cria a empresa mas NAO manda o businessId (a API recusa com 422)", async () => {
		ligarGhl();
		responder({});

		await sendGhlLead({ ...lead, businessName: "ACME" });

		expect(todas[0]?.url).toContain("/businesses/?locationId=loc-1");
		expect(todas[0]?.metodo).toBe("GET");

		const criacao = chamadas.find(
			(c) => c.url.includes("/businesses") && c.body.name,
		);
		// A barra final é obrigatoria: sem ela a API responde 404 e a empresa nao
		// é criada. Regressao que ja aconteceu em producao.
		expect(criacao?.url).toEndWith("/businesses/");
		expect(criacao?.body).toEqual({ locationId: "loc-1", name: "ACME" });

		// `businessId` nao vai no contato: o upsert responde 422 ("property
		// businessId should not exist") e o recuo levaria junto a atribuicao.
		const contato = chamadas.find((c) => c.url.includes("upsert"));
		expect(contato?.body.businessId).toBeUndefined();
		expect(contato?.body.companyName).toBe("ACME");
	});

	test("nao cria empresa repetida: reaproveita a existente", async () => {
		ligarGhl();
		// Caixa e espaco diferentes: e a mesma empresa.
		responder({ buscarEmpresa: () => empresaExiste("  acme ", "biz-9") });

		await sendGhlLead({ ...lead, businessName: "ACME" });

		// Nenhum POST de criacao: a primeira escrita e o contato.
		expect(chamadas.filter((c) => c.url.includes("/businesses"))).toHaveLength(
			0,
		);
		expect(chamadas[0]?.body.companyName).toBe("ACME");
		expect(chamadas[0]?.body.businessId).toBeUndefined();
	});

	test("lead sem empresa nao busca nem cria empresa", async () => {
		ligarGhl();
		responder({});

		await sendGhlLead(lead);

		expect(todas.some((c) => c.url.includes("/businesses"))).toBe(false);
		expect(chamadas[0]?.body.businessId).toBeUndefined();
	});

	test("falha ao criar empresa nao derruba o lead", async () => {
		ligarGhl();
		responder({
			criarEmpresa: () =>
				new Response(JSON.stringify({ message: "erro" }), { status: 500 }),
		});

		await sendGhlLead({ ...lead, businessName: "ACME" });

		const contato = chamadas.find((c) => c.url.includes("upsert"));
		expect(contato?.body.businessId).toBeUndefined();
		expect(contato?.body.email).toBe("ana@cliente.com");
		expect(chamadas.some((c) => c.url.includes("/opportunities"))).toBe(true);
	});

	// --- origem da oportunidade ---

	test("empresa vai no corpo do contato como companyName", async () => {
		ligarGhl();
		responder({});

		await sendGhlLead({ ...lead, businessName: "ACME" });

		const contato = chamadas.find((c) => c.url.includes("upsert"));
		expect(contato?.body.companyName).toBe("ACME");
	});

	test("companyName nao e removido no recuo: e campo documentado", async () => {
		ligarGhl();
		let tentativas = 0;
		responder({
			contato: () => {
				tentativas += 1;
				return tentativas === 1 ? recusa() : contatoOk();
			},
		});

		await sendGhlLead({ ...lead, businessName: "ACME" });

		const upserts = chamadas.filter((c) => c.url.includes("upsert"));
		expect(upserts[1]?.body.companyName).toBe("ACME");
		expect(upserts[1]?.body.businessId).toBeUndefined();
	});

	test("a oportunidade leva o mesmo source do contato", async () => {
		ligarGhl();
		responder({});

		await sendGhlLead({ ...lead, source: "meta.cpc" });

		const contato = chamadas.find((c) => c.url.includes("upsert"));
		const oportunidade = chamadas.find((c) => c.url.includes("/opportunities"));
		expect(contato?.body.source).toBe("meta.cpc");
		expect(oportunidade?.body.source).toBe("meta.cpc");
	});

	test("sem pipeline, cria o contato e não abre oportunidade", async () => {
		// Padrão do template: o funil é opcional. Sem ele o lead entra só como
		// contato — nada de chamar `/opportunities/` com pipeline vazio (a API
		// recusaria, e o erro apareceria em todo envio).
		ligarGhl();
		responder({});

		await sendGhlLead({ ...lead, pipelineId: undefined });

		expect(chamadas.some((c) => c.url.includes("upsert"))).toBe(true);
		expect(chamadas.some((c) => c.url.includes("/opportunities"))).toBe(false);
	});

	test("pipeline vazio não vira corpo de oportunidade", async () => {
		ligarGhl();
		responder({});

		await sendGhlLead({ ...lead, pipelineId: "  " });

		expect(chamadas.some((c) => c.url.includes("/opportunities"))).toBe(false);
	});

	test("businessId nunca vai no upsert", async () => {
		ligarGhl();
		let tentativas = 0;
		responder({
			contato: () => {
				tentativas += 1;
				return tentativas === 1 ? recusa() : contatoOk();
			},
		});

		await sendGhlLead({ ...lead, businessName: "ACME" });

		const upserts = chamadas.filter((c) => c.url.includes("upsert"));
		expect(upserts[0]?.body.businessId).toBeUndefined();
		expect(upserts[1]?.body.businessId).toBeUndefined();
		expect(upserts[1]?.body.attributionSource).toBeUndefined();
		expect(upserts[1]?.body.customFields).toBeDefined();
	});

	test("avisa quando a conta nao gravou um custom field enviado", async () => {
		// A API ignora em silencio a key que nao existe na conta. O unico sinal e
		// comparar o que foi enviado com o que voltou.
		ligarGhl();
		responder({
			contato: () =>
				new Response(
					JSON.stringify({
						new: true,
						contact: {
							id: "contact-1",
							// `formulario` voltou; `cargo` foi ignorado pela conta.
							customFields: [{ key: "formulario", fieldValue: "form-contato" }],
						},
					}),
					{ status: 201 },
				),
		});

		const avisos: string[] = [];
		const original = console.warn;
		console.warn = (...args: unknown[]) => avisos.push(args.join(" "));
		try {
			await sendGhlLead({
				...lead,
				contactCustomFields: [
					{ key: "formulario", fieldValue: "form-contato" },
					{ key: "cargo", fieldValue: "Diretora" },
				],
			});
		} finally {
			console.warn = original;
		}

		expect(avisos.join("\n")).toContain("cargo");
		expect(avisos.join("\n")).not.toContain("formulario");
	});
});

describe("GoHighLevel opcional", () => {
	// Sem os segredos o template sobe e o formulário funciona: o lead é validado
	// em `/api/lead` e só não é enviado ao CRM. Isso não pode ser silencioso.

	test("sem os segredos, não chama a API e devolve `desligado`", async () => {
		const logs: string[] = [];
		const original = console.log;
		console.log = (...args: unknown[]) => logs.push(args.join(" "));
		responder({});
		let resultado: string;
		try {
			resultado = await sendGhlLead(lead);
		} finally {
			console.log = original;
		}
		expect(resultado).toBe("desligado");
		expect(chamadas).toEqual([]);
		expect(logs.join("\n")).toContain("desligado");
	});

	test("token sem location também fica desligado", async () => {
		// Com um só id a API falharia em toda requisição: melhor não chamar.
		process.env.GHL_TOKEN = "token";
		responder({});
		expect(await sendGhlLead(lead)).toBe("desligado");
		expect(chamadas).toEqual([]);
	});

	test("location sem token também fica desligado", async () => {
		process.env.GHL_LOCATION_ID = "loc-1";
		responder({});
		expect(await sendGhlLead(lead)).toBe("desligado");
		expect(chamadas).toEqual([]);
	});

	test("com os dois segredos, envia e devolve `enviado`", async () => {
		ligarGhl();
		responder({});
		expect(await sendGhlLead(lead)).toBe("enviado");
		expect(chamadas.some((c) => c.url.includes("upsert"))).toBe(true);
	});
});
