import { LinkIcon } from "@sanity/icons/Link";
import { defineField, defineType } from "sanity";
import { eventoDeBotaoValido } from "@/lib/tracking/evento";

function emBotao(path: readonly unknown[] | undefined) {
	return path?.some((segment) => segment === "cta") ?? false;
}

/** Tipos que viram rota no site — link interno só aponta para eles. */
const DESTINOS_INTERNOS = ["home", "page", "lp"];

export const link = defineType({
	name: "link",
	type: "object",
	icon: LinkIcon,
	fields: [
		defineField({
			name: "label",
			title: "Texto",
			type: "string",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "linkType",
			title: "Tipo",
			type: "string",
			options: {
				list: [
					{ title: "Página do site", value: "internal" },
					{ title: "Endereço externo", value: "external" },
					{ title: "Âncora nesta página", value: "anchor" },
				],
				layout: "radio",
				direction: "horizontal",
			},
			initialValue: "internal",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "internal",
			title: "Página",
			type: "reference",
			to: DESTINOS_INTERNOS.map((type) => ({ type })),
			hidden: ({ parent }) => parent?.linkType !== "internal",
			validation: (rule) =>
				rule.custom((value, { parent }) =>
					(parent as { linkType?: string })?.linkType === "internal" && !value
						? "Escolha a página"
						: true,
				),
		}),
		defineField({
			name: "showSubpages",
			title: "Mostrar subpáginas",
			description: "Abre as subpáginas desta página neste item do menu.",
			type: "boolean",
			initialValue: false,
			hidden: ({ parent, path }) =>
				!path.some((segment) => segment === "navigation") ||
				parent?.linkType !== "internal",
		}),
		defineField({
			name: "external",
			title: "Endereço",
			type: "url",
			hidden: ({ parent }) => parent?.linkType !== "external",
			validation: (rule) =>
				rule
					.uri({ scheme: ["http", "https", "mailto", "tel"] })
					.custom((value, { parent }) =>
						(parent as { linkType?: string })?.linkType === "external" && !value
							? "Informe o endereço"
							: true,
					),
		}),
		defineField({
			name: "anchor",
			title: "Âncora",
			description:
				"Rola até uma seção desta mesma página. Escreva # e o nome que a seção tem em “Âncora da seção”. Ex.: #essencia",
			type: "string",
			hidden: ({ parent }) => parent?.linkType !== "anchor",
			validation: (rule) =>
				rule.custom((value, { parent }) => {
					if ((parent as { linkType?: string })?.linkType !== "anchor")
						return true;
					if (!value) return "Informe a âncora";
					return /^#[A-Za-z][A-Za-z0-9_-]*$/.test(value)
						? true
						: "Comece com # e use letras, números e hífen. Ex.: #essencia";
				}),
		}),
		defineField({
			name: "eventName",
			title: "Nome do evento",
			description:
				"Nome deste botão no GA4. Exemplo: click_orcamento. Só letras minúsculas, números e _. Não altere depois de publicado: o histórico parte. Um link de WhatsApp continua no evento fixo click_whatsapp.",
			type: "string",
			hidden: ({ path }) => !emBotao(path),
			validation: (rule) =>
				rule.custom((value, { path }) => {
					if (!emBotao(path)) return true;
					if (typeof value !== "string" || !value)
						return "Informe o nome do evento";
					if (!eventoDeBotaoValido(value)) {
						return "Use click_, só letras minúsculas, números e _, no máximo 40 caracteres. click_whatsapp é reservado.";
					}
					return true;
				}),
		}),
	],
	preview: {
		select: {
			title: "label",
			internal: "internal.title",
			external: "external",
			eventName: "eventName",
		},
		prepare: ({ title, internal, external, eventName }) => ({
			title,
			subtitle: [eventName, internal ?? external].filter(Boolean).join(" · "),
		}),
	},
});
