/**
 * Link `wa.me` e a mensagem que o formulário leva para o WhatsApp.
 *
 * Um arquivo só, usado pelo servidor (que monta o link ao confirmar o lead) e
 * pelo cabeçalho. Número é o de Configurações do site: só dígitos, com o DDI.
 */

/** Só dígitos; sem DDI (10 ou 11 dígitos), assume Brasil (+55). */
export function numeroWhatsapp(bruto: string | null | undefined): string | null {
	const digitos = (bruto ?? "").replace(/\D/g, "");
	if (digitos.length < 10) return null;
	return digitos.length <= 11 ? `55${digitos}` : digitos;
}

/** O texto que chega pré-preenchido na conversa. */
export function mensagemDoLead(
	titulo: string | null | undefined,
	linhas: Array<{ label: string; valor: string }>,
): string {
	const cabecalho = titulo?.trim()
		? `Olá! Enviei o formulário "${titulo.trim()}" pelo site.`
		: "Olá! Enviei um formulário pelo site.";
	if (linhas.length === 0) return cabecalho;
	return [cabecalho, "", ...linhas.map((l) => `*${l.label}:* ${l.valor}`)].join("\n");
}

/** `https://wa.me/<numero>?text=...`; sem número válido não há link. */
export function urlWhatsapp(
	numero: string | null | undefined,
	texto?: string,
): string | null {
	const n = numeroWhatsapp(numero);
	if (!n) return null;
	return texto ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : `https://wa.me/${n}`;
}
