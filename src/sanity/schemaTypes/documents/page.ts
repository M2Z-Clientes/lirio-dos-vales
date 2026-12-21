import { DocumentIcon } from "@sanity/icons/Document";
import { defineField, defineType, getPublishedId } from "sanity";
import { apiVersion } from "../../env";
import { hrefFor } from "../../routes";

/** Caminhos que já são rotas do Astro: uma página com esse slug nunca apareceria. */
const SLUGS_RESERVADOS = ["studio", "api"];

/**
 * Subpágina tem um nível só (/mae/filha): a rota do Astro e o menu de
 * subpáginas do cabeçalho e do rodapé contam com isso.
 */
const PAGINAS_DE_PRIMEIRO_NIVEL = "!defined(parent) && _id != $id";

export const page = defineType({
	name: "page",
	title: "Página",
	type: "document",
	icon: DocumentIcon,
	fields: [
		defineField({
			name: "title",
			title: "Título",
			type: "string",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "slug",
			title: "Endereço",
			description: "Parte final da URL. Ex.: sobre → site.com.br/sobre",
			type: "slug",
			options: { source: "title" },
			validation: (rule) =>
				rule
					.required()
					.custom((slug, { document }) =>
						!document?.parent &&
						slug?.current &&
						SLUGS_RESERVADOS.includes(slug.current)
							? `"${slug.current}" é reservado pelo site`
							: true,
					),
		}),
		defineField({
			name: "parent",
			title: "Página-mãe",
			description:
				"Deixe vazio para uma página de primeiro nível. Preenchido, a página vira subpágina: site.com.br/servicos/consultoria",
			type: "reference",
			to: [{ type: "page" }],
			options: {
				filter: ({ document }) => ({
					filter: PAGINAS_DE_PRIMEIRO_NIVEL,
					params: { id: getPublishedId(document._id) },
				}),
			},
			validation: (rule) =>
				rule.custom(async (parent, { document, getClient }) => {
					if (!parent || !document) return true;
					const subpaginas = await getClient({ apiVersion }).fetch<number>(
						`count(*[_type == "page" && parent._ref == $id])`,
						{ id: getPublishedId(document._id) },
					);
					return subpaginas > 0
						? "Esta página já tem subpáginas, por isso não pode ser subpágina de outra"
						: true;
				}),
		}),
		defineField({
			name: "menuOrder",
			title: "Ordem no menu",
			description:
				"Posição entre as subpáginas da mesma página-mãe no cabeçalho e no rodapé. Menor aparece primeiro.",
			type: "number",
			hidden: ({ document }) => !document?.parent,
			validation: (rule) => rule.integer().min(0),
		}),
		defineField({ name: "sections", title: "Seções", type: "pageBuilder" }),
		defineField({ name: "seo", type: "seo" }),
	],
	preview: {
		select: {
			title: "title",
			slug: "slug.current",
			parentSlug: "parent.slug.current",
		},
		prepare: ({ title, slug, parentSlug }) => ({
			title,
			subtitle: hrefFor({ _type: "page", slug, parentSlug }) ?? "sem endereço",
		}),
	},
});
