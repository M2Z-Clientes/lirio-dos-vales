import type { SanityImageSource } from "@sanity/image-url";
import { urlAbsoluta } from "@/lib/env";
import { urlFor } from "./image";
import { loadQuery } from "./load";
import { SETTINGS_QUERY } from "./queries";
import type { Seo, SETTINGS_QUERY_RESULT } from "./types";

const OG_IMAGE = { width: 1200, height: 630 };

export const getSettings = () =>
	loadQuery<SETTINGS_QUERY_RESULT>({
		query: SETTINGS_QUERY,
		stega: false,
	}).then((r) => r.data);

function ogImage(image: SanityImageSource | null | undefined) {
	// `SanityImageSource` inclui `string`: `'asset' in image` num primitivo seria
	// erro de tipo. A imagem que o Studio grava e sempre objeto, e `urlFor` sabe
	// lidar com referencia sozinho — so descartamos o que nao tem asset.
	if (
		!image ||
		typeof image !== "object" ||
		!("asset" in image) ||
		!image.asset
	)
		return undefined;
	return urlFor(image)
		.width(OG_IMAGE.width)
		.height(OG_IMAGE.height)
		.fit("crop")
		.url();
}

export type PageMeta = {
	fullTitle: string;
	description?: string;
	canonical: string;
	image?: string;
	noIndex: boolean;
	siteName: string;
	ogType: "website" | "article";
};

type PageMetadataInput = {
	seo: Seo | null | undefined;
	/** Usados quando o editor não preencheu o SEO do documento. */
	title?: string | null;
	description?: string | null;
	image?: SanityImageSource | null;
	path: string;
	/**
	 * Origem da requisição, para quando `PUBLIC_SITE_URL` não estiver preenchida:
	 * o `canonical` cai no endereço real do site em vez de quebrar.
	 */
	origem: URL | string;
	type?: "website" | "article";
	/** A home não leva o sufixo " | Site". */
	suffix?: boolean;
};

/**
 * Metadados de uma página, sempre na mesma ordem: SEO do documento, depois o
 * conteúdo dele, depois o SEO padrão de Configurações do site.
 */
export async function pageMetadata({
	seo,
	title,
	description,
	image,
	path,
	origem,
	type = "website",
	suffix = true,
}: PageMetadataInput): Promise<PageMeta> {
	const settings = await getSettings();
	const siteName = settings?.siteName ?? "";
	const resolvedTitle = seo?.title || title || undefined;
	const fallback = settings?.seo?.title || siteName;
	const fullTitle = resolvedTitle
		? suffix
			? `${resolvedTitle} | ${siteName}`
			: resolvedTitle
		: fallback;

	return {
		fullTitle,
		description:
			seo?.description ||
			description ||
			settings?.seo?.description ||
			undefined,
		canonical: urlAbsoluta(path, origem),
		image:
			ogImage(seo?.image) ?? ogImage(image) ?? ogImage(settings?.seo?.image),
		noIndex: seo?.noIndex === true,
		siteName,
		ogType: type,
	};
}
