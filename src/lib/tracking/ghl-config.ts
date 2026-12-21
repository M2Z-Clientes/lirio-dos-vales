/**
 * Configuração do envio de lead ao GoHighLevel.
 *
 * Fica fora de `env.ts` de propósito. As variáveis aqui são lidas em
 * **execução**, com acesso dinâmico: compiladas, ficariam presas na imagem e
 * deixariam de ser trocáveis sem rebuild.
 *
 * Nenhuma variável daqui vira custom field por conta própria: quem alimenta o
 * `customFields` é o campo do formulário no Studio. As UTMs e a atribuição vão
 * no formato nativo do GHL (`attributionSource`).
 *
 * Não escreva o nome da expressão de ambiente do Vite neste arquivo (nem em
 * nenhum outro): o Astro a encontra com regex no texto cru e injeta os valores
 * do processo no módulo.
 */

/**
 * Key de campo personalizado, como aparece no painel: `contact.empresa`,
 * `opportunity.empresa` ou `empresa`. O prefixo é opcional (a API aceita os
 * dois; o código remove antes de enviar).
 */
const KEY_GHL = /^(?:(?:contact|opportunity)\.)?[a-z0-9_]+$/i;

/** Campo ausente e campo vazio são a mesma coisa: a variável não foi preenchida. */
function key(nome: string): string | undefined {
	const valor = Bun.env[nome]?.trim();
	// Valor fora do formato é descartado em vez de enviado: a API ignora key
	// desconhecida em silêncio, e um erro de digitação no container viraria
	// campo que nunca aparece.
	return valor && KEY_GHL.test(valor) ? valor : undefined;
}

/**
 * Keys de campo personalizado padrão, por nome do envio.
 *
 * Todas opcionais: campo que ainda não existe no painel do cliente
 * simplesmente não é enviado. O `ghlFieldKey` do campo no Studio é a fonte que
 * manda; estas são o padrão quando o campo veio sem key.
 */
export const cfGhl = {
	form: key("GHL_CF_FORM"),
	mensagem: key("GHL_CF_MSG"),
};

/**
 * Avisa, no início do processo, quais keys padrão foram preenchidas. Sem isso,
 * uma variável faltando no container só aparece quando o primeiro lead cai com
 * o campo vazio no CRM.
 *
 * Só nomes, nunca valores: o log de produção vira registro permanente.
 */
export function logKeysDeCampo() {
	const preenchidas = (
		[
			["form", cfGhl.form],
			["mensagem", cfGhl.mensagem],
		] as const
	)
		.filter(([, valor]) => Boolean(valor))
		.map(([nome]) => nome);
	console.log(
		`[GHL] keys padrão de campo personalizado: ${preenchidas.length > 0 ? preenchidas.join(", ") : "(nenhuma)"}`,
	);
}
