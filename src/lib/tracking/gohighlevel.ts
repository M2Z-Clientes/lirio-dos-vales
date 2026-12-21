/**
 * GoHighLevel (HighLevel) — envio de lead.
 *
 * API v2 com Private Integration Token (PIT) no `Authorization`. Toda chamada
 * leva `Version: v3`; sem o header a API responde 401.
 *
 * Duas etapas: contato (`POST /contacts/upsert`, 201 tanto para criado quanto
 * para atualizado) e, com o id dele, a oportunidade (`POST /opportunities/`,
 * com barra no final).
 *
 * Campos personalizados vao por `key` (`{ key, fieldValue }`), nunca por `id`.
 * A `key` e a mesma em qualquer sub-account (`contact.empresa`), enquanto o
 * `id` muda a cada location — com key, o mesmo formulario serve para outro
 * cliente sem recadastrar campo nenhum.
 *
 * A API identifica o campo por `id` OU `key`, mas nunca aceita a key com o
 * prefixo do modelo: `contact.empresa` vira `empresa`. Key que nao existe
 * naquela conta e IGNORADA pela API, nao rejeitada — o envio nao quebra, mas o
 * valor tambem nao chega.
 *
 * Sem GHL_TOKEN e GHL_LOCATION_ID o envio se desliga sozinho: o lead é
 * validado e registrado no log, mas não vai ao CRM. O site não depende do
 * GoHighLevel para funcionar (ver `docs/gohighlevel.md`).
 */

import { ghlAtivo, segredo } from "../segredos";

const BASE = "https://services.leadconnectorhq.com";

/**
 * Log de diagnostico do envio.
 *
 * O resumo do que foi enviado e do que voltou sai **sempre**, em qualquer
 * ambiente: com e-mail e telefone mascarados, ele nao carrega dado pessoal e
 * e o unico jeito de ver um custom field sumindo no CRM de producao.
 *
 * O corpo CRU (com e-mail e telefone do lead) continua so em desenvolvimento e
 * com `GHL_LOG` definido: log de producao guardado em disco vira copia de dado
 * pessoal. Ver no terminal: `GHL_LOG=1 bun run dev` (ou `GHL_LOG=1 bun start`).
 */
const LOG_CRU = Boolean(
	import.meta.env.DEV ||
		(typeof process !== "undefined" && process.env.GHL_LOG?.trim()),
);

/**
 * Mascara o que identifica a pessoa, preservando o formato.
 *
 * `ana@cliente.com` vira `a**@cliente.com`; o DDD e os 4 ultimos digitos do
 * telefone sao o bastante para o time achar o lead no CRM sem o numero
 * inteiro no log.
 */
function mascaraEmail(email: string | undefined): string {
	if (!email) return "(sem e-mail)";
	const [usuario, dominio] = email.split("@");
	if (!dominio) return "***";
	return `${usuario.slice(0, 1)}***@${dominio}`;
}

function mascaraTelefone(tel: string | undefined): string {
	if (!tel) return "(sem telefone)";
	const digitos = tel.replace(/\D/g, "");
	if (digitos.length < 6) return "***";
	return `***${digitos.slice(-4)}`;
}

/** Corpo de requisicao/resposta no terminal, indentado. So em desenvolvimento. */
function logCorpo(titulo: string, valor: unknown) {
	if (!LOG_CRU) return;
	let texto: string;
	try {
		texto = JSON.stringify(valor, null, 2) ?? String(valor);
	} catch {
		texto = String(valor);
	}
	console.log(`\n[GHL] ${titulo}\n${texto}\n`);
}

/**
 * Valor de um campo personalizado, pelo tipo do campo:
 * texto -> string, numerico/monetario -> number, checkbox/multipla -> string[].
 *
 * `key` e a chave **sem** o prefixo do modelo: `empresa`, nao `contact.empresa`.
 * `keyDoCampo` (em `formulario.ts`) faz essa limpeza.
 */
export type CampoCustomizado = {
	key: string;
	fieldValue: string | number | string[];
};

/**
 * Atribuicao do contato, no formato dos campos NATIVOS do GHL
 * (`attributionSource` e `lastAttributionSource`).
 *
 * Mandar isto e o "melhor esforco": esses campos aparecem na documentacao como
 * RESPOSTA, nao como corpo de escrita. Se a conta ignorar, nada quebra; se
 * aceitar, o GHL mostra a atribuicao e as UTMs nos relatorios dele. Este e o
 * UNICO caminho das UTMs — elas nao viram campo personalizado.
 */
export type AtribuicaoGhl = {
	url?: string;
	campaign?: string;
	utmSource?: string;
	utmMedium?: string;
	utmContent?: string;
	referrer?: string;
	campaignId?: string;
	gclid?: string;
	fbclid?: string;
};

export type GhlLead = {
	/** Conta (sub-account) onde o contato nasce. Obrigatorio. */
	locationId: string;
	/**
	 * Pipeline do funil. **Opcional**: sem ele o contato é criado e nenhuma
	 * oportunidade é aberta — é o comportamento padrão.
	 */
	pipelineId?: string;
	/** Etapa da pipeline. Opcional: sem ela, entra na primeira. */
	pipelineStageId?: string;
	/** Nome da oportunidade, o que o time le no funil. */
	name: string;
	/** Status da oportunidade. Padrao `open`. */
	status?: "open" | "won" | "lost" | "abandoned";
	/** Contato: identifica a pessoa no upsert (dedupe por e-mail ou telefone). */
	email: string;
	/** Contato: primeiro nome. Tambem compoe o `name` do contato. */
	firstName?: string;
	/** Contato: sobrenome. Tambem compoe o `name` do contato. */
	lastName?: string;
	/** Contato: telefone. */
	phone?: string;
	/** Contato: origem gravada no campo nativo `source`. */
	source?: string;
	/**
	 * Nome da empresa do lead. Garante a empresa em `POST /businesses` — criada
	 * uma vez por location — e vai no `companyName` nativo do contato.
	 */
	businessName?: string;
	/** Atribuicao no campo nativo do GHL (melhor esforco, ver `AtribuicaoGhl`). */
	attributionSource?: AtribuicaoGhl;
	/** Atribuicao de ultimo toque, no campo nativo do GHL. */
	lastAttributionSource?: AtribuicaoGhl;
	/** Oportunidade: valor monetario. */
	monetaryValue?: number;
	/** Campos personalizados do CONTATO. */
	contactCustomFields?: CampoCustomizado[];
	/** Campos personalizados da OPORTUNIDADE. */
	opportunityCustomFields?: CampoCustomizado[];
};

/**
 * Recupera uma empresa ja criada pelo nome, para nao duplicar a cada lead.
 *
 * `GET /businesses/` devolve todas da location (com paginacao). Compara sem
 * caixa e sem espaco sobrando: "ACME" e "acme " sao o mesmo cliente.
 *
 * A barra final é obrigatoria nas duas rotas de empresa: sem ela a API responde
 * **404**, nao 401. Como a busca falhava calada, todo lead tentava criar a
 * empresa de novo e a criacao tambem dava 404.
 */
async function buscarEmpresa(
	token: string,
	locationId: string,
	nome: string,
): Promise<string | undefined> {
	const alvo = normalizaNome(nome);
	const url = `${BASE}/businesses/?locationId=${encodeURIComponent(locationId)}&limit=100`;

	for (let skip = 0; skip < 1000; skip += 100) {
		const res = await fetch(`${url}&skip=${skip}`, {
			headers: headers(token),
		});
		if (!res.ok) {
			console.warn("\n[GHL] GET /businesses/ — falhou", res.status);
			logCorpo("GET /businesses/ — corpo", await res.text().catch(() => ""));
			return undefined;
		}

		const dados = (await res.json().catch(() => null)) as {
			businesses?: Array<{ id?: string; name?: string }>;
		} | null;
		const lista = dados?.businesses ?? [];
		const achada = lista.find((b) => normalizaNome(b.name ?? "") === alvo);
		if (achada?.id) return achada.id;
		if (lista.length < 100) return undefined; // ultima pagina
	}
	return undefined;
}

function normalizaNome(nome: string): string {
	return nome.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Garante a empresa do lead no GHL e devolve o id.
 *
 * Ausencia de empresa nao pode derrubar o lead: se a busca ou a criacao
 * falharem, o contato segue com o nome em `companyName`.
 *
 * Observacao: a API nao documenta vinculo entre contato e empresa, entao o que
 * liga os dois aqui e o nome do registro e o `companyName` do contato.
 */
async function garantirEmpresa(
	token: string,
	locationId: string,
	nome: string,
): Promise<string | undefined> {
	const existente = await buscarEmpresa(token, locationId, nome);
	if (existente) {
		logCorpo("Empresa ja existia", { id: existente, nome });
		return existente;
	}

	const corpo = { locationId, name: nome.trim() };
	// A rota exige a barra final. Sem ela a API responde 404 ("nao encontrado"),
	// nao 401 — o erro parece rota inexistente, e é isso que confunde.
	logCorpo("POST /businesses/ — enviado", corpo);
	const res = await chamar(token, "/businesses/", corpo);
	if (!res.ok) {
		console.error(
			"[GHL] erro empresa",
			res.status,
			await res.text().catch(() => ""),
		);
		return undefined;
	}

	// A resposta vem com a chave escrita `buiseness` (sic, na API).
	const dados = (await res.json().catch(() => null)) as {
		buiseness?: { id?: string };
		business?: { id?: string };
	} | null;
	const id = dados?.buiseness?.id ?? dados?.business?.id;
	logCorpo("POST /businesses/ — resposta", dados);
	if (!id) console.warn("[GHL] empresa criada sem id na resposta");
	return id;
}

/** Vazio nao vai no corpo: a API trata `""` como valor e apagaria o que ja existe. */
function limpo(valor: string | undefined): string | undefined {
	const texto = valor?.trim();
	return texto || undefined;
}

function headers(token: string) {
	return {
		Authorization: `Bearer ${token}`,
		Version: "v3",
		"Content-Type": "application/json",
	};
}

/** 400/401/422 tem corpos diferentes; o log nao pode lancar. */
async function lerCorpo(res: Response): Promise<unknown> {
	const texto = await res.text().catch(() => "");
	if (!texto) return null;
	try {
		return JSON.parse(texto) as unknown;
	} catch {
		return texto;
	}
}

function chamar(
	token: string,
	caminho: string,
	body: unknown,
): Promise<Response> {
	return fetch(`${BASE}${caminho}`, {
		method: "POST",
		headers: headers(token),
		body: JSON.stringify(body),
	});
}

/**
 * Campos que nao estao documentados no corpo do upsert. Se a conta recusar o
 * corpo (400/422), eles saem e o upsert e refeito — o lead vale mais que a
 * atribuicao.
 *
 * `businessId` fica fora: a API responde 422 ("property businessId should not
 * exist") SEMPRE. Mantê-lo aqui só trocaria uma recusa por outra, e o recuo
 * levaria junto a atribuicao, que a conta aceita. A empresa visivel no contato
 * é o `companyName`; o registro em `/businesses/` segue existindo.
 */
const CAMPOS_OTIMISTAS = [
	"attributionSource",
	"lastAttributionSource",
] as const;

/**
 * Upsert do contato com os campos otimistas, com recuo.
 *
 * Ver `CAMPOS_OTIMISTAS`: se a conta os recusar, o contato entra mesmo assim,
 * sem eles.
 *
 * O corpo da resposta e lido ANTES do recuo (uma Response so pode ser lida uma
 * vez) e devolvido no `Response` final, para o log de erro continuar util.
 */
async function upsertContato(
	token: string,
	body: Record<string, unknown>,
): Promise<{ res: Response; corpo?: string }> {
	const temOtimista = CAMPOS_OTIMISTAS.some((campo) => body[campo]);
	const res = await chamar(token, "/contacts/upsert", body);
	if (res.ok || !temOtimista) return { res };
	if (res.status !== 400 && res.status !== 422) return { res };

	const corpo = await res.text().catch(() => "");
	const semOtimista = { ...body };
	const removidos = CAMPOS_OTIMISTAS.filter((campo) => body[campo]);
	for (const campo of CAMPOS_OTIMISTAS) delete semOtimista[campo];

	// Nomeia os campos: um 422 por motivo desconhecido (custom field invalido,
	// por exemplo) fica evidente quando a lista aparece diferente do esperado.
	console.warn(
		`[GHL] upsert recusou campo nao documentado (${res.status}); reenviando sem: ${removidos.join(", ")}`,
		corpo || "",
	);
	return { res: await chamar(token, "/contacts/upsert", semOtimista) };
}

/**
 * O que aconteceu com o envio. `desligado` é estado normal, não erro: é a
 * execução sem `GHL_TOKEN`/`GHL_LOCATION_ID` (ver `ghlAtivo`).
 */
export type ResultadoEnvio = "enviado" | "desligado" | "falhou";

/** Nunca lanca: o lead ja foi aceito, falha de integracao vira log. */
export async function sendGhlLead(lead: GhlLead): Promise<ResultadoEnvio> {
	const token = segredo("GHL_TOKEN");
	if (!token || !ghlAtivo()) {
		// Sem o CRM configurado o lead não se perde: quem chamou já validou e
		// registrou no log. O site (formulário, GA4) continua funcionando.
		console.log(
			"[GHL] desligado: lead validado e registrado no log, sem envio ao CRM",
		);
		return "desligado";
	}

	try {
		const nome = [limpo(lead.firstName), limpo(lead.lastName)]
			.filter(Boolean)
			.join(" ");

		// Empresa antes do contato: o registro em `/businesses/` nasce primeiro, mas
		// o vinculo com o contato é pelo nome (`companyName`), nao pelo id.
		const empresa = limpo(lead.businessName);
		if (empresa) await garantirEmpresa(token, lead.locationId, empresa);

		const corpoContato = {
			locationId: lead.locationId,
			email: limpo(lead.email),
			phone: limpo(lead.phone),
			firstName: limpo(lead.firstName),
			lastName: limpo(lead.lastName),
			name: nome || undefined,
			// `companyName` e campo nativo e documentado do contato — é por ele que o
			// contato mostra a empresa. O texto vem do mesmo campo do formulário que
			// cria a empresa, então os dois nunca divergem. `businessId` NAO vai no
			// corpo: a API responde 422 sempre ("property businessId should not exist").
			companyName: empresa,
			source: limpo(lead.source),
			// Campos personalizados vêm só dos campos do formulário. A atribuição e as
			// UTMs vão no formato nativo, ao lado.
			attributionSource: lead.attributionSource,
			lastAttributionSource: lead.lastAttributionSource,
			customFields: lead.contactCustomFields?.length
				? lead.contactCustomFields
				: undefined,
		};
		logCorpo("POST /contacts/upsert — enviado", corpoContato);

		const { res: resContato, corpo: corpoRecusado } = await upsertContato(
			token,
			corpoContato,
		);
		if (!resContato.ok) {
			console.error(
				"[GHL] erro contato",
				resContato.status,
					corpoRecusado ?? (await resContato.text().catch(() => "")),
				);
				return "falhou"; // sem contato nao ha id para pendurar a oportunidade
			}

		const salvo = (await resContato.json().catch(() => null)) as {
			new?: boolean;
			contact?: {
				id?: string;
				email?: string;
				/** Volta preenchido se a conta aceitou o campo nativo. */
				attributionSource?: unknown;
				lastAttributionSource?: unknown;
				/** Os custom fields que a conta reconheceu e gravou. */
				customFields?: Array<{
					id?: string;
					key?: string;
					fieldValue?: unknown;
				}>;
			};
		} | null;
		const contactId = salvo?.contact?.id;

		// A API IGNORA em silencio a key que nao existe na conta (e a que vem com
		// prefixo do modelo). Comparar o que foi enviado com o que voltou e a unica
		// forma de ver isso no log: `faltando` e o campo que nao chegou.
		const enviados = (lead.contactCustomFields ?? []).map((c) => c.key);
		const gravados = (salvo?.contact?.customFields ?? []).map((c) => c.key);
		const faltando = enviados.filter((key) => !gravados.includes(key));

		// Resumo em UMA linha, sempre: em producao e o que se tem para conferir se
		// o lead entrou e se os custom fields foram gravados.
		console.log(
			`[GHL] POST /contacts/upsert ${resContato.status} · ` +
				`${salvo?.new === true ? "novo" : "atualizado"} · ` +
				`contato ${contactId ?? "(sem id)"} · ` +
				`${mascaraEmail(lead.email)} ${mascaraTelefone(lead.phone)} · ` +
				`customFields enviados [${enviados.join(", ") || "nenhum"}] ` +
				`gravados [${gravados.join(", ") || "nenhum"}]`,
		);
		if (faltando.length > 0) {
			console.warn(
				`[GHL] custom field nao gravado no contato (key inexistente na conta?): ${faltando.join(", ")}`,
			);
		}

		logCorpo("POST /contacts/upsert — resposta", {
			Novo: salvo?.new === true,
			ContatoId: contactId ?? "(sem id)",
			CustomFieldsEnviados: enviados,
			CustomFieldsGravados: gravados,
			Faltando: faltando,
			// Se vier `null`, a conta ignorou/recusou o campo nativo: as UTMs nao
			// foram registradas na atribuicao do GHL.
			AtribuicaoVoltou: salvo?.contact?.attributionSource ?? null,
			UltimoToqueVoltou: salvo?.contact?.lastAttributionSource ?? null,
		});
		if (!contactId) {
			console.warn("[GHL] resposta sem contact.id: oportunidade ignorada");
			return "enviado";
		}

		// Sem pipeline não há onde colocar a oportunidade. É o padrão: o lead vira
		// contato e o funil fica com o time comercial.
		const pipelineId = limpo(lead.pipelineId);
		if (!pipelineId) {
			console.log(
				`[GHL] contato ${contactId} salvo; sem pipeline, nenhuma oportunidade criada`,
			);
			return "enviado";
		}

		const corpoOportunidade = {
			pipelineId,
			locationId: lead.locationId,
			name: lead.name,
			status: lead.status ?? "open",
			contactId,
			pipelineStageId: lead.pipelineStageId,
			monetaryValue: lead.monetaryValue,
			// Mesma origem do contato: o funil e o contato contam a mesma historia.
			// `source` nao aparece documentado no corpo da oportunidade, mas e campo
			// da resposta; vai no melhor esforco, como a atribuicao do contato.
			source: limpo(lead.source),
			customFields: lead.opportunityCustomFields?.length
				? lead.opportunityCustomFields
				: undefined,
		};
		logCorpo("POST /opportunities/ — enviado", corpoOportunidade);

		const resOportunidade = await chamar(
			token,
			"/opportunities/",
			corpoOportunidade,
		);
		if (resOportunidade.ok) {
			// Resumo sempre; corpo cru so com `GHL_LOG`.
			console.log(
				`[GHL] POST /opportunities/ ${resOportunidade.status} · "${lead.name}" criada`,
			);
			logCorpo(
				"POST /opportunities/ — resposta",
				await lerCorpo(resOportunidade),
			);
			return "enviado";
		}

		const corpo = await lerCorpo(resOportunidade);
		const recusa = corpo as {
			code?: unknown;
			meta?: { existingId?: unknown };
		} | null;

		// Ja existe oportunidade deste contato nesta pipeline: a API recusa por
		// codigo (nao por mensagem). E esperado, nao e erro.
		if (
			resOportunidade.status === 400 &&
			recusa?.code === "OPPORTUNITY_NO_DUPLICATE"
		) {
			const existente = recusa.meta?.existingId;
			console.warn(
				`[GHL] oportunidade ja existe na pipeline ${lead.pipelineId}` +
					(existente ? ` (id ${String(existente)})` : ""),
				);
				return "enviado";
			}

			console.error("[GHL] erro oportunidade", resOportunidade.status, corpo);
			// O contato já entrou; a oportunidade é o que faltou.
			return "enviado";
		} catch (e) {
			console.error("[GHL] falha de rede:", e);
			return "falhou";
		}
	}
