import { describe, expect, test } from "bun:test";
import { campoDeEmpresa, type FormularioDoSanity } from "../formulario";
import {
	type ContaGhl,
	KEY_ID_ENVIO,
	KEY_ORIGEM,
	KEY_UTM_CONTENT,
	KEY_UTM_TERM,
	paraGhl,
} from "./mapear-lead";

const FORM: FormularioDoSanity = {
	_id: "form-contato",
	title: "Contato",
	pipelineId: "pipeline-do-formulario",
	fields: [
		{
			_key: "a",
			label: "Nome",
			ghlFieldKey: "contact.nome",
			type: "text",
			required: true,
		},
		{
			_key: "b",
			label: "E-mail",
			ghlFieldKey: "contact.email",
			type: "email",
			required: true,
		},
		{
			_key: "c",
			label: "Telefone",
			ghlFieldKey: "contact.telefone",
			type: "tel",
		},
		{
			_key: "d",
			label: "Empresa",
			ghlFieldKey: "contact.empresa",
			type: "text",
		},
	],
};

const conta: ContaGhl = {
	locationId: "loc-1",
	pipelineId: "pipeline-do-site",
	cfForm: "contact.formulario",
};

const last = {
	channel: "meta.cpc" as const,
	medium: "cpc" as const,
	campaign: "black",
	term: "tenis",
	utms: {
		source: "fb_ads_black",
		medium: "cpc",
		campaign: "black",
		content: "carrossel",
		term: "tenis",
		id: "abc123",
		midia_offline: "radio",
	},
	landing: "/lp/black",
	ts: Date.now(),
};

const chaves = (lead: ReturnType<typeof paraGhl>) =>
	(lead.contactCustomFields ?? []).map((c) => c.key);

/**
 * Só as keys que vieram do formulário.
 *
 * `id_envio` e as keys de atribuição (`utm_term`, `utm_content`, `origem`) são
 * fixas do template e aparecem em **todo** lead — comparar a lista bruta faria
 * cada teste repetir essas keys sem testar nada delas.
 */
const FIXAS = new Set([
	KEY_ID_ENVIO,
	KEY_UTM_TERM,
	KEY_UTM_CONTENT,
	KEY_ORIGEM,
]);

const chavesDoFormulario = (lead: ReturnType<typeof paraGhl>) =>
	chaves(lead)
		.filter((k) => !FIXAS.has(k))
		.sort();

const porChave = (lead: ReturnType<typeof paraGhl>, key: string) =>
	(lead.contactCustomFields ?? []).find((c) => c.key === key);

describe("paraGhl", () => {
	test("e-mail e telefone vao para os campos nativos, nao para campo personalizado", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com", telefone: "11999998888" },
			last,
			conta,
		);
		expect(lead.email).toBe("ana@cliente.com");
		expect(lead.phone).toBe("11999998888");
		expect(chaves(lead)).not.toContain("email");
		expect(chaves(lead)).not.toContain("telefone");
	});

	test("a key vai sem o prefixo do modelo", () => {
		// A API ignora, em silencio, uma key com `contact.`. O prefixo do painel
		// existe para organizar a tela, nao para ir no corpo da requisicao.
		const lead = paraGhl(
			{ ...FORM, fields: [{ label: "Cargo", ghlFieldKey: "contact.cargo" }] },
			{ cargo: "Diretora" },
			last,
			conta,
		);
		expect(porChave(lead, "cargo")?.fieldValue).toBe("Diretora");
		expect(chaves(lead).some((k) => k.startsWith("contact."))).toBe(false);
	});

	test("key sem prefixo tambem e aceita", () => {
		const lead = paraGhl(
			{
				...FORM,
				pipelineId: undefined,
				fields: [{ label: "Site", ghlFieldKey: "site" }],
			},
			{ site: "cliente.com.br" },
			last,
			conta,
		);
		expect(porChave(lead, "site")?.fieldValue).toBe("cliente.com.br");
	});

	test("nome vira firstName e compoe o nome da oportunidade", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
		);
		expect(lead.firstName).toBe("Ana");
		expect(lead.name).toBe("Contato — Ana");
	});

	// --- os campos básicos, SEM key: cada um cai no campo nativo ---

	test("os quatro campos básicos vão para os nativos sem pedir key", () => {
		// Todo formulário nasce com eles e nenhum tem `ghlFieldKey`. O editor não
		// deve precisar configurar nada para o lead chegar no contato.
		const form: FormularioDoSanity = {
			_id: "form-novo",
			title: "Novo",
			fields: [
				{ label: "Nome", type: "text", halfWidth: true },
				{
					label: "Empresa",
					type: "text",
					isBusinessName: true,
					halfWidth: true,
				},
				{ label: "E-mail", type: "email", halfWidth: true },
				{ label: "WhatsApp", type: "tel", halfWidth: true },
			],
		};
		const lead = paraGhl(
			form,
			{
				nome: "Ana Souza",
				empresa: "ACME Filmes",
				e_mail: "ana@cliente.com",
				whatsapp: "41999998888",
			},
			last,
			conta,
		);

		expect(lead.firstName).toBe("Ana Souza");
		expect(lead.businessName).toBe("ACME Filmes");
		expect(lead.email).toBe("ana@cliente.com");
		expect(lead.phone).toBe("41999998888");
		// Nada disso vira custom field: são todos nativos.
		expect(chavesDoFormulario(lead)).toEqual([]);
	});

	test("o tipo escolhido no Studio manda, mesmo com rótulo trocado", () => {
		// O editor escolhe “Nome/E-mail/Telefone/Empresa” no seletor; o rótulo é
		// só o que o visitante lê. “Seu nome” continua sendo `firstName`.
		const form: FormularioDoSanity = {
			_id: "f",
			title: "t",
			fields: [
				{ label: "Seu nome", tipo: "nome", type: "text" },
				{ label: "Fale com a gente", tipo: "email", type: "text" },
				{ label: "Celular", tipo: "telefone", type: "text" },
				{ label: "Onde você trabalha", tipo: "empresa", type: "text" },
			],
		};
		const lead = paraGhl(
			form,
			{
				seu_nome: "Ana",
				fale_com_a_gente: "ana@cliente.com",
				celular: "11999998888",
				onde_voce_trabalha: "ACME",
			},
			last,
			conta,
		);
		expect(lead.firstName).toBe("Ana");
		expect(lead.email).toBe("ana@cliente.com");
		expect(lead.phone).toBe("11999998888");
		expect(lead.businessName).toBe("ACME");
		// Nenhum dos básicos vira custom field, mesmo sem key.
		expect(chavesDoFormulario(lead)).toEqual([]);
	});

	test("formulário antigo, sem `tipo`, continua indo para os nativos", () => {
		// Compatibilidade: os três formulários já publicados não têm `tipo`.
		const form: FormularioDoSanity = {
			_id: "formContato",
			title: "Contato",
			fields: [
				{ label: "Nome", ghlFieldKey: "name", type: "text" },
				{ label: "Empresa", type: "text" },
				{ label: "WhatsApp", ghlFieldKey: "phone", type: "tel" },
				{ label: "E-mail corporativo", ghlFieldKey: "email", type: "email" },
			],
		};
		const lead = paraGhl(
			form,
			{
				nome: "Ana",
				empresa: "ACME",
				whatsapp: "1199",
				e_mail_corporativo: "ana@c.com",
			},
			last,
			conta,
		);
		expect(lead.firstName).toBe("Ana");
		expect(lead.businessName).toBe("ACME");
		expect(lead.phone).toBe("1199");
		expect(lead.email).toBe("ana@c.com");
		expect(chavesDoFormulario(lead)).toEqual([]);
	});

	test("e-mail e telefone não pedem key nem quando o rótulo é renomeado", () => {
		const form: FormularioDoSanity = {
			_id: "f",
			title: "t",
			fields: [
				{ label: "Seu contato", type: "email" },
				{ label: "Celular com DDD", type: "tel" },
			],
		};
		const lead = paraGhl(
			form,
			{ seu_contato: "ana@cliente.com", celular_com_ddd: "1199" },
			last,
			conta,
		);
		expect(lead.email).toBe("ana@cliente.com");
		expect(lead.phone).toBe("1199");
		expect(chavesDoFormulario(lead)).toEqual([]);
	});

	test("segundo e-mail do formulário só vira custom field se tiver key", () => {
		const form: FormularioDoSanity = {
			_id: "f",
			title: "t",
			fields: [
				{ label: "E-mail", type: "email" },
				{
					label: "E-mail alternativo",
					type: "email",
					ghlFieldKey: "email_alt",
				},
			],
		};
		const lead = paraGhl(
			form,
			{ e_mail: "ana@cliente.com", e_mail_alternativo: "ana2@cliente.com" },
			last,
			conta,
		);
		expect(lead.email).toBe("ana@cliente.com");
		expect(porChave(lead, "email_alt")?.fieldValue).toBe("ana2@cliente.com");
	});

	test("campo que nao esta no formulario nao vira campo no CRM", () => {
		const lead = paraGhl(
			{ ...FORM, fields: [{ label: "Cargo", ghlFieldKey: "contact.cargo" }] },
			{ cargo: "Diretora", "contact.cargo": "injetado" },
			last,
			conta,
		);
		// O valor vem do input declarado, nao de uma chave injetada no corpo.
		expect(porChave(lead, "cargo")?.fieldValue).toBe("Diretora");
		const outro = paraGhl(
			{ ...FORM, fields: [{ label: "Cargo", ghlFieldKey: "contact.cargo" }] },
			{ "contact.cargo": "injetado" },
			last,
			conta,
		);
		expect(porChave(outro, "cargo")).toBeUndefined();
	});

	test("só o campo do formulário vira custom field, sem prefixo", () => {
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", ghlFieldKey: "contact.nome" },
				{ label: "Cargo", ghlFieldKey: "contact.cargo" },
			],
		};
		const lead = paraGhl(form, { nome: "Ana", cargo: "Diretora" }, last, conta);
		expect(porChave(lead, "cargo")?.fieldValue).toBe("Diretora");
		// Nada além dos campos do formulário inventa key.
		expect(chavesDoFormulario(lead)).toEqual(["cargo"]);
	});

	test("utm e atribuição vão nas keys fixas do template, além do nativo", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
		);
		// Formato nativo (relatório do GHL) e as keys fixas (coluna no CRM) convivem.
		expect(porChave(lead, KEY_UTM_TERM)?.fieldValue).toBe("tenis");
		expect(porChave(lead, KEY_UTM_CONTENT)?.fieldValue).toBe("carrossel");
		expect(porChave(lead, KEY_ORIGEM)?.fieldValue).toBe("/lp/black");
		expect(lead.lastAttributionSource?.utmSource).toBe("fb_ads_black");
		// Nada além das keys fixas: nome de UTM livre não vira custom field.
		expect(chavesDoFormulario(lead)).toEqual([]);
	});

	test("pipeline do formulario vence o do site", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
		);
		expect(lead.pipelineId).toBe("pipeline-do-formulario");
	});

	test("sem pipeline no formulario, vale o do site", () => {
		const lead = paraGhl(
			{ ...FORM, pipelineId: undefined },
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
		);
		expect(lead.pipelineId).toBe("pipeline-do-site");
	});

	test("sem pipeline no formulario nem no site, o lead fica sem pipeline", () => {
		// Padrão do template: sem funil configurado, nenhuma oportunidade é aberta.
		const lead = paraGhl(
			{ ...FORM, pipelineId: undefined },
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			{ ...conta, pipelineId: undefined },
		);
		expect(lead.pipelineId).toBeUndefined();
	});

	test("pipeline global vazio não vence o formulário", () => {
		// `""` e `undefined` são a mesma coisa: o funil do formulário manda.
		const lead = paraGhl(
			{ ...FORM, pipelineId: "pipeline-da-lp" },
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			{ ...conta, pipelineId: "" },
		);
		expect(lead.pipelineId).toBe("pipeline-da-lp");
	});

	test("sem nome, a oportunidade nao fica sem rotulo", () => {
		const lead = paraGhl(FORM, { e_mail: "ana@cliente.com" }, last, conta);
		expect(lead.name).toBe("Contato — ana");
	});

	// --- empresa ---

	test("empresa do formulario vira businessName, sem virar campo personalizado", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com", empresa: "ACME" },
			last,
			conta,
		);
		expect(lead.businessName).toBe("ACME");
		// A empresa existe como empresa no GHL; repetir o nome num campo é dado
		// duplicado e mais um campo para o cliente manter.
		expect(porChave(lead, "empresa")).toBeUndefined();
	});

	test("campo marcado como empresa tambem vira businessName", () => {
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", ghlFieldKey: "contact.nome" },
				{
					label: "Onde trabalha",
					ghlFieldKey: "contact.empresa",
					isBusinessName: true,
				},
			],
		};
		const lead = paraGhl(
			form,
			{ nome: "Ana", onde_trabalha: "ACME" },
			last,
			conta,
		);
		expect(lead.businessName).toBe("ACME");
	});

	test("rotulo com mais palavras (Nome da empresa) tambem conta", () => {
		// Regressao: a versao anterior exigia a palavra exata, e este rotulo
		// passava batido — o lead chegava sem empresa, em silencio.
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", ghlFieldKey: "contact.nome" },
				{ label: "Nome da empresa", ghlFieldKey: "contact.empresa" },
			],
		};
		const lead = paraGhl(
			form,
			{ nome: "Ana", nome_da_empresa: "ACME" },
			last,
			conta,
		);
		expect(lead.businessName).toBe("ACME");
	});

	test("a empresa nao vai para a oportunidade como campo", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com", empresa: "ACME" },
			last,
			conta,
		);
		expect(lead.opportunityCustomFields ?? []).toEqual([]);
	});

	test("campo de empresa nao precisa de ghlFieldKey para ser encontrado", () => {
		// O campo de empresa vira `companyName` (nativo), nao campo personalizado.
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", type: "text" },
				{ label: "Nome da empresa", type: "text", isBusinessName: true },
			],
		};
		expect(campoDeEmpresa(form)?.name).toBe("nome_da_empresa");
	});

	test("o toggle vence o rotulo quando os dois apontam para campos diferentes", () => {
		// Antes o rotulo era consultado primeiro, e um formulario com dois campos
		// "empresa" escolhia o errado.
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Empresa do cliente", type: "text" },
				{ label: "Onde trabalha", type: "text", isBusinessName: true },
			],
		};
		expect(campoDeEmpresa(form)?.name).toBe("onde_trabalha");
	});

	test("empresa sem ghlFieldKey configurada continua criando a empresa", () => {
		// O valor nao depende de campo personalizado configurado no painel.
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", type: "text" },
				{ label: "Nome da empresa", type: "text", isBusinessName: true },
			],
		};
		const lead = paraGhl(
			form,
			{ nome: "Ana", nome_da_empresa: "ACME" },
			last,
			conta,
		);
		expect(lead.businessName).toBe("ACME");
		expect(porChave(lead, "empresa")).toBeUndefined();
	});

	test("formulario sem empresa nao inventa businessName", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
		);
		expect(lead.businessName).toBeUndefined();
	});

	test("campo do formulário vai para o custom field, com todas as entradas", () => {
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", ghlFieldKey: "contact.nome" },
				{ label: "Cargo", ghlFieldKey: "contact.cargo" },
				{ label: "Site", ghlFieldKey: "contact.site" },
			],
		};
		const lead = paraGhl(
			form,
			{ nome: "Ana", cargo: "Diretora", site: "acme.com" },
			last,
			conta,
		);
		expect(chavesDoFormulario(lead)).toEqual(["cargo", "site"]);
	});

	test("visita sem utm nao gera campo de utm", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			{ ...last, utms: undefined, term: undefined, content: undefined },
			conta,
		);
		expect(porChave(lead, KEY_UTM_TERM)).toBeUndefined();
		expect(porChave(lead, KEY_UTM_CONTENT)).toBeUndefined();
		// Sem UTM, a página de entrada continua sendo a origem da visita.
		expect(porChave(lead, KEY_ORIGEM)?.fieldValue).toBe("/lp/black");
	});

	test("utm_term e utm_content vêm do primeiro toque (antes do último)", () => {
		// A coluna no CRM é a campanha que trouxe a pessoa.
		const first = {
			...last,
			utms: { term: "tenis-primeiro", content: "carrossel-primeiro" },
			landing: "/lp/motin?utm_source=meta",
		};
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
			first,
		);
		expect(porChave(lead, KEY_UTM_TERM)?.fieldValue).toBe("tenis-primeiro");
		expect(porChave(lead, KEY_UTM_CONTENT)?.fieldValue).toBe(
			"carrossel-primeiro",
		);
	});

	test("origem é o caminho de entrada, sem domínio nem query", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			{
				...last,
				landing: "https://www.cliente.com.br/lp/motin?utm_source=meta&x=1",
			},
			conta,
		);
		expect(porChave(lead, KEY_ORIGEM)?.fieldValue).toBe("/lp/motin");
	});

	test("o campo do formulário vence a key fixa de mesmo nome", () => {
		// O GHL aplica o último valor da mesma key: a atribuição vai antes da lista
		// do formulário, então o valor digitado pelo visitante é o que fica.
		const form: FormularioDoSanity = {
			...FORM,
			fields: [{ label: "Termo", ghlFieldKey: "utm_term" }],
		};
		const lead = paraGhl(form, { termo: "digitado" }, last, conta);
		const doCampo = (lead.contactCustomFields ?? []).filter(
			(c) => c.key === KEY_UTM_TERM,
		);
		expect(doCampo.length).toBeGreaterThanOrEqual(1);
		expect(doCampo.at(-1)?.fieldValue).toBe("digitado");
	});

	// --- caminho nativo (attributionSource / lastAttributionSource) ---

	test("manda a atribuicao e as utms no formato nativo do GHL", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
		);
		expect(lead.lastAttributionSource).toMatchObject({
			url: "/lp/black",
			utmSource: "fb_ads_black",
			utmMedium: "cpc",
			utmContent: "carrossel",
			campaign: "black",
		});
		// A UTM não se repete em custom field: o caminho nativo é o único.
		expect(porChave(lead, "utm_source")).toBeUndefined();
	});

	test("primeiro toque e ultimo toque vao em campos diferentes", () => {
		const first = {
			...last,
			utms: { source: "google", medium: "cpc" },
			landing: "/origem",
		};
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			last,
			conta,
			first,
		);
		expect(lead.attributionSource?.utmSource).toBe("google");
		expect(lead.lastAttributionSource?.utmSource).toBe("fb_ads_black");
	});

	test("visita direta nao inventa atribuicao", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			undefined,
			conta,
		);
		expect(lead.attributionSource).toBeUndefined();
		expect(lead.lastAttributionSource).toBeUndefined();
	});

	test("sem utm, ainda manda url do toque e cai no medium classificado", () => {
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "ana@cliente.com" },
			{ ...last, utms: undefined, campaign: undefined },
			conta,
		);
		// `medium` e `utmMedium` sao a mesma informacao quando nao ha UTM; o
		// campo nativo do GHL so tem o slot de UTM.
		expect(lead.lastAttributionSource).toEqual({
			url: "/lp/black",
			utmMedium: "cpc",
		});
	});

	// --- campo sem key no Studio (todo formulario vindo do seed) ---

	test("campo sem ghlFieldKey usa a key padrao do ambiente", () => {
		// Era o caso real: formulario importado do seed vem sem key, o envio
		// pulava o campo e o valor chegava vazio no CRM, sem erro nenhum.
		const form: FormularioDoSanity = {
			...FORM,
			fields: [
				{ label: "Nome", ghlFieldKey: "contact.nome" },
				{ label: "Mensagem", type: "textarea" },
			],
		};
		const lead = paraGhl(
			form,
			{ nome: "Ana", mensagem: "Quero um filme" },
			last,
			conta,
			undefined,
			{ mensagem: () => "contact.mensagem" },
		);
		expect(porChave(lead, "mensagem")?.fieldValue).toBe("Quero um filme");
	});

	test("a key do Studio vence a do ambiente", () => {
		const form: FormularioDoSanity = {
			...FORM,
			fields: [{ label: "Mensagem", ghlFieldKey: "contact.recado" }],
		};
		const lead = paraGhl(form, { mensagem: "Oi" }, last, conta, undefined, {
			mensagem: () => "contact.mensagem",
		});
		expect(porChave(lead, "recado")?.fieldValue).toBe("Oi");
		expect(porChave(lead, "mensagem")).toBeUndefined();
	});

	test("campo sem key e sem padrao continua fora do CRM", () => {
		const form: FormularioDoSanity = {
			...FORM,
			fields: [{ label: "Cargo" }],
		};
		const lead = paraGhl(form, { cargo: "Diretora" }, last, conta);
		expect(chaves(lead)).not.toContain("cargo");
	});
});

describe("id_envio", () => {
	test("todo lead leva o carimbo do servidor", () => {
		const lead = paraGhl(FORM, { nome: "Ana", e_mail: "a@b.com" }, last, conta);
		const campo = porChave(lead, KEY_ID_ENVIO);
		expect(campo).toBeDefined();
		// ISO 8601 em UTC: ordenável como texto, sem ambiguidade de fuso.
		expect(campo?.fieldValue).toMatch(
			/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
		);
	});

	test("vem do relógio do servidor, não do formulário", () => {
		// O relógio é injetado: sem isso o teste dependeria do horário real.
		const lead = paraGhl(
			FORM,
			{ nome: "Ana", e_mail: "a@b.com" },
			last,
			conta,
			undefined,
			{ mensagem: () => undefined },
			() => new Date("2026-11-25T17:42:03.512Z"),
		);
		expect(porChave(lead, KEY_ID_ENVIO)?.fieldValue).toBe(
			"2026-11-25T17:42:03.512Z",
		);
	});

	test("aparece mesmo quando o formulário não tem nenhum campo personalizado", () => {
		// É o caso do formulário padrão: só os nativos, mais o carimbo e a
		// atribuição fixa do template.
		const lead = paraGhl(FORM, { nome: "Ana", e_mail: "a@b.com" }, last, conta);
		expect(chavesDoFormulario(lead)).toEqual([]);
		expect(porChave(lead, KEY_ID_ENVIO)).toBeDefined();
	});

	test("não colide com um campo do formulário de mesmo nome", () => {
		const form: FormularioDoSanity = {
			fields: [{ label: "Envio", ghlFieldKey: "contact.id_envio" }],
		};
		const lead = paraGhl(form, { envio: "manual" }, last, conta);
		const campos = (lead.contactCustomFields ?? []).filter(
			(c) => c.key === KEY_ID_ENVIO,
		);
		// Dois valores na mesma key: o GHL aplica o último. O carimbo vem por
		// último de propósito, então ele é o que fica.
		expect(campos.length).toBeGreaterThanOrEqual(1);
		expect(campos.at(-1)?.fieldValue).toMatch(/T.*Z$/);
	});
});
