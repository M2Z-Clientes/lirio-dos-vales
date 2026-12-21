import { EnvelopeIcon } from "@sanity/icons/Envelope";
import { defineField, defineType } from "sanity";
import { CAMPOS_BASICOS, ehTipoBasico } from "../../camposBasicos";
import { AVISO_GHL_DESLIGADO, ghlAtivoNoStudio } from "../../estado-ghl";
import { imageField } from "../fields";
import { camposDaSecao, sobrancelhaDaSecao } from "./sectionFields";

let sequencia = 0;

/**
 * `initialValue` de array é avaliado a cada documento novo; por isso gera
 * `_key` novo em vez de reaproveitar a de outra linha.
 */
const camposIniciais = () =>
	CAMPOS_BASICOS.map((campo) => ({ ...campo, _key: `basico-${++sequencia}` }));

/**
 * O formulário criado no Studio: quais campos ele tem e a que campo do
 * GoHighLevel cada um vai.
 *
 * O `_id` deste documento é o que vira `form_name` no GA4 e o valor do campo
 * de formulário no GHL — por isso o formulário é um documento, e não um bloco
 * solto: o mesmo formulário aparece em várias páginas e no relatório é UM
 * formulário. Duplicar muda o `_id`, e é isso que separa as conversões.
 */
export const form = defineType({
	name: "form",
	title: "Formulário",
	type: "document",
	icon: EnvelopeIcon,

	/**
	 * Sem GHL configurado os campos continuam na tela — esconder faria o editor
	 * achar que o dado não existe —, mas ganham um aviso e viram somente
	 * leitura: o valor não teria efeito nenhum.
	 */
	fields: [
		...(ghlAtivoNoStudio()
			? []
			: [
					defineField({
						name: "avisoGhlDesligado",
						title: "GoHighLevel desligado",
						type: "string",
						readOnly: true,
						description: AVISO_GHL_DESLIGADO,
						// Não é dado: é aviso. Aparece vazio, só com a descrição.
						initialValue: "—",
					}),
				]),
		defineField({
			name: "title",
			title: "Nome do formulário",
			description:
				"Aparece no Studio e no relatório. Mudar o texto aqui não parte o histórico — quem identifica é o ID do documento.",
			type: "string",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "description",
			title: "Descrição",
			description:
				"Aparece no site acima do formulário, no lugar do título do bloco. Diferente do nome, é texto para o visitante ler — ex.: “Preencha e retornamos em um dia útil.”",
			type: "text",
			rows: 3,
		}),
		defineField({
			name: "fields",
			title: "Campos",
			description:
				"Nome, E-mail e WhatsApp já vêm prontos e não pedem key: eles vão para os campos nativos do GoHighLevel. Empresa é opcional — adicione se o CRM do cliente usa. Os demais campos precisam de um ID de campo personalizado para o valor chegar lá.",
			type: "array",
			of: [{ type: "formField" }],
			// Formulário novo nasce com os campos básicos na ordem da tela.
			initialValue: camposIniciais,
			validation: (rule) =>
				rule
					.required()
					.min(1)
					.custom((campos) => {
						const lista = (campos ?? []) as Array<{
							tipo?: string | null;
							type?: string | null;
						}>;
						// Só o que o contato do GoHighLevel exige para existir: um e-mail ou
						// um telefone. Sem nenhum dos dois o upsert não identifica ninguém e o
						// lead se perde em silêncio. O resto, inclusive empresa, é escolha.
						const identifica = lista.some((campo) => {
							const tipo = campo?.tipo;
							if (tipo === "email" || tipo === "telefone") return true;
							if (ehTipoBasico(tipo)) return false;
							return campo?.type === "email" || campo?.type === "tel";
						});
						return identifica
							? true
							: "O formulário precisa de um campo E-mail ou Telefone: é por ele que o contato é identificado no GoHighLevel.";
					}),
		}),
		defineField({
			name: "successMessage",
			title: "Mensagem após o envio",
			type: "string",
			initialValue: "Recebemos seu contato. Retornaremos em breve.",
		}),
		defineField({
			name: "submitLabel",
			title: "Texto do botão",
			type: "string",
			initialValue: "Enviar",
		}),
		defineField({
			name: "pipelineId",
			title: "Pipeline do GoHighLevel",
			description: ghlAtivoNoStudio()
				? "Opcional. Oportunidade de formulários diferentes pode entrar em funis diferentes. Em branco, vale o funil do site (variável GHL_PIPELINE_ID)."
				: AVISO_GHL_DESLIGADO,
			type: "string",
			readOnly: !ghlAtivoNoStudio(),
		}),
	],
	preview: {
		select: { title: "title", fields: "fields" },
		prepare: ({ title, fields }) => ({
			title: title || "Sem nome",
			subtitle: `${(fields ?? []).length} campo(s)`,
		}),
	},
});

/**
 * O bloco que põe o formulário na página.
 *
 * Nada aqui duplica o formulário: o bloco escolhe o documento `form` e desenha
 * título, texto e campos. Lado a lado **dos campos** é decisão do campo
 * (`halfWidth`), não deste bloco — antes havia aqui um "Formato: lado a lado"
 * que só estreitava a seção, sem pôr campo nenhum ao lado de outro.
 */
export const formSection = defineType({
	name: "formSection",
	title: "Formulário",
	type: "object",
	icon: EnvelopeIcon,
	fields: [
		defineField({
			name: "form",
			title: "Formulário",
			description:
				"Criado em Formulários, não aqui. O mesmo formulário pode ser usado em várias páginas.",
			type: "reference",
			to: [{ type: "form" }],
			validation: (rule) => rule.required(),
		}),
		sobrancelhaDaSecao(),
		defineField({
			name: "heading",
			title: "Título",
			type: "string",
		}),
		defineField({
			name: "text",
			title: "Texto",
			type: "text",
			rows: 3,
		}),
		imageField({
			name: "image",
			title: "Foto ao lado",
			description:
				"Com foto, o bloco ocupa a largura toda: a foto de um lado, o formulário do outro. Sem foto, o formulário fica centralizado.",
		}),
		defineField({
			name: "imageHeading",
			title: "Título sobre a foto",
			type: "string",
			hidden: ({ parent }) => !(parent as { image?: { asset?: unknown } })?.image?.asset,
		}),
		defineField({
			name: "imageText",
			title: "Frase sobre a foto",
			description: "Aparece em itálico, abaixo do título da foto.",
			type: "text",
			rows: 2,
			hidden: ({ parent }) => !(parent as { image?: { asset?: unknown } })?.image?.asset,
		}),
		...camposDaSecao(),
	],
	preview: {
		select: { form: "form.title" },
		prepare: ({ form }) => ({
			title: form || "Formulário não escolhido",
		}),
	},
});
