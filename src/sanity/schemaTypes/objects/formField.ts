import { defineField, defineType } from "sanity";
import { ehTipoBasico } from "../../camposBasicos";
import { AVISO_GHL_DESLIGADO, ghlAtivoNoStudio } from "../../estado-ghl";

/**
 * Um campo do formulário.
 *
 * Dois caminhos, e a escolha é uma só: o usuário deste campo já existe no
 * GoHighLevel (Nome, E-mail, Telefone, Empresa) ou não.
 *
 * - **Existe** → escolhe o tipo básico. O valor vai para o campo NATIVO do
 *   contato (`firstName`/`email`/`phone`/`companyName`) e a key some da tela:
 *   ninguém precisa saber a key de um campo que a conta já tem.
 * - **Não existe** → é campo personalizado: informa a **key**
 *   (Settings → Custom Fields → "Key"), por exemplo `contact.cargo`. A key é a
 *   mesma em qualquer sub-account; o id muda a cada location.
 *
 * A API aceita a key com ou sem o prefixo do modelo, mas key que não existe na
 * conta é IGNORADA, sem erro — por isso o campo pede a key.
 */
export const formField = defineType({
	name: "formField",
	title: "Campo do formulário",
	type: "object",
	// Escolher um tipo básico preenche rótulo e tipo do input. Editar o rótulo
	// depois é permitido: o destino é o tipo básico, não o texto.
	fields: [
		defineField({
			name: "tipo",
			title: "Tipo",
			description:
				"Se o dado já existe no GoHighLevel (nome, e-mail, telefone, empresa), escolha aqui: vai para o campo nativo e não pede key. Para qualquer outro dado, escolha “Campo personalizado”.",
			type: "string",
			options: {
				layout: "radio",
				direction: "horizontal",
				list: [
					{ title: "Nome", value: "nome" },
					{ title: "E-mail", value: "email" },
					{ title: "Telefone", value: "telefone" },
					{ title: "Empresa", value: "empresa" },
					{ title: "Campo personalizado", value: "custom" },
				],
			},
			initialValue: "custom",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "label",
			title: "Rótulo",
			description:
				"O que a pessoa lê no formulário. Em um tipo básico já vem pronto; pode trocar (ex.: “Seu nome”, “Celular”).",
			type: "string",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "placeholder",
			title: "Texto de exemplo",
			description:
				"Aparece apagado dentro do campo (ex.: “seu@email.com”). Na lista de opções, é o convite (ex.: “Selecione a área”).",
			type: "string",
		}),
		defineField({
			name: "ghlFieldKey",
			title: "Key do campo no GoHighLevel",
			description: ghlAtivoNoStudio()
				? "Painel do GoHighLevel → Settings → Custom Fields → coluna Key (ex.: contact.cargo)."
				: AVISO_GHL_DESLIGADO,
			type: "string",
			// Campo básico vai para o nativo do contato: não tem key a informar.
			hidden: ({ parent }) => ehTipoBasico((parent as { tipo?: string })?.tipo),
			readOnly: !ghlAtivoNoStudio(),
			validation: (rule) =>
				rule.custom<string>((valor, { parent }) => {
					// Sem CRM configurado a key não tem destino: cobrá-la travaria a
					// publicação de um formulário que funciona. O aviso no campo explica.
					if (!ghlAtivoNoStudio()) return true;
					const campo = parent as { tipo?: string };
					if (ehTipoBasico(campo?.tipo)) {
						return valor
							? "Campo básico não usa key: deixe em branco (troque o tipo para “Campo personalizado” se quiser uma key)"
							: true;
					}
					if (!valor) return "Informe a key do campo no GoHighLevel";
					return /^(?:(?:contact|opportunity)\.)?[a-z0-9_]+$/i.test(valor)
						? true
						: "key do GoHighLevel: letras, números e _, como contact.cargo";
				}),
		}),
		defineField({
			name: "type",
			title: "Tipo do campo na tela",
			description:
				"Em um tipo básico já vem definido (e-mail, telefone ou texto). Mude só para campos personalizados.",
			type: "string",
			options: {
				layout: "radio",
				direction: "horizontal",
				list: [
					{ title: "Texto", value: "text" },
					{ title: "E-mail", value: "email" },
					{ title: "Telefone", value: "tel" },
					{ title: "Texto longo", value: "textarea" },
					{ title: "Lista de opções", value: "select" },
				],
			},
			initialValue: "text",
			hidden: ({ parent }) => ehTipoBasico((parent as { tipo?: string })?.tipo),
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "required",
			title: "Obrigatório",
			type: "boolean",
			initialValue: false,
		}),
		defineField({
			name: "options",
			title: "Opções da lista",
			description:
				"Só para o tipo Lista. Uma opção por linha. A primeira opção aparece como o texto de convite (ex.: “Selecione”).",
			type: "array",
			of: [{ type: "string" }],
			options: { layout: "tags" },
			hidden: ({ parent }) => {
				const campo = parent as { tipo?: string; type?: string };
				return ehTipoBasico(campo?.tipo) || campo?.type !== "select";
			},
			validation: (rule) =>
				rule.custom<string[]>((opcoes, { parent }) => {
					const campo = parent as { tipo?: string; type?: string };
					if (ehTipoBasico(campo?.tipo) || campo?.type !== "select")
						return true;
					return (opcoes ?? []).filter(Boolean).length >= 2
						? true
						: "Uma lista precisa de pelo menos duas opções";
				}),
		}),
		defineField({
			name: "halfWidth",
			title: "Meia largura",
			description:
				"Dois campos seguidos com esta opção ficam lado a lado. No celular voltam a ocupar a linha inteira. Texto longo nunca divide a linha.",
			type: "boolean",
			initialValue: false,
			hidden: ({ parent }) =>
				(parent as { type?: string })?.type === "textarea",
		}),
		defineField({
			// Legado: antes de existir o tipo “Empresa”, a empresa era marcada aqui.
			// Continua aceito para os formulários salvos; some da tela porque o tipo
			// básico “Empresa” já diz o mesmo.
			name: "isBusinessName",
			title: "É a empresa do lead (antigo)",
			description:
				"Substituído pelo tipo “Empresa”. Use o campo Tipo para marcar a empresa do lead.",
			type: "boolean",
			readOnly: true,
			hidden: ({ parent }) =>
				(parent as { isBusinessName?: boolean })?.isBusinessName !== true,
		}),
		defineField({
			name: "tags",
			title: "Tags no contato",
			description:
				"Nomes curtos, em inglês, combinados com a liderança. Eles dizem ao GoHighLevel o que fazer com o contato (por exemplo, mover de pipeline, enviar sequência). Sem tag, o valor só fica registrado no campo.",
			type: "array",
			of: [{ type: "string" }],
			options: { layout: "tags" },
		}),
	],
	preview: {
		select: {
			title: "label",
			tipo: "tipo",
			type: "type",
			required: "required",
		},
		prepare: ({ title, tipo, type, required }) => ({
			title: title || "Sem rótulo",
			subtitle: `${tipo && tipo !== "custom" ? `básico: ${tipo}` : (type ?? "texto")}${
				required ? " · obrigatório" : ""
			}`,
		}),
	},
});
