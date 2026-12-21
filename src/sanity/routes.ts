/**
 * URL de cada tipo de documento. Fonte única: site (links, sitemap) e Studio
 * (pré-visualização) usam a mesma função — mudar uma rota é mudar aqui.
 */
export const LP_PATH = "/lp";

type Routable =
	| { _type: string; slug?: string | null; parentSlug?: string | null }
	| null
	| undefined;

export function hrefFor(doc: Routable): string | null {
	switch (doc?._type) {
		case "home":
			return "/";
		case "lp":
			return doc.slug ? `${LP_PATH}/${doc.slug}` : null;
		case "page":
			if (!doc.slug) return null;
			return doc.parentSlug ? `/${doc.parentSlug}/${doc.slug}` : `/${doc.slug}`;
		default:
			return null;
	}
}
