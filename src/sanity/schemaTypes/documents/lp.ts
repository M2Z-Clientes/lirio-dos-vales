import { RocketIcon } from "@sanity/icons/Rocket";
import { defineField, defineType } from "sanity";

/** Caminhos que já são rota do site: uma LP com esse slug nunca apareceria. */
const SLUGS_RESERVADOS = ["studio", "api", "lp", "sitemap.xml", "robots.txt"];

/**
 * Landing page. Mora em `/lp/<slug>` e é montada com os **mesmos blocos** da
 * Home e das Páginas: o que o editor aprendeu no site vale na LP.
 *
 * A diferença é o que ela não tem: cabeçalho e rodapé do site são opcionais
 * (`showHeader` / `showFooter`). Sem eles, a página é só o conteúdo — como
 * uma LP de campanha precisa ser —, e o botão flutuante de WhatsApp continua.
 * Por baixo do bloco, o mesmo Layout, a mesma medição e o mesmo `/api/lead`.
 */
export const lp = defineType({
	name: "lp",
	title: "Landing page",
	type: "document",
	icon: RocketIcon,
	groups: [
		{ name: "conteudo", title: "Conteúdo", default: true },
		{ name: "pagina", title: "Página" },
		{ name: "seo", title: "SEO" },
	],
	fields: [
		defineField({
			name: "title",
			title: "Nome",
			description:
				"Nome interno, para reconhecer a LP na lista. Pode ser diferente do título da página.",
			type: "string",
			group: "conteudo",
			validation: (rule) => rule.required(),
		}),
		defineField({
			name: "slug",
			title: "Endereço",
			description:
				"Parte final da URL. Ex.: black-friday → site.com.br/lp/black-friday",
			type: "slug",
			group: "conteudo",
			options: { source: "title" },
			validation: (rule) =>
				rule
					.required()
					.custom((slug) =>
						slug?.current && SLUGS_RESERVADOS.includes(slug.current)
							? `"${slug.current}" é reservado pelo site`
							: true,
					),
		}),
		defineField({
			name: "sections",
			title: "Seções",
			description: "Os mesmos blocos de Home e Páginas.",
			type: "pageBuilder",
			group: "conteudo",
		}),
		defineField({
			name: "showHeader",
			title: "Mostrar o cabeçalho do site",
			description:
				"Desligue para uma LP de campanha, sem menu. O botão flutuante de WhatsApp continua.",
			type: "boolean",
			group: "pagina",
			initialValue: false,
		}),
		defineField({
			name: "showFooter",
			title: "Mostrar o rodapé do site",
			type: "boolean",
			group: "pagina",
			initialValue: false,
		}),
		defineField({
			name: "seo",
			title: "SEO",
			type: "seo",
			group: "seo",
			options: { collapsible: false },
		}),
	],
	orderings: [
		{
			title: "Nome",
			name: "titleAsc",
			by: [{ field: "title", direction: "asc" }],
		},
	],
	preview: {
		select: { title: "title", slug: "slug.current" },
		prepare: ({ title, slug }) => ({
			title,
			subtitle: slug ? `/lp/${slug}` : "sem endereço",
		}),
	},
});
