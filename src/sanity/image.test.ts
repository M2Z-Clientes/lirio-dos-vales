/**
 * Travas da imagem adaptativa.
 *
 * O `srcset` é o que faz o celular baixar 320px em vez do original de 1600px —
 * o PageSpeed cobra exatamente isso. Os casos aqui são os que já quebram na
 * prática: pedir degrau acima do original (CDN amplia) e logo pequena pedindo
 * 320px.
 *
 * Roda junto com `bun test`.
 */
import { expect, test } from "bun:test";
import { imageUrls, LARGURAS } from "@/sanity/image";

/** Asset falso no formato que o Sanity usa: `image-<hash>-<largura>x<altura>-<formato>`. */
const imagem = (dimensoes: string) => ({
	asset: { _ref: `image-hash123-${dimensoes}` },
});

test("o srcset nunca pede largura acima do original", () => {
	const { srcset } = imageUrls(imagem("800x600-webp") as never, 800);
	const larguras = [...srcset.matchAll(/(\d+)w/g)].map((m) => Number(m[1]));

	expect(larguras.length).toBeGreaterThan(0);
	expect(Math.max(...larguras)).toBeLessThanOrEqual(800);
	// O maior degrau é o `src`: é o que navegador antigo baixa.
	expect(larguras.at(-1)).toBe(800);
});

test("logo pequena não pede o primeiro degrau da escada", () => {
	// 244px não pode virar 320: o CDN ampliaria e o arquivo sairia maior.
	const { srcset } = imageUrls(imagem("244x60-webp") as never, 244);
	const larguras = [...srcset.matchAll(/(\d+)w/g)].map((m) => Number(m[1]));

	expect(larguras).toEqual([244]);
});

test("imagem grande ganha mais de um degrau, todos abaixo do original", () => {
	const { src, srcset } = imageUrls(imagem("1600x900-webp") as never, 1600);
	const larguras = [...srcset.matchAll(/(\d+)w/g)].map((m) => Number(m[1]));

	expect(larguras.length).toBeGreaterThanOrEqual(2);
	for (const largura of larguras) {
		expect(largura).toBeLessThanOrEqual(1600);
		expect(LARGURAS.length).toBeGreaterThan(0);
	}
	expect(src).toContain("w=1600");
});

test("o src e o srcset apontam para o mesmo tamanho do recorte", () => {
	// Quem chama passa a largura JÁ recortada; o CDN aplica o crop por cima.
	const { src, srcset } = imageUrls(imagem("1600x900-webp") as never, 900);
	const ultima = srcset.split(", ").at(-1) ?? "";

	expect(src).toBe(ultima.split(" ")[0]);
	expect(srcset).toContain("900w");
});
