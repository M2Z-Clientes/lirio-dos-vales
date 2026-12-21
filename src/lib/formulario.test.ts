import { describe, expect, test } from "bun:test";
import {
	camposVisiveis,
	chaveDoFormulario,
	destinoNoGhl,
	type FormularioDoSanity,
	keyDoCampo,
	nomeDoCampo,
	validarValores,
} from "./formulario";

const FORM: FormularioDoSanity = {
	_id: "form-contato",
	title: "Contato",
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
			label: "Qual é o seu desafio?",
			ghlFieldKey: "contact.desafio",
			type: "textarea",
		},
	],
};

/** Formulário com o campo de empresa, que é obrigatório por regra. */
const FORM2: FormularioDoSanity = {
	...FORM,
	fields: [
		...(FORM.fields ?? []),
		{ label: "Empresa", ghlFieldKey: "contact.empresa" },
	],
};

describe("nomeDoCampo", () => {
	test("vira um atalho estavel, sem acento nem espaco", () => {
		expect(nomeDoCampo("Nome", 0)).toBe("nome");
		expect(nomeDoCampo("Qual é o seu desafio?", 3)).toBe(
			"qual_e_o_seu_desafio",
		);
	});

	test("rotulo vazio ainda gera chave unica", () => {
		expect(nomeDoCampo("", 2)).toBe("campo_3");
		expect(nomeDoCampo("!!!", 0)).toBe("campo_1");
	});
});

describe("keyDoCampo", () => {
	test("tira o prefixo do modelo, que a API ignora", () => {
		expect(keyDoCampo("contact.empresa")).toBe("empresa");
		expect(keyDoCampo("opportunity.empresa")).toBe("empresa");
		expect(keyDoCampo("empresa")).toBe("empresa");
	});

	test("so espaco ou vazio devolve undefined", () => {
		expect(keyDoCampo("  ")).toBeUndefined();
		expect(keyDoCampo(undefined)).toBeUndefined();
	});
});

describe("camposVisiveis", () => {
	test("so entrega o que desenha a tela, sem key do GHL", () => {
		const campos = camposVisiveis(FORM);
		expect(campos).toHaveLength(4);
		expect(campos[1]).toEqual({
			name: "e_mail",
			label: "E-mail",
			type: "email",
			required: true,
			halfWidth: false,
		});
		// A key do GHL nao pode vazar para o navegador.
		expect(JSON.stringify(campos)).not.toContain("contact.email");
	});

	test("campo sem key no GHL continua na tela, mas sem destino no CRM", () => {
		// O editor precisa ver o que falta; quem decide se o valor vai para o
		// GoHighLevel é `destinoNoGhl`, no servidor.
		const form = { fields: [{ label: "Sem key", ghlFieldKey: "" }] };
		expect(camposVisiveis(form)).toHaveLength(1);
		expect(destinoNoGhl(form).size).toBe(0);
	});

	test("tipo desconhecido cai para texto", () => {
		const campos = camposVisiveis({
			fields: [{ label: "X", ghlFieldKey: "x", type: "date" }],
		});
		expect(campos[0]?.type).toBe("text");
	});
});

describe("destinoNoGhl", () => {
	test("devolve a key sem prefixo, por nome do input", () => {
		const destino = destinoNoGhl(FORM);
		expect(destino.get("nome")).toBe("nome");
		expect(destino.get("qual_e_o_seu_desafio")).toBe("desafio");
	});
});

describe("validarValores", () => {
	test("campo obrigatorio vazio e erro", () => {
		const erros = validarValores(FORM, { nome: "  ", e_mail: "a@b.com" });
		expect(erros.nome).toBeDefined();
	});

	test("e-mail malformado e erro, mesmo quando opcional", () => {
		const erros = validarValores(FORM, { nome: "Ana", e_mail: "nao-e-email" });
		expect(erros.e_mail).toBe("E-mail inválido");
	});

	test("formulario valido nao tem erro", () => {
		const erros = validarValores(FORM, {
			nome: "Ana",
			e_mail: "ana@cliente.com.br",
			telefone: "11999998888",
		});
		expect(erros).toEqual({});
	});

	test("campo fora do formulario e ignorado, nao vira erro", () => {
		const erros = validarValores(FORM, {
			nome: "Ana",
			e_mail: "ana@cliente.com.br",
			"contact.empresa": "injetado",
		});
		expect(erros).toEqual({});
	});

	test("empresa NAO e obrigatoria: e campo como qualquer outro", () => {
		// Sem a marca de obrigatorio no Studio, o lead chega sem empresa — e o
		// envio ao GHL nao depende dela (o contato sai igual, so sem o registro
		// em `businesses`).
		const erros = validarValores(FORM2, {
			nome: "Ana",
			e_mail: "ana@cliente.com",
		});
		expect(erros.empresa).toBeUndefined();
		expect(erros).toEqual({});
	});

	test("empresa marcada como obrigatoria no Studio e cobrada", () => {
		const form: FormularioDoSanity = {
			...FORM2,
			fields: [
				...(FORM2.fields ?? []).filter((c) => c?.label !== "Empresa"),
				{ label: "Empresa", tipo: "empresa", required: true },
			],
		};
		const erros = validarValores(form, {
			nome: "Ana",
			e_mail: "ana@cliente.com",
		});
		expect(erros.empresa).toBe("Campo obrigatório");
	});

	test("com empresa preenchida, nao ha erro", () => {
		const erros = validarValores(FORM2, {
			nome: "Ana",
			e_mail: "ana@cliente.com",
			empresa: "ACME",
		});
		expect(erros).toEqual({});
	});
});

describe("select", () => {
	test("lista vira campo select com as opcoes do Studio", () => {
		const campos = camposVisiveis({
			fields: [
				{
					label: "Qual serviço?",
					type: "select",
					options: ["Institucional", "Produto", "Case"],
				},
			],
		});
		expect(campos[0]?.type).toBe("select");
		expect(campos[0]?.options).toEqual(["Institucional", "Produto", "Case"]);
	});

	test("lista com menos de duas opcoes some da tela", () => {
		// Um `<select>` com zero opções é impossível de preencher: melhor não
		// desenhar do que travar o envio.
		const campos = camposVisiveis({
			fields: [{ label: "X", type: "select", options: ["so uma"] }],
		});
		expect(campos).toHaveLength(0);
	});

	test("valor fora das opcoes e recusado no servidor", () => {
		// Sem isso, um valor inventado no DevTools entra no CRM como se fosse
		// resposta do visitante.
		const form: FormularioDoSanity = {
			fields: [
				{
					label: "Serviço",
					type: "select",
					required: true,
					options: ["Institucional", "Produto"],
				},
			],
		};
		expect(validarValores(form, { servico: "injetado" })).toEqual({
			servico: "Opção inválida",
		});
		expect(validarValores(form, { servico: "Produto" })).toEqual({});
	});
});

describe("chaveDoFormulario", () => {
	test("tira o prefixo de rascunho", () => {
		expect(chaveDoFormulario({ _id: "drafts.form-contato" })).toBe(
			"form-contato",
		);
		expect(chaveDoFormulario({ _id: "form-contato" })).toBe("form-contato");
	});
});
