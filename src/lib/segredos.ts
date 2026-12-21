/**
 * Nomes lidos só em runtime. Não passar pela injeção do Vite: o valor seria
 * gravado no bundle — e com isso o token ficaria na imagem e deixaria de ser
 * trocável na execução.
 *
 * **O GoHighLevel é opcional.** O template sobe sem `GHL_TOKEN` e sem
 * `GHL_LOCATION_ID`: o site, o Studio, o GA4 e o formulário funcionam, e o lead
 * apenas **não é enviado ao CRM** (fica no log do servidor). Ver
 * `ghlAtivo()` abaixo e `docs/gohighlevel.md`.
 *
 * **`GHL_PIPELINE_ID` também é opcional**, por outro motivo: sem ele o lead é
 * enviado, o contato é criado e nenhuma oportunidade é aberta. Quem quiser
 * oportunidade preenche a variável (ou o campo do formulário no Studio).
 *
 * Não escreva o nome da expressão de ambiente do Vite neste comentário (nem em
 * nenhum outro): o Astro a encontra com regex no texto cru e injeta os
 * segredos do processo no módulo.
 */
export const SEGREDOS = ["SANITY_API_READ_TOKEN"] as const;

export type Segredo = (typeof SEGREDOS)[number];

/**
 * Segredos opcionais: lidos em runtime, mas ausência não impede a subida.
 *
 * `GHL_PIPELINE_ID` cria a oportunidade no funil. Em branco, o lead vira
 * contato apenas — comportamento padrão do template.
 *
 * `GHL_TOKEN` e `GHL_LOCATION_ID` ligam a integração com o CRM. Sem os dois,
 * o envio ao GoHighLevel é desligado (ver `ghlAtivo()`).
 */
export const SEGREDOS_OPCIONAIS = [
	"GHL_PIPELINE_ID",
	"GHL_TOKEN",
	"GHL_LOCATION_ID",
	"RESEND_API_KEY",
	"RESEND_TO",
	"RESEND_FROM",
] as const;

export type SegredoOpcional = (typeof SEGREDOS_OPCIONAIS)[number];

/** Acesso dinâmico de propósito: o bundler não pode embutir o valor. */
export function segredo(nome: Segredo | SegredoOpcional): string | undefined {
	const valor = Bun.env[nome]?.trim();
	return valor || undefined;
}

/**
 * O GoHighLevel está configurado nesta execução?
 *
 * Exige **os dois** ids: `GHL_TOKEN` sem `GHL_LOCATION_ID` não sabe em que
 * sub-account criar o contato, e vice-versa. Com um só, a integração seria
 * chamada e falharia em toda requisição — pior que ficar desligada.
 *
 * Lido em runtime, nunca no build: trocar o `.env` e reiniciar o container já
 * liga (ou desliga) a integração, sem rebuild.
 */
export function ghlAtivo(): boolean {
	return Boolean(segredo("GHL_TOKEN") && segredo("GHL_LOCATION_ID"));
}

/** Nomes que faltam para o GHL ligar. Vazio = integração ativa. */
export function segredosGhlFaltando(): SegredoOpcional[] {
	return (["GHL_TOKEN", "GHL_LOCATION_ID"] as const).filter(
		(nome) => !segredo(nome),
	);
}

/**
 * Segredo ausente encerra o processo.
 *
 * **Só em produção.** O container não pode parecer saudável enquanto o Sanity
 * não responde, e o `boot.ts` usa isto antes de aceitar tráfego. Em `dev`,
 * porém, encerrar o servidor é hostil: quem clonou o repo e rodou `bun dev`
 * perdia o dev server inteiro por falta do token de pré-visualização — que nem
 * é necessário para ver o site. No `dev` o aviso vai para o log e o server fica.
 */
export function validarSegredos() {
	const faltando = SEGREDOS.filter((nome) => !segredo(nome));
	if (faltando.length === 0) return;

	const lista = faltando.map((nome) => `  ${nome}`).join("\n");
	if (process.env.NODE_ENV !== "production") {
		console.warn(
			`Segredos ausentes (ok em dev, obrigatórios em produção):\n${lista}`,
		);
		return;
	}

	console.error(`Segredos ausentes:\n${lista}`);
	process.exit(1);
}

/**
 * Diz, no boot, se o envio ao CRM está ligado e o que falta.
 *
 * Só nomes, nunca valores: o log de produção vira registro permanente.
 */
export function logEstadoGhl() {
	if (ghlAtivo()) {
		console.log("[GHL] ligado · contatos e atribuição serão enviados");
		return;
	}
	console.log(
		`[GHL] desativado · faltam ${segredosGhlFaltando().join(" e ")}; ` +
			"o lead é validado e registrado no log, mas não vai ao CRM",
	);
}

/**
 * O envio por e-mail (Resend) está configurado nesta execução?
 *
 * Exige a chave **e** o e-mail que recebe o lead: com só a chave não há para
 * quem enviar. Opcional como o GHL — sem os dois, o formulário funciona do
 * mesmo jeito e o e-mail simplesmente não sai. `RESEND_FROM` é opcional (padrão:
 * o remetente de teste da Resend, que só entrega ao dono da conta).
 */
export function resendAtivo(): boolean {
	return Boolean(segredo("RESEND_API_KEY") && segredo("RESEND_TO"));
}

/** Só nomes, nunca valores: o log de produção vira registro permanente. */
export function logEstadoResend() {
	if (resendAtivo()) {
		console.log("[Resend] ligado · cada lead também vai por e-mail");
		return;
	}
	console.log(
		"[Resend] desativado · faltam RESEND_API_KEY e/ou RESEND_TO; o lead não vai por e-mail",
	);
}
