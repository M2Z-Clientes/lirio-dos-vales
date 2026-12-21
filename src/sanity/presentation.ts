import {
	defineDocuments,
	defineLocations,
	type PresentationPluginOptions,
} from "sanity/presentation";
import { hrefFor } from "./routes";

/** Qual documento abre ao navegar até uma URL na pré-visualização. */
const mainDocuments = defineDocuments([
	{ route: "/", filter: `_id == "home"` },
	{ route: "/lp/:slug", filter: `_type == "lp" && slug.current == $slug` },
	{
		route: "/:parent/:slug",
		filter: `_type == "page" && slug.current == $slug && parent->slug.current == $parent`,
	},
	{
		route: "/:slug",
		filter: `_type == "page" && slug.current == $slug && !defined(parent)`,
	},
]);

const SLUG_E_TITULO = {
	select: {
		title: "title",
		slug: "slug.current",
		parentSlug: "parent.slug.current",
	},
};

/** Em quais URLs um documento aparece — o atalho "usado em" no formulário do Studio. */
function onde(type: string) {
	return defineLocations({
		...SLUG_E_TITULO,
		resolve: (doc) => {
			const href = hrefFor({
				_type: type,
				slug: doc?.slug,
				parentSlug: doc?.parentSlug,
			});
			return href
				? { locations: [{ title: doc?.title || "Sem título", href }] }
				: null;
		},
	});
}

const SITE_INTEIRO = defineLocations({
	message: "Aparece em todas as páginas do site",
	tone: "positive",
});

export const resolve: PresentationPluginOptions["resolve"] = {
	mainDocuments,
	locations: {
		home: onde("home"),
		lp: onde("lp"),
		page: onde("page"),
		settings: SITE_INTEIRO,
		theme: SITE_INTEIRO,
		header: SITE_INTEIRO,
		footer: SITE_INTEIRO,
	},
};
