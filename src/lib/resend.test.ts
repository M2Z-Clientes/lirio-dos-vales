import { afterEach, describe, expect, test } from "bun:test";
import { enviarEmailDoLead, montarEmail } from "./resend";

const original = { ...process.env };
const fetchOriginal = globalThis.fetch;
afterEach(() => {
	for (const k of ["RESEND_API_KEY", "RESEND_TO", "RESEND_FROM"]) {
		if (original[k] === undefined) delete process.env[k];
		else process.env[k] = original[k];
	}
	globalThis.fetch = fetchOriginal;
});

describe("resend", () => {
	test("sem chave ou sem destinatário, não chama a API", async () => {
		delete process.env.RESEND_API_KEY;
		delete process.env.RESEND_TO;
		let chamou = false;
		globalThis.fetch = (async () => {
			chamou = true;
			return new Response("{}");
		}) as unknown as typeof fetch;
		expect(await enviarEmailDoLead({ titulo: "Contato", linhas: [] })).toBe(false);
		process.env.RESEND_API_KEY = "re_x";
		expect(await enviarEmailDoLead({ titulo: "Contato", linhas: [] })).toBe(false);
		expect(chamou).toBe(false);
	});

	test("com os dois, envia com Bearer, destinos e reply_to", async () => {
		process.env.RESEND_API_KEY = "re_x";
		process.env.RESEND_TO = "a@x.com, b@x.com";
		let init: RequestInit | undefined;
		globalThis.fetch = (async (_u: unknown, i?: RequestInit) => {
			init = i;
			return new Response("{}", { status: 200 });
		}) as unknown as typeof fetch;
		const ok = await enviarEmailDoLead({
			titulo: "Contato",
			linhas: [{ label: "Nome", valor: "Ana" }],
			responderPara: "ana@x.com",
		});
		expect(ok).toBe(true);
		const corpo = JSON.parse(String(init?.body));
		expect(corpo.to).toEqual(["a@x.com", "b@x.com"]);
		expect(corpo.reply_to).toBe("ana@x.com");
		expect(((init?.headers ?? {}) as Record<string, string>).Authorization).toBe("Bearer re_x");
	});

	test("falha da API não lança", async () => {
		process.env.RESEND_API_KEY = "re_x";
		process.env.RESEND_TO = "a@x.com";
		globalThis.fetch = (async () => new Response("{}", { status: 422 })) as unknown as typeof fetch;
		expect(await enviarEmailDoLead({ titulo: "C", linhas: [] })).toBe(false);
		globalThis.fetch = (async () => {
			throw new Error("rede");
		}) as unknown as typeof fetch;
		expect(await enviarEmailDoLead({ titulo: "C", linhas: [] })).toBe(false);
	});

	test("HTML escapa o que o visitante digitou e o assunto não leva o valor", () => {
		const { html, assunto } = montarEmail({
			titulo: "Contato\nX",
			linhas: [{ label: "Nome", valor: "<script>alert(1)</script>" }],
		});
		expect(html).not.toContain("<script>");
		expect(html).toContain("&lt;script&gt;");
		expect(assunto).not.toContain("\n");
	});
});
