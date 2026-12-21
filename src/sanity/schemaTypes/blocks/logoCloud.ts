import { ImagesIcon } from "@sanity/icons/Images";
import { defineArrayMember, defineField, defineType } from "sanity";
import { imageField } from "../fields";
import { camposDaSecao, sobrancelhaDaSecao } from "./sectionFields";

/**
 * Faixa de logos de clientes, em rolagem contínua (marquee).
 *
 * Cada item aceita **logo ou nome**: nem toda marca libera o arquivo da logo,
 * e muitas vezes o contrato só permite citar o nome. Com as duas opções, o
 * editor não precisa inventar imagem nem deixar a marca de fora.
 *
 * Nome sem logo vira um wordmark tipográfico — mesma altura da logo, para a
 * faixa não ficar irregular.
 */
export const logoCloud = defineType({
	name: "logoCloud",
	title: "Logos de clientes",
	type: "object",
	icon: ImagesIcon,
	fields: [
		sobrancelhaDaSecao(),
		defineField({ name: "heading", title: "Título", type: "string" }),
		defineField({
			name: "logos",
			title: "Marcas",
			type: "array",
			of: [
				defineArrayMember({
					type: "object",
					name: "logo",
					fields: [
						imageField({ name: "image", title: "Logo" }),
						defineField({
							name: "name",
							title: "Nome",
							description:
								"Aparece quando não há logo — ou como texto alternativo da imagem.",
							type: "string",
						}),
						defineField({ name: "url", title: "Site", type: "url" }),
					],
					validation: (rule) =>
						rule.custom((item) => {
							const valor = item as
								| { image?: { asset?: unknown }; name?: string }
								| undefined;
							return valor?.image?.asset || valor?.name?.trim()
								? true
								: "Informe a logo, o nome, ou os dois";
						}),
					preview: {
						select: { title: "name", media: "image" },
						prepare: ({ title, media }) => ({
							title: title || "Sem nome",
							subtitle: media ? "Logo" : "Somente o nome",
							media: media ?? ImagesIcon,
						}),
					},
				}),
			],
			validation: (rule) => rule.min(2),
		}),
		...camposDaSecao(),
	],
	preview: {
		select: { title: "heading", logos: "logos" },
		prepare: ({ title, logos }) => ({
			title: title || "Logos de clientes",
			subtitle: `${(logos ?? []).length} marca(s)`,
		}),
	},
});
