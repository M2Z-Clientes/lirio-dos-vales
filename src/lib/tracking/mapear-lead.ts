import {
	campoDeEmpresa,
	camposVisiveis,
	chaveDoFormulario,
	destinoNoGhl,
	type FormularioDoSanity,
	keyDoCampo,
} from "../formulario";
import type { Attribution } from "./attribution";
import { cfGhl } from "./ghl-config";
import type { AtribuicaoGhl, CampoCustomizado, GhlLead } from "./gohighlevel";

/**
 * A conta do cliente.
 *
 * `cfForm` é a key padrão do nome do formulário (`GHL_CF_FORM`). O resto dos
 * `contactCustomFields` vem dos campos do formulário (`ghlFieldKey`).
 *
 * **`pipelineId` é opcional.** Ausente, nenhuma oportunidade é aberta: o lead
 * vira somente contato. O formulário pode apontar um funil próprio, que vence
 * este global.
 */
export type ContaGhl = {
	locationId: string;
	pipelineId?: string;
	pipelineStageId?: string;
	cfForm?: string;
};

/**
 * O GHL só tem um e-mail e um telefone nativos no contato. Um campo `email`
 * vira o nativo; um segundo e-mail/telefone não tem para onde ir sem um campo
 * personalizado definido no Studio, então fica de fora em vez de inventar key.
 */
/**
 * Key do campo que carimba o envio no contato.
 *
 * Não vem do formulário: é o relógio do **servidor**, e existe para o time
 * distinguir dois envios do mesmo formulário no mesmo dia (o upsert do GHL
 * deduplica por e-mail/telefone, então sem isso o segundo envio some).
 *
 * É uma das keys fixas do template, ao lado das de atribuição acima. O valor é
 * ISO 8601 em UTC — ordenável como texto e sem ambiguidade de fuso.
 */
export const KEY_ID_ENVIO = "id_envio";

const NATIVO_POR_TIPO: Record<string, "email" | "phone"> = {
	email: "email",
	tel: "phone",
};

const CAMPO_NOME = /^(nome|name|first_?name)$/;
const CAMPO_SOBRENOME = /^(sobrenome|last_?name|surname)$/;

/** Keys do ambiente usadas quando o campo no Studio não tem `ghlFieldKey`. */
export type KeysPadrao = {
	mensagem?: () => string | undefined;
};

/**
 * Campos do formulário que também têm uma key padrão do ambiente.
 *
 * O `ghlFieldKey` do Studio é a fonte que manda. Sem ele, um campo conhecido
 * (`Mensagem`) ainda vai para a key do ambiente (`GHL_CF_MSG`). Sem esse
 * fallback, um campo salvo sem key — como todo formulário vindo do seed —
 * chegava vazio no CRM, sem erro: a API ignora key desconhecida em silêncio.
 *
 * A key do campo é a única origem de custom field **do formulário**: UTM e
 * atribuição vão no formato nativo e nas keys fixas do template
 * (`camposDeAtribuicao`), nunca como campo do Studio.
 */
const KEY_PADRAO_DO_CAMPO: Array<{
	nome: RegExp;
	key: (padrao: KeysPadrao) => string | undefined;
}> = [
	{ nome: /mensagem|message|comentario|comment/, key: (p) => p.mensagem?.() },
];

/** Key do campo: a do Studio, senão a do ambiente, para os rótulos conhecidos. */
function keyDoCampoDoFormulario(
	nome: string,
	destino: Map<string, string>,
	padrao: KeysPadrao,
): string | undefined {
	const doStudio = destino.get(nome);
	if (doStudio) return doStudio;
	return KEY_PADRAO_DO_CAMPO.find(({ nome: re }) => re.test(nome))?.key(padrao);
}

function campo(
	key: string | null | undefined,
	valor: string | undefined,
): CampoCustomizado[] {
	const limpo = valor?.trim();
	const chave = keyDoCampo(key);
	return chave && limpo ? [{ key: chave, fieldValue: limpo }] : [];
}

/**
 * Keys fixas de atribuição no `customFields` do contato.
 *
 * Diferente de `id_envio`, estas não são carimbo do servidor: são campos
 * **fixos do template**, iguais em todo cliente, que levam ao CRM o que o
 * relatório precisa ler em coluna (e não só dentro do objeto nativo).
 *
 * As keys **são o contrato**: crie os campos com esses nomes no GHL
 * (Settings → Custom Fields) em toda sub-account. A API ignora key inexistente
 * sem erro, e o log avisa `custom field nao gravado`.
 */
export const KEY_UTM_TERM = "utm_term";
export const KEY_UTM_CONTENT = "utm_content";
export const KEY_ORIGEM = "origem";

/**
 * Campos fixos de atribuição, na ordem em que entram no `customFields`.
 *
 * `origem` é a **página de entrada** (só o caminho, ex.: `/lp/motin`), não a
 * taxonomia de canal: essa continua no `source`, onde já é um campo nativo.
 * Sai da `landing` do primeiro toque — a mesma URL que vai em
 * `attributionSource.url`, para os dois caminhos não divergirem.
 */
function camposDeAtribuicao(first: Attribution | undefined): CampoCustomizado[] {
	if (!first) return [];
	const term = first.utms?.term ?? first.term;
	const content = first.utms?.content ?? first.content;
	return [
		...campo(KEY_UTM_TERM, term),
		...campo(KEY_UTM_CONTENT, content),
		...campo(KEY_ORIGEM, primeiraVisita(first.landing)),
	];
}

/**
 * `origem` mostra o caminho de entrada, sem o domínio: `/lp/motin`. A landing
 * guardada pode vir absoluta (primeira visita com domínio) ou não; as duas
 * caem no mesmo formato, e a query some para o campo não virar uma URL enorme.
 */
function primeiraVisita(landing: string | undefined): string | undefined {
	const valor = landing?.trim();
	if (!valor) return undefined;
	try {
		return new URL(valor, "http://local").pathname;
	} catch {
		return valor.split("?")[0];
	}
}

/**
 * Converte a atribuicao do cookie no formato nativo do GHL.
 *
 * `url` e obrigatorio no modelo do GHL (`attributionSource.url`), e o unico
 * valor que temos de fato e a landing da visita — a origem completa nao vem no
 * cookie. Campo sem valor sai do objeto: mandar `undefined` explicito e o que
 * faz a API recusar o corpo em algumas versoes.
 */
function atribuicaoGhl(a: Attribution | undefined): AtribuicaoGhl | undefined {
	if (!a) return undefined;
	const out: AtribuicaoGhl = {
		url: a.landing,
		utmSource: a.utms?.source,
		utmMedium: a.utms?.medium ?? a.medium,
		utmContent: a.utms?.content ?? a.content,
		campaign: a.campaign,
		gclid: a.gclid,
		fbclid: a.fbclid,
	};
	for (const chave of Object.keys(out) as (keyof AtribuicaoGhl)[]) {
		if (!out[chave]?.trim()) delete out[chave];
	}
	return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Traduz o corpo do formulário em contato + oportunidade do GoHighLevel.
 *
 * A conta vem por parâmetro (e não de `env.ts`) para a função poder ser testada
 * sem o build do Astro, que valida as variáveis no import.
 *
 * O cliente manda o `name` de cada campo do Studio. A key do campo
 * personalizado é resolvida **aqui**, comparando com a definição do formulário:
 * o navegador nunca escolhe em que campo do CRM o valor cai.
 */
export function paraGhl(
	form: FormularioDoSanity,
	valores: Record<string, unknown>,
	last: Attribution | undefined,
	conta: ContaGhl,
	first?: Attribution,
	/** Keys padrão; por omissão, as do ambiente. O teste injeta as suas. */
	padrao: KeysPadrao = { mensagem: () => cfGhl.mensagem },
	/** Relógio do carimbo de envio. O teste injeta um fixo. */
	agora: () => Date = () => new Date(),
): GhlLead {
	const campos = camposVisiveis(form);
	const porNome = new Map(campos.map((campo) => [campo.name, campo]));
	const destino = destinoNoGhl(form);
	const campoEmpresa = campoDeEmpresa(form)?.name;

	let firstName: string | undefined;
	let lastName: string | undefined;
	let businessName: string | undefined;
	const contato: CampoCustomizado[] = [];
	const emails: string[] = [];
	const telefones: string[] = [];

	for (const [name, valor] of Object.entries(valores)) {
		const texto = typeof valor === "string" ? valor.trim() : "";
		if (!texto) continue;

		const campoDoForm = porNome.get(name);
		// Campo fora do formulário não vira campo no CRM: o navegador de um
		// visitante curioso não inventa dado.
		if (!campoDoForm) continue;

		// 1) Tipo BÁSICO: o editor escolheu “Nome/E-mail/Telefone/Empresa” no
		//    Studio. Vai para o campo nativo e nunca pede key.
		if (campoDoForm.tipoBasico) {
			switch (campoDoForm.tipoBasico) {
				case "nome":
					firstName = texto;
					continue;
				case "empresa":
					businessName = texto;
					continue;
				case "email": {
					if (emails.length === 0) emails.push(texto);
					// Um segundo e-mail só entra por key (campo personalizado).
					else
						contato.push(
							...campo(keyDoCampoDoFormulario(name, destino, padrao), texto),
						);
					continue;
				}
				case "telefone": {
					if (telefones.length === 0) telefones.push(texto);
					else
						contato.push(
							...campo(keyDoCampoDoFormulario(name, destino, padrao), texto),
						);
					continue;
				}
			}
		}

		// 2) Formulários publicados ANTES do tipo básico: o destino vem do input.
		//    email -> `email`, tel -> `phone`.
		const nativo = NATIVO_POR_TIPO[campoDoForm.type];
		if (nativo === "email" || nativo === "phone") {
			// O primeiro vira o nativo; o segundo cai no custom field, se houver key.
			const lista = nativo === "email" ? emails : telefones;
			if (lista.length === 0) lista.push(texto);
			else
				contato.push(
					...campo(keyDoCampoDoFormulario(name, destino, padrao), texto),
				);
			continue;
		}

		// 3) Legado: o nome do input diz que é nome, sobrenome ou empresa.
		if (CAMPO_NOME.test(name) || name === campoEmpresa) {
			if (name === campoEmpresa) businessName = texto;
			else firstName = texto;
			continue;
		}
		if (CAMPO_SOBRENOME.test(name) && !lastName) {
			lastName = texto;
			continue;
		}

		// 4) Qualquer outro campo só chega ao CRM por key. Sem key não vira
		// custom field: a API ignoraria a key em silêncio, e um id inventado aqui
		// seria pior que o valor faltando.
		const key = keyDoCampoDoFormulario(name, destino, padrao);
		if (key) contato.push(...campo(key, texto));
	}

	// O primeiro e-mail/telefone do formulário é o do contato.
	const email = emails.shift() ?? "";
	const phone = telefones.shift();

	const nomeFormulario = chaveDoFormulario(form);
	const nomeCompleto =
		[firstName, lastName].filter(Boolean).join(" ") ||
		email.split("@")[0] ||
		"Lead";

	return {
		locationId: conta.locationId,
		// Pipeline: o do formulário vence o global; ambos vazios = sem oportunidade.
		pipelineId: form.pipelineId?.trim() || conta.pipelineId || undefined,
		pipelineStageId: conta.pipelineStageId,
		name: `${form.title?.trim() || nomeFormulario} — ${nomeCompleto}`,
		email,
		firstName,
		lastName,
		phone,
		source: last?.channel ?? "direct",
		businessName,
		// Caminho nativo: um objeto por toque. O GHL mostra as UTMs nos relatórios
		// de atribuição dele.
		attributionSource: atribuicaoGhl(first ?? last),
		lastAttributionSource: atribuicaoGhl(last),
		// Custom fields vêm dos campos do formulário: campo com `ghlFieldKey` no
		// Studio vira campo personalizado. Fora deles, só as keys fixas do
		// template: a atribuição (`utm_term`, `utm_content`, `origem`) e o carimbo
		// `id_envio` (ver `KEY_ID_ENVIO`).
		//
		// A atribuição vem **antes** da lista do formulário porque o GHL aplica o
		// último valor da mesma key: se o editor apontar um campo para `utm_term`,
		// o que o visitante digitou é o que fica.
		contactCustomFields: [
			...camposDeAtribuicao(first ?? last),
			...contato,
			{
				key: KEY_ID_ENVIO,
				// ISO em UTC: ordenável como texto e sem fuso para confundir.
				fieldValue: agora().toISOString(),
			},
		],
	};
}
