import { expect, test } from "bun:test";
import { secao, textoSuave, tomDaSecao } from "./secao.ts";

test("sem escolha, a secao fica no papel", () => {
	expect(tomDaSecao(null)).toBe("default");
	expect(tomDaSecao(undefined)).toBe("default");
	expect(tomDaSecao("inexistente")).toBe("default");
});

test("cada tom escolhe o par de cor do tema", () => {
	expect(secao({ touch: "surface" })).toContain("bg-surface");
	expect(secao({ touch: "primary" })).toContain("text-primary-foreground");
	expect(secao({ touch: "default" })).toContain("text-foreground");
});

test("espacamento muda o respiro, nunca o tom", () => {
	expect(secao({ touch: "primary", spacing: "sm" })).toBe(
		"bg-primary text-primary-foreground py-10",
	);
	expect(secao({ touch: "primary", spacing: "lg" })).toBe(
		"bg-primary text-primary-foreground py-24",
	);
	expect(secao({ spacing: "invalido" })).toContain("py-16");
});

test("texto de apoio acompanha o tom", () => {
	expect(textoSuave("default")).toBe("text-muted-foreground");
	expect(textoSuave("primary")).toBe("opacity-80");
});
