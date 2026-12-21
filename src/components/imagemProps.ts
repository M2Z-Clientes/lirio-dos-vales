import { stegaClean } from "@sanity/client/stega";
import type { SanityImageValue } from "@/sanity/image";
import { imageUrls, urlFor } from "@/sanity/image";

/**
 * Largura que a imagem ocupa na tela, em px, a partir do `sizes` do chamador.
 *
 * O `sizes` diz ao navegador **qual** degrau usar, mas o servidor também
 * precisa de uma referência para montar o `srcset` e o `width`. Esta leitura
 * cobre as formas que o site usa:
 *
 * - `"48px"` / `"180px"` — slot fixo.
 * - `"100vw"` — a largura da tela (teto de 1600, o último degrau).
 * - `"(min-width: 768px) 50vw, 100vw"` — a maior das expressões: o pior caso,
 *   que é o que define o `src` que navegador antigo baixa.
 *
 * Formato inesperado cai em `100vw`: subestimar deixaria a imagem borrada.
 */
function larguraDoSlot(sizes: string): number {
	const vw = [...sizes.matchAll(/(\d+(?:\.\d+)?)vw/g)].map((m) => Number(m[1]));
	const px = [...sizes.matchAll(/(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));

	if (vw.length > 0) {
		return Math.min(1600, Math.round((Math.max(...vw) / 100) * 1600));
	}
	if (px.length > 0) return Math.max(...px);
	return 1600;
}

/**
 * Atributos do `<img>` de uma imagem do Sanity — **sem ambiente**.
 *
 * A regra de `srcset` mora em `sanity/image.ts`; aqui só se resolve o `src`, o
 * `srcset` e o `width`/`height` num objeto que o `.astro` lê e a ilha React
 * transforma em props. Uma regra, dois desenhos.
 *
 * As chaves são **minúsculas**, como atributo HTML: o `.astro` as usa direto e
 * o `.tsx` mapeia uma a uma (`srcSet`, `fetchPriority`). `srcSet` espalhado num
 * `.astro` vira atributo desconhecido e o navegador ignora.
 */
export function atributosDaImagem({
	image,
	sizes,
	priority = false,
	className,
}: {
	/** Imagem do Sanity. Sem `asset` (ou ausente), não há `<img>`. */
	image: SanityImageValue | null | undefined;
	sizes: string;
	priority?: boolean;
	className?: string;
}) {
	const ref = image?.asset?._ref ?? image?.asset?._id;
	if (!image || !ref) return null;

	const original = /-(\d+)x(\d+)-[a-z0-9]+$/.exec(ref);
	const crop = image.crop;
	const larguraOriginal = original ? Number(original[1]) : 0;
	const larguraRecortada = larguraOriginal
		? Math.round(larguraOriginal * (1 - (crop?.left ?? 0) - (crop?.right ?? 0)))
		: larguraDoSlot(sizes);
	const altura = original
		? Math.round(
				Number(original[2]) * (1 - (crop?.top ?? 0) - (crop?.bottom ?? 0)),
			)
		: undefined;

	// O `srcset` pede ao CDN a **largura do recorte**; o CDN aplica o crop e
	// entrega exatamente esses pixels.
	const { src, srcset } = original
		? imageUrls(image as never, larguraRecortada)
		: { src: urlFor(image as never).url(), srcset: undefined };

	return {
		src,
		srcset,
		sizes,
		width: larguraRecortada,
		height: altura,
		alt: stegaClean(image.alt) ?? "",
		className,
		loading: priority ? ("eager" as const) : ("lazy" as const),
		fetchpriority: priority ? ("high" as const) : undefined,
	};
}
