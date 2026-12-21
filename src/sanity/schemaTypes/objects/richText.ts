import { defineArrayMember, defineField, defineType } from "sanity";
import { altField } from "../fields";

/**
 * Texto rico das seções. H1 fica de fora de propósito: o título da
 * página já é o H1, e um segundo H1 no corpo atrapalha SEO e acessibilidade.
 */
export const richText = defineType({
	name: "richText",
	title: "Texto",
	type: "array",
	of: [
		defineArrayMember({
			type: "block",
			styles: [
				{ title: "Parágrafo", value: "normal" },
				{ title: "Título 2", value: "h2" },
				{ title: "Título 3", value: "h3" },
				{ title: "Título 4", value: "h4" },
				{ title: "Citação", value: "blockquote" },
			],
			lists: [
				{ title: "Lista", value: "bullet" },
				{ title: "Lista numerada", value: "number" },
			],
			marks: {
				decorators: [
					{ title: "Negrito", value: "strong" },
					{ title: "Itálico", value: "em" },
				],
				annotations: [
					defineArrayMember({
						name: "link",
						title: "Link",
						type: "object",
						fields: [
							defineField({
								name: "href",
								title: "Endereço",
								type: "url",
								validation: (rule) =>
									rule
										.required()
										.uri({
											scheme: ["http", "https", "mailto", "tel"],
											allowRelative: true,
										}),
							}),
						],
					}),
				],
			},
		}),
		defineArrayMember({
			name: "image",
			title: "Imagem",
			type: "image",
			options: { hotspot: true },
			fields: [
				altField,
				defineField({ name: "caption", title: "Legenda", type: "string" }),
			],
		}),
	],
});
