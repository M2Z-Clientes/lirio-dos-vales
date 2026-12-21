import {
	createImageUrlBuilder,
	type SanityImageSource,
} from "@sanity/image-url";
import { dataset, projectId } from "./env";

const builder = createImageUrlBuilder({ projectId, dataset });

/** URL no CDN do Sanity, respeitando o recorte e o ponto de foco escolhidos no Studio. */
export const urlFor = (source: SanityImageSource) =>
	builder.image(source).auto("format");

const DIMENSOES_NO_ID = /-(\d+)x(\d+)-[a-z0-9]+$/;

/**
 * Largura e altura originais. O Sanity grava as dimensões no próprio id do
 * asset (`image-<hash>-1200x800-jpg`), então não é preciso expandir o asset na
 * query só para isso.
 */
export function dimensionsOf(
	assetRef: string,
): { width: number; height: number } | null {
	const match = DIMENSOES_NO_ID.exec(assetRef);
	return match ? { width: Number(match[1]), height: Number(match[2]) } : null;
}

/**
 * Os degraus de `srcset`.
 *
 * Escada **fixa e curta** de propósito: cada degrau extra é uma variante para
 * o CDN gerar e para o navegador escolher, e a diferença entre 1600 e 1440
 * ninguém vê. 320 → 1600 cobre de celular a monitor retina.
 */
export const LARGURAS = [320, 640, 960, 1280, 1600] as const;

/**
 * Degraus válidos para um asset de `largura` original.
 *
 * Nunca pede acima do original (o CDN ampliaria e o arquivo ficaria maior,
 * não mais nítido) e **inclui o tamanho original** quando ele é menor que o
 * primeiro degrau — senão uma logo de 244px pediria 320.
 */
function degraus(largura: number): number[] {
	// Sempre a original + metade dela: o celular baixa a metade, a retina a
	// original. Com um degrau só (logo de 244px), não há escolha a fazer.
	const original = Math.round(largura);
	const metade = Math.round(original / 2);
	return metade >= LARGURAS[0] ? [metade, original] : [original];
}

/**
 * `src` + `srcset` de uma imagem do Sanity — a regra única de imagem
 * adaptativa do site.
 *
 * `largura` é a largura **original** do asset (ou a do recorte; ver quem
 * chama). O maior degrau vira o `src`, que é o que navegadores antigos baixam;
 * o `srcset` fica com o resto.
 */
export function imageUrls(source: SanityImageSource, largura: number) {
	const larguras = degraus(Math.max(1, Math.round(largura)));
	const url = (alvo: number) =>
		builder.image(source).width(alvo).auto("format").url();

	return {
		src: url(larguras.at(-1) ?? largura),
		srcset: larguras.map((alvo) => `${url(alvo)} ${alvo}w`).join(", "),
	};
}

/**
 * O valor de imagem que o Sanity devolve.
 *
 * Mora aqui, e não em `components/`, porque o `SanityImage` React e o `.astro`
 * precisam do mesmo tipo, e o `.ts` puro não pode importar de componente.
 */
export type SanityImageValue = {
	asset?: { _ref?: string; _id?: string } | null;
	hotspot?: { x?: number; y?: number; height?: number; width?: number } | null;
	crop?: {
		top?: number;
		bottom?: number;
		left?: number;
		right?: number;
	} | null;
	alt?: string | null;
};
