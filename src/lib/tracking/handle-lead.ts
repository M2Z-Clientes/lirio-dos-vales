import type { ZodType } from "zod";
import { ghlEnv, ghlRuntime } from "../env";
import { camposVisiveis, type FormularioDoSanity, resumoDoLead, validarValores } from "../formulario";
import { enviarEmailDoLead } from "../resend";
import { mensagemDoLead, urlWhatsapp } from "../whatsapp";
import { ghlAtivo } from "../segredos";
import { parse } from "./attribution";
import { cfGhl } from "./ghl-config";
import { sendGhlLead } from "./gohighlevel";
import { paraGhl } from "./mapear-lead";

type Config<T> = {
	schema: ZodType<T>;
	body: unknown;
	firstRaw: string | undefined;
	lastRaw: string | undefined;
	/** O formulário que o visitante enviou, como está no Sanity. */
	form: FormularioDoSanity | null | undefined;
	/** Número de WhatsApp do site: com ele, a resposta traz o link com a mensagem pronta. */
	whatsapp?: string | null;
	/** Página de onde veio o envio, para o e-mail. */
	pagina?: string;
};

/**
 * A conta do cliente. Os ids que mudam por cliente vêm de `ghlRuntime` (lidos
 * na execução); as keys de campo personalizado, de `cfGhl` (também na
 * execução — ver `tracking/ghl-config.ts`).
 */
const conta = {
	locationId: ghlRuntime.locationId,
	pipelineId: ghlRuntime.pipelineId,
	pipelineStageId: ghlEnv.GHL_PIPELINE_STAGE_ID,
	cfForm: cfGhl.form,
};

/**
 * Único endpoint de lead do projeto.
 *
 * Devolve `eventId` para o client repetir no dataLayer: é o campo "Event ID" da
 * tag do Pixel no GTM.
 */
export async function acceptLead<T>(config: Config<T>): Promise<Response> {
	const parsed = config.schema.safeParse(config.body);
	if (!parsed.success) {
		return Response.json({ error: "dados invalidos" }, { status: 400 });
	}

	const first = parse(config.firstRaw);
	const last = parse(config.lastRaw) ?? first;

	if (!config.form) {
		// O nome do formulário vai no log: é o que explica o 404 para quem envia
		// a partir de uma página que aponta para um documento que não existe mais.
		const enviado = (config.body as { form?: unknown } | null)?.form;
		console.warn(`[lead] formulario inexistente: ${String(enviado)}`);
		return Response.json({ error: "formulario inexistente" }, { status: 404 });
	}

	// O formulário vem do Sanity: a validação é contra ele, não contra uma lista
	// em código que pode divergir do que o editor salvou.
	const valores = parsed.data as Record<string, unknown>;
	const erros = validarValores(config.form, valores);
	if (Object.keys(erros).length > 0) {
		console.warn(
			`[lead] recusado · ${config.form._id} · ${Object.keys(erros).join(", ")}`,
		);
		return Response.json(
			{ error: "dados invalidos", campos: erros },
			{ status: 400 },
		);
	}

	const lead = paraGhl(config.form, valores, last, conta, first);
	// O CRM é opcional: sem os segredos, o lead é validado e registrado aqui e
	// só não é enviado ao GoHighLevel. Quem recebe a resposta é o visitante — o
	// formulário não falha por falta de integração.
	const destino = ghlAtivo() ? "GoHighLevel" : "log do servidor (GHL desligado)";
	// Uma linha por lead recebido, antes de falar com o GoHighLevel: se a
	// integração falhar, o registro de que o lead chegou já existe.
	console.log(
		`[lead] recebido · ${config.form._id} · destino ${destino} · ` +
			`customFields [${(lead.contactCustomFields ?? []).map((c) => c.key).join(", ") || "nenhum"}]`,
	);

	// Nunca lançam: falha de integração não pode derrubar o envio do lead.
	// CRM e e-mail são independentes e saem juntos.
	const resumo = resumoDoLead(config.form, valores);
	const emailDoVisitante = camposDeEmail(config.form, valores);
	await Promise.all([
		sendGhlLead(lead),
		enviarEmailDoLead({
			titulo: config.form.title ?? "",
			linhas: resumo,
			responderPara: emailDoVisitante,
			pagina: config.pagina,
		}),
	]);

	// O formulário também leva o visitante ao WhatsApp, com os campos na mensagem.
	const whatsappUrl = urlWhatsapp(
		config.whatsapp,
		mensagemDoLead(config.form.title, resumo),
	);

	return Response.json({ ok: true, eventId: crypto.randomUUID(), whatsappUrl });
}

/** O e-mail que o visitante digitou (campo de tipo e-mail), para `reply_to`. */
function camposDeEmail(
	form: FormularioDoSanity,
	valores: Record<string, unknown>,
): string | undefined {
	const campo = camposVisiveis(form).find((c) => c.type === "email");
	const valor = campo ? String(valores[campo.name] ?? "").trim() : "";
	return valor || undefined;
}
