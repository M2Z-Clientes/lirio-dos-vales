import { describe, expect, test } from "bun:test";
import { mensagemDoLead, numeroWhatsapp, urlWhatsapp } from "./whatsapp";

describe("whatsapp", () => {
	test("número: só dígitos, com DDI 55 quando falta", () => {
		expect(numeroWhatsapp("(11) 99874-7925")).toBe("5511998747925");
		expect(numeroWhatsapp("+55 11 99874-7925")).toBe("5511998747925");
		expect(numeroWhatsapp("123")).toBeNull();
		expect(numeroWhatsapp(null)).toBeNull();
	});

	test("mensagem leva o título e cada campo preenchido", () => {
		const m = mensagemDoLead("Contato", [
			{ label: "Nome", valor: "Ana" },
			{ label: "Mensagem", valor: "Quero visitar" },
		]);
		expect(m).toContain('"Contato"');
		expect(m).toContain("*Nome:* Ana");
		expect(m).toContain("*Mensagem:* Quero visitar");
	});

	test("url codifica o texto e some sem número válido", () => {
		const url = urlWhatsapp("11998747925", "oi & tchau\nlinha");
		expect(url).toBe("https://wa.me/5511998747925?text=oi%20%26%20tchau%0Alinha");
		expect(urlWhatsapp("", "oi")).toBeNull();
		expect(urlWhatsapp("11998747925")).toBe("https://wa.me/5511998747925");
	});
});
