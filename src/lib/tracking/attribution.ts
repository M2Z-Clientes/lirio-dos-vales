/**
 * Atribuicao de origem do lead.
 *
 * Taxonomia definida pela agencia (2026-09-21). Os valores vao nos campos
 * NATIVOS do GHL (`source`, e `attributionSource` para as UTMs) — nunca em
 * campo personalizado.
 *
 *   meta.cpc      anuncio Meta      (utm paga de meta/instagram, ou fbclid)
 *   google.cpc    anuncio Google    (utm paga de google, ou gclid/wbraid/gbraid)
 *   meta.organic  post organico     (referrer do facebook/instagram, sem clique pago)
 *   organic       busca organica    (e todo tráfego nao identificado como pago)
 *   direct        sem referrer
 *   <fonte>.cpc   midia paga de outro canal (tiktok.cpc, linkedin.cpc)
 *
 * Gravada em cookie first-party pelo middleware \(HTTP, nao document.cookie):
 * o Safari corta cookie escrito por JS em 7 dias, e a janela de conversao de
 * uma LP e maior que isso.
 *
 * `cat_attr`      first-touch — como a pessoa conheceu o cliente
 * `cat_attr_last` last-touch  — o que trouxe ela na visita que converteu
 */

export const ATTR_COOKIE = "cat_attr";
export const ATTR_LAST_COOKIE = "cat_attr_last";
export const ATTR_MAX_AGE = 60 * 60 * 24 * 90; // 90 dias

/**
 * Marca interna do redirect de UTM (ver `urlComUtmDoMeta`).
 *
 * Começa com `utm_` de propósito, para o GA4 lê-la se quiser, mas é
 * **ignorada** por `utmsDaUrl`: não é campanha, é o antídoto contra laço.
 */
export const MARCA_DO_REDIRECT = "utm_origem";

export type CanalFixo =
	| "meta.cpc"
	| "google.cpc"
	| "meta.organic"
	| "organic"
	| "direct";

/**
 * Midia paga de canal nao mapeado: `<utm_source>.cpc`. A UTM e texto livre, entao
 * o tipo tambem e. O sufixo `.cpc` e o que garante que o lead pago nunca caia em
 * `organic` — o erro mais caro do relatorio.
 */
export type CanalPagoCustomizado = `${string}.cpc`;

export type Channel = CanalFixo | CanalPagoCustomizado;

export type Attribution = {
	/** Vai em `source` e no campo personalizado de origem. É o rótulo que o time lê no GHL. */
	channel: Channel;
	/** Vai em `traffic_medium`. */
	medium: "cpc" | "organic" | "none";
	campaign?: string;
	content?: string;
	term?: string;
	gclid?: string;
	fbclid?: string;
	/**
	 * Todas as UTMs da visita, inclusive as que a agência não conhece por nome
	 * (`utm_id`, `utm_source`, parâmetro inventado pelo cliente). O CRM recebe
	 * tudo: filtrar aqui faria o time descobrir a perda depois, no relatório.
	 * Chave em minúsculas, sem o prefixo `utm_`.
	 */
	utms?: Record<string, string>;
	/** URL completa da landing (com query). Vai em `attributionSource.url` do GHL. */
	landing: string;
	ts: number;
};

const META_HOSTS = /(^|\.)(facebook|instagram|fb|ig)\.(com|me|net)$/;
const PAID_MEDIUM = /^(cpc|ppc|paid|paidsocial|paid_social|cpm|display|ads)$/;

/** Teto de parâmetros guardados: query string abusiva não vira cookie gigante. */
const MAX_UTMS = 12;

/** Valor de UTM maior que isso é lixo ou abuso, e ocupa cookie que o navegador corta. */
const MAX_UTM_VALOR = 120;

/**
 * Orçamento aproximado de uma linha em bytes, para não passar do limite do
 * cookie (browsers cortam por volta de 4 KB e o valor some sem erro).
 */
const MAX_UTM_BYTES = 2000;

/**
 * Toda UTM da URL, com a chave sem `utm_`. O que importa no CRM é o valor que o
 * cliente colocou na campanha, não a lista de nomes que a agência previu.
 *
 * Tem teto de quantidade, de tamanho por valor e de bytes totais: uma URL com
 * 200 UTMs longas estouraria o cookie, e o navegador descarta o cookie inteiro
 * — aí a visita perde a atribuição toda, não só o parâmetro extra.
 */
export function utmsDaUrl(url: URL): Record<string, string> | undefined {
	const utms: Record<string, string> = {};
	let bytes = 0;
	for (const [chave, valor] of url.searchParams) {
		const nome = chave.toLowerCase();
		if (!nome.startsWith("utm_")) continue;
		// Marca interna do redirect (ver `urlComUtmDoMeta`): não é campanha.
		if (nome === "utm_origem") continue;
		const limpo = valor.trim().slice(0, MAX_UTM_VALOR);
		if (!limpo) continue;
		const gasto = nome.length + limpo.length + 6; // "key":"value",
		if (bytes + gasto > MAX_UTM_BYTES) break;
		bytes += gasto;
		utms[nome.slice(4)] = limpo;
		if (Object.keys(utms).length >= MAX_UTMS) break;
	}
	return Object.keys(utms).length > 0 ? utms : undefined;
}

/**
 * Landing page guardada no cookie: a URL completa importa para o campo nativo
 * `attributionSource.url` do GHL. A query entra limitada — URL inteira com 40
 * UTMs estoura o cookie, e cookie estourado perde a atribuicao toda.
 */
const MAX_LANDING = 300;

function landingDe(url: URL): string {
	return url.href.slice(0, MAX_LANDING);
}

/**
 * UTMs sintetizadas para clique pago que chega **sem** `utm_`.
 *
 * O Meta manda o clique só com `fbclid`. O CRM já entende isso (`meta.cpc`),
 * mas o **GA4 e o Google Ads não veem o `fbclid`**: sem UTM a sessão entra como
 * `referral` e some do relatório de campanha — é o que faz a linha de `meta.cpc`
 * no Ads aparecer sem sessão e com tempo médio 0s.
 *
 * A agência define `meta.cpc` como a origem canônica do clique do Meta (ver o
 * topo deste arquivo). O GA4 recebe a mesma classificação que o GHL, para os
 * dois relatórios falarem do mesmo lead.
 *
 * Só entra quando o clique **não tem UTM nenhuma**: UTM do anunciante sempre
 * vence, inclusive quando a campanha é orgânica.
 */
const UTM_DO_META = { source: "facebook", medium: "cpc" } as const;

/**
 * URL para onde mandar o visitante quando o clique pago chegou **sem UTM**.
 *
 * O GA4 só atribui uma sessão a campanha quando ela traz `utm_source` e
 * `utm_medium` na URL. O `fbclid` não serve: ele é do Meta, não do GA4. Sem
 * isso, o clique do anúncio entra como `referral` e a linha de `meta.cpc` no
 * Google Ads aparece **sem sessão e com 0s de permanência**.
 *
 * A correção é um redirect único (302) para a mesma página com a UTM canônica
 * acrescentada. Só isso é o que o GA4 entende nativamente — nada de evento
 * personalizado nem configuração no container.
 *
 * Devolve `null` quando **não** há nada a fazer:
 *   - a URL já tem UTM (do anunciante: ele manda, mesmo sendo orgânica);
 *   - não há `fbclid` (clique do Google já vem com `gclid`, que o Ads lê);
 *   - a marca `utm_origem=meta` já está na URL — evita laço no redirect.
 */
export function urlComUtmDoMeta(url: URL): string | null {
	const q = url.searchParams;
	// A marca vem antes de qualquer outra checagem: ela também começa com
	// `utm_`, e deixá-la para o fim faria o redirect se repetir para sempre.
	if (q.get(MARCA_DO_REDIRECT)) return null;
	if (!q.get("fbclid")?.trim()) return null;
	if (utmsDaUrl(url)) return null;

	const destino = new URL(url.href);
	destino.searchParams.set("utm_source", UTM_DO_META.source);
	destino.searchParams.set("utm_medium", UTM_DO_META.medium);
	// Marca própria: se o redirect voltar por qualquer motivo, ele não repete.
	destino.searchParams.set(MARCA_DO_REDIRECT, "meta");
	return destino.pathname + destino.search;
}

/**
 * Ordem: UTM > clique pago > referrer > direta.
 *
 * Clique pago vem antes do referrer de proposito: um clique do Google Ads chega
 * com referrer `google.com` e um do Meta com `l.facebook.com` — classificar pelo
 * referrer transformaria o lead mais caro em organico.
 */
export function classify(url: URL, referrer: string): Attribution {
	const q = (k: string) => url.searchParams.get(k)?.trim() || undefined;

	const base = {
		campaign: q("utm_campaign"),
		content: q("utm_content"),
		term: q("utm_term"),
		gclid: q("gclid") ?? q("wbraid") ?? q("gbraid"),
		fbclid: q("fbclid"),
		utms: utmsDaUrl(url),
		landing: landingDe(url),
		ts: Date.now(),
	};

	const utmSource = q("utm_source")?.toLowerCase();
	if (utmSource) {
		const utmMedium = q("utm_medium")?.toLowerCase() ?? "";
		const paid = PAID_MEDIUM.test(utmMedium);
		if (/facebook|instagram|meta|^fb$|^ig$/.test(utmSource)) {
			return {
				...base,
				...(paid ? cpc("meta.cpc") : organicAs("meta.organic")),
			};
		}
		if (/google/.test(utmSource)) {
			return { ...base, ...(paid ? cpc("google.cpc") : organicAs("organic")) };
		}
		// Midia paga de outro canal (tiktok, linkedin): `<source>.cpc` segue o
		// mesmo padrao. Sem isso o lead pago cairia em organico — o erro caro.
		return {
			...base,
			...(paid ? cpc(`${utmSource}.cpc` as Channel) : organicAs("organic")),
		};
	}

	if (base.gclid) return { ...base, ...cpc("google.cpc") };
	if (base.fbclid) {
		return {
			...base,
			// O `fbclid` sozinho vira `meta.cpc` para o CRM **e** para o GA4/Ads.
			utms: { ...UTM_DO_META, ...base.utms },
			...cpc("meta.cpc"),
		};
	}

	const host = hostnameOf(referrer);
	// Referrer interno é navegacao dentro do site, nao origem nova. Sem isso, ir
	// de "/" para "/obrigado" reclassificaria a visita e apagaria a campanha.
	const external = host !== "" && host !== hostnameOf(url.href);

	if (!external) return { ...base, ...direct() };
	if (META_HOSTS.test(host)) return { ...base, ...organicAs("meta.organic") };
	// Busca organica e qualquer referral externo: a agencia trata os dois como
	// `organic` — o que importa e separar pago de nao-pago.
	return { ...base, ...organicAs("organic") };
}

const cpc = (channel: Channel) => ({ channel, medium: "cpc" as const });
const organicAs = (channel: Channel) => ({
	channel,
	medium: "organic" as const,
});
const direct = () => ({ channel: "direct" as const, medium: "none" as const });

/**
 * Hostname minusculo e sem `www.` — `www.site.com` e `site.com` sao o mesmo
 * site, e manter o prefixo faria um redirect de www virar referral de si mesmo.
 */
export function hostnameOf(url: string | undefined): string {
	const value = url?.trim() ?? "";
	if (!value) return "";
	try {
		const host = new URL(value).hostname.toLowerCase();
		return host.startsWith("www.") ? host.slice(4) : host;
	} catch {
		return "";
	}
}

/** Sem encodeURIComponent: o Astro encoda o cookie ao gravar e devolve o valor já decodado. */
export function serialize(a: Attribution): string {
	return JSON.stringify(a);
}

/**
 * Quem grava cada cookie na visita. Devolve os cookies a **regravar**, para o
 * middleware não repetir a regra (e o teste cobrar ela sozinho).
 *
 * `first` (first-touch) só nasce de visita com atribuição de verdade: entrar
 * direto não pode congelar `direct`, senão quem conheceu o site hoje sem link e
 * amanhã chega por campanha perde a origem para sempre — e é ela que vai no
 * campo `origem` do CRM. Visitante com atribuição renovando o cookie também
 * estende a janela de 90 dias.
 *
 * `last` (last-touch) é sempre o toque mais recente que não seja `direct`.
 */
export function cookiesDeAtribuicao(
	attr: Attribution,
	tem: (nome: string) => boolean,
): Array<{ nome: string; valor: string }> {
	const valor = serialize(attr);
	const out: Array<{ nome: string; valor: string }> = [];
	if (attr.channel !== "direct" && !tem(ATTR_COOKIE)) {
		out.push({ nome: ATTR_COOKIE, valor });
	}
	if (attr.channel !== "direct" || !tem(ATTR_LAST_COOKIE)) {
		out.push({ nome: ATTR_LAST_COOKIE, valor });
	}
	return out;
}

export function parse(raw: string | undefined): Attribution | undefined {
	if (!raw) return undefined;
	try {
		return JSON.parse(raw) as Attribution;
	} catch {
		try {
			return JSON.parse(decodeURIComponent(raw)) as Attribution;
		} catch {
			return undefined; // cookie corrompido nao pode derrubar o envio do lead
		}
	}
}
