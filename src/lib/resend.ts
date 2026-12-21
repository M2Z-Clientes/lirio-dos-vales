import { resendAtivo, segredo } from "./segredos";

/**
 * Envio do lead por e-mail, pela API da Resend (`fetch`, sem SDK).
 *
 * Opcional e **nunca lança**: falha de e-mail não pode derrubar o envio do
 * lead. A chave fica só no servidor. Sem `RESEND_API_KEY` e `RESEND_TO`
 * (`resendAtivo()`), não faz nada.
 */

const REMETENTE_PADRAO = "Site <onboarding@resend.dev>";

function escapar(texto: string): string {
	return texto
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

/** Um e-mail minimamente plausível: vira `reply_to` para responder ao lead. */
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export function montarEmail({
	titulo,
	linhas,
	pagina,
}: {
	titulo: string;
	linhas: Array<{ label: string; valor: string }>;
	pagina?: string;
}) {
	// O assunto leva só o título do formulário (texto do editor), nunca o que o
	// visitante digitou — e sem quebra de linha.
	const assunto = `Novo contato: ${titulo.replace(/[\r\n]+/g, " ").trim() || "formulário do site"}`;
	const html = `<h2>${escapar(titulo || "Formulário do site")}</h2><table cellpadding="6" style="border-collapse:collapse">${linhas
		.map(
			(l) =>
				`<tr><td style="font-weight:bold;vertical-align:top">${escapar(l.label)}</td><td style="white-space:pre-wrap">${escapar(l.valor)}</td></tr>`,
		)
		.join("")}</table>${pagina ? `<p style="color:#666">Enviado de ${escapar(pagina)}</p>` : ""}`;
	const text = [titulo, "", ...linhas.map((l) => `${l.label}: ${l.valor}`)].join("\n");
	return { assunto, html, text };
}

export async function enviarEmailDoLead(dados: {
	titulo: string;
	linhas: Array<{ label: string; valor: string }>;
	/** E-mail digitado pelo visitante, para `reply_to`. */
	responderPara?: string;
	pagina?: string;
}): Promise<boolean> {
	if (!resendAtivo()) return false;
	const { assunto, html, text } = montarEmail(dados);
	const destinos = (segredo("RESEND_TO") ?? "")
		.split(",")
		.map((e) => e.trim())
		.filter(Boolean);
	try {
		const res = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${segredo("RESEND_API_KEY")}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				from: segredo("RESEND_FROM") ?? REMETENTE_PADRAO,
				to: destinos,
				subject: assunto,
				html,
				text,
				...(dados.responderPara && EMAIL.test(dados.responderPara)
					? { reply_to: dados.responderPara }
					: {}),
			}),
			signal: AbortSignal.timeout(10_000),
		});
		if (!res.ok) {
			console.warn(`[Resend] recusou o envio (${res.status})`);
			return false;
		}
		console.log("[Resend] e-mail do lead enviado");
		return true;
	} catch (erro) {
		console.warn(`[Resend] falhou: ${erro instanceof Error ? erro.message : "erro"}`);
		return false;
	}
}
