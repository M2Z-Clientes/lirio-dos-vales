import { describe, expect, test } from "bun:test";

/**
 * Travas da entrada das seções ao rolar.
 *
 * São regras de CSS, então o teste lê o arquivo: o risco real não é a animação
 * sumir — é o conteúdo ficar escondido para quem não roda JavaScript ou para o
 * Google, ou a animação ignorar quem pediu menos movimento.
 */
const css = await Bun.file(
	new URL("./globals.css", import.meta.url).pathname,
).text();

const layout = await Bun.file(
	new URL("../layouts/Layout.astro", import.meta.url).pathname,
).text();

const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");

describe("animação de entrada das seções", () => {
	test("esconde a seção só quando a página marcou `.js`", () => {
		// A regra que põe opacity:0 tem de estar dentro do bloco `.js`: sem
		// JavaScript nada fica invisível, e o HTML sai completo para indexação.
		const regras =
			semComentarios.match(/[^{}]*secao-entra[^{}]*\{[^}]*\}/g) ?? [];
		const esconde = regras.filter((regra) => /opacity:\s*0[;}]/.test(regra));
		expect(esconde.length).toBeGreaterThan(0);
		for (const regra of esconde) {
			expect(
				regra,
				`regra esconde conteúdo sem escopo .js:\n${regra}`,
			).toContain(".js ");
		}
	});

	test("a entrada padrao tem um leve deslocamento lateral", () => {
		// "Um pouco" é proposital: 14px lê como fluidez; 30px+ vira site animado.
		const entrada =
			semComentarios.match(/@keyframes entrar\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
		expect(entrada).toMatch(/translate3d\(-\d+px/);
		const lateral = Number(entrada.match(/translate3d\(-(\d+)px/)?.[1]);
		expect(lateral).toBeGreaterThan(0);
		expect(lateral, "deslocamento lateral grande demais").toBeLessThanOrEqual(
			20,
		);
	});

	test("o fallback de JS usa o mesmo deslocamento do keyframe", () => {
		// Se os dois divergirem, o mesmo site se move diferente conforme o navegador.
		const entrada =
			semComentarios.match(/@keyframes entrar\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
		const fallback =
			semComentarios.match(/\.js \.secao-entra \{[^}]*\}/)?.[0] ?? "";
		const doKeyframe = entrada.match(/translate3d\((-?\d+)px, (-?\d+)px/);
		const doFallback = fallback.match(/translate3d\((-?\d+)px, (-?\d+)px/);
		expect(doKeyframe).not.toBeNull();
		expect(doFallback).not.toBeNull();
		expect(doFallback?.slice(1)).toEqual(doKeyframe?.slice(1));
	});

	test("respeita prefers-reduced-motion", () => {
		expect(semComentarios).toContain("prefers-reduced-motion: reduce");
		const bloco = semComentarios.slice(
			semComentarios.indexOf("prefers-reduced-motion: reduce"),
		);
		expect(bloco).toContain("animation: none");
		expect(bloco).toContain("transform: none");
	});

	test("usa scroll-driven (compositor), não listener de scroll", () => {
		expect(semComentarios).toContain("animation-timeline: view()");
	});

	test("a animação é declarada em longhand", () => {
		// O minificador colapsa `animation:` com `animation-timeline` numa
		// declaração inválida. Longhand sobrevive ao build.
		const bloco = semComentarios.match(/\.secao-entra\s*\{[^}]*\}/)?.[0] ?? "";
		expect(bloco).not.toMatch(/(^|\s)animation:/);
		expect(bloco).toContain("animation-name: entrar");
	});

	test("a seção nunca fica presa invisível: há rede de segurança", () => {
		// `@supports` responde "entendo a sintaxe", não "consigo executar". O
		// WebView do Instagram/Facebook anuncia `animation-timeline: view()` e não
		// progride o timeline — a seção ficava em `opacity: 0` para sempre.
		const seguranca =
			semComentarios.match(
				/\.secao-entra\[data-entrada="visivel"\]\s*\{[^}]*\}/,
			)?.[0] ?? "";

		expect(seguranca, "sumiu a regra que revela a seção").not.toBe("");
		expect(seguranca).toContain("opacity: 1 !important");
		expect(seguranca).toContain("animation: none !important");
	});

	test("o observer roda sem perguntar pelo suporte, com timer de segurança", () => {
		expect(layout).not.toContain('CSS.supports("animation-timeline');
		expect(layout).toContain('data-entrada="pendente"');
		expect(layout).toContain("IntersectionObserver");
		expect(layout).toContain("setTimeout");
	});
});
