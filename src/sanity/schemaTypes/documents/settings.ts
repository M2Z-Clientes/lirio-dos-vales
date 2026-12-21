import { CogIcon } from "@sanity/icons/Cog";
import { defineArrayMember, defineField, defineType } from "sanity";
import { imageField } from "../fields";

const REDES = [
	{ title: "Instagram", value: "instagram" },
	{ title: "Facebook", value: "facebook" },
	{ title: "LinkedIn", value: "linkedin" },
	{ title: "YouTube", value: "youtube" },
	{ title: "TikTok", value: "tiktok" },
	{ title: "X (Twitter)", value: "x" },
];

export const settings = defineType({
	name: "settings",
	title: "Configurações do site",
	type: "document",
	icon: CogIcon,
	groups: [
		{ name: "identidade", title: "Identidade", default: true },
		{ name: "contato", title: "Contato" },
		{ name: "seo", title: "SEO padrão" },
		{ name: "naoEncontrada", title: "Página não encontrada" },
	],
	fields: [
		defineField({
			name: "siteName",
			title: "Nome do site",
			type: "string",
			group: "identidade",
			validation: (rule) => rule.required(),
		}),
		{ ...imageField({ name: "logo", title: "Logo" }), group: "identidade" },
		{
			...imageField({
				name: "logoLight",
				title: "Logo para fundo escuro",
				description:
					"Usada no cabeçalho quando o fundo é escuro. Em branco, vale a logo acima.",
			}),
			group: "identidade",
		},
		defineField({
			name: "phone",
			title: "Telefone",
			type: "string",
			group: "contato",
		}),
		defineField({
			name: "email",
			title: "E-mail",
			type: "string",
			group: "contato",
			validation: (rule) => rule.email(),
		}),
		defineField({
			name: "whatsapp",
			title: "WhatsApp",
			description: "Só números, com 55 e DDD. Ex.: 5541999990000",
			type: "string",
			group: "contato",
			validation: (rule) =>
				rule.regex(/^55\d{10,11}$/, { name: "55 + DDD + número" }),
		}),
		defineField({
			name: "address",
			title: "Endereço",
			type: "text",
			rows: 3,
			group: "contato",
		}),
		defineField({
			name: "socialLinks",
			title: "Redes sociais",
			type: "array",
			group: "contato",
			of: [
				defineArrayMember({
					type: "object",
					name: "socialLink",
					fields: [
						defineField({
							name: "network",
							title: "Rede",
							type: "string",
							options: { list: REDES },
							validation: (rule) => rule.required(),
						}),
						defineField({
							name: "url",
							title: "Endereço",
							type: "url",
							validation: (rule) => rule.required(),
						}),
					],
					preview: { select: { title: "network", subtitle: "url" } },
				}),
			],
		}),
		defineField({
			name: "seo",
			title: "SEO padrão",
			description: "Usado em toda página que não preencher o próprio SEO.",
			type: "seo",
			group: "seo",
			options: { collapsible: false },
		}),
		defineField({
			name: "notFoundTitle",
			title: "Título",
			type: "string",
			group: "naoEncontrada",
			initialValue: "Página não encontrada",
		}),
		defineField({
			name: "notFoundText",
			title: "Texto",
			type: "text",
			rows: 2,
			group: "naoEncontrada",
			initialValue: "O endereço pode ter mudado ou não existir mais.",
		}),
	],
	preview: { prepare: () => ({ title: "Configurações do site" }) },
});
