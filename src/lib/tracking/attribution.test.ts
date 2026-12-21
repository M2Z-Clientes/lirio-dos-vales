import { expect, test } from "bun:test";
import {
	ATTR_COOKIE,
	ATTR_LAST_COOKIE,
	classify,
	cookiesDeAtribuicao,
	parse,
	serialize,
	urlComUtmDoMeta,
} from "./attribution.ts";

const SITE = "https://www.cliente.com.br";
const at = (u: string, ref = "") => classify(new URL(u, SITE), ref);

test("anuncio meta por utm paga", () => {
	const a = at("/?utm_source=facebook&utm_medium=cpc&utm_campaign=black");
	expect(a.channel).toBe("meta.cpc");
	expect(a.medium).toBe("cpc");
	expect(a.campaign).toBe("black");
});

test("anuncio meta por fbclid, sem utm nenhuma", () => {
	expect(at("/?fbclid=IwAR1").channel).toBe("meta.cpc");
});

test("anuncio google por utm paga", () => {
	expect(at("/?utm_source=google&utm_medium=cpc").channel).toBe("google.cpc");
});

test("anuncio google por gclid, e tambem wbraid/gbraid (ios/app)", () => {
	expect(at("/?gclid=Cj0KCQ").channel).toBe("google.cpc");
	expect(at("/?wbraid=abc").channel).toBe("google.cpc");
	expect(at("/?gbraid=xyz").channel).toBe("google.cpc");
});

test("post organico do instagram = meta.organic", () => {
	expect(at("/", "https://l.instagram.com/").channel).toBe("meta.organic");
	expect(at("/", "https://www.facebook.com/").channel).toBe("meta.organic");
});

test("utm de meta sem midia paga = meta.organic", () => {
	expect(at("/?utm_source=instagram&utm_medium=bio").channel).toBe(
		"meta.organic",
	);
});

test("busca organica = organic", () => {
	expect(at("/", "https://www.google.com/search?q=x").channel).toBe("organic");
	expect(at("/", "https://br.search.yahoo.com/").channel).toBe("organic");
});

test("referral externo tambem cai em organic (regra da agencia)", () => {
	expect(at("/", "https://portaldenoticias.com.br/materia").channel).toBe(
		"organic",
	);
});

test("sem referrer = direct", () => {
	const a = at("/");
	expect(a.channel).toBe("direct");
	expect(a.medium).toBe("none");
});

test("utm de google organica nao vira google.cpc", () => {
	expect(at("/?utm_source=google&utm_medium=organic").channel).toBe("organic");
});

// --- os dois casos que quebravam a atribuicao ---

test("navegacao interna NAO reclassifica a visita", () => {
	// "/" -> "/obrigado": o referrer e o proprio site, nao uma origem nova.
	const a = at("/obrigado", `${SITE}/`);
	expect(a.channel, "referrer interno tem que ser ignorado").toBe("direct");
});

test("redirect de www nao vira referral de si mesmo", () => {
	expect(at("/", "https://cliente.com.br/").channel).toBe("direct");
	expect(at("/", "https://www.cliente.com.br/").channel).toBe("direct");
});

// --- midia paga de canal nao mapeado ---

test("utm paga de outro canal nao cai em organic", () => {
	// Lead pago contado como organico e o erro caro: subestima a campanha.
	expect(at("/?utm_source=tiktok&utm_medium=paid_social").channel).toBe(
		"tiktok.cpc",
	);
	expect(at("/?utm_source=linkedin&utm_medium=cpc").channel).toBe(
		"linkedin.cpc",
	);
});

// --- first-touch / last-touch -------------------------------------------------

const nenhum = () => false;
const todos = () => true;
const nomes = (attrs: ReturnType<typeof cookiesDeAtribuicao>) =>
	attrs.map((a) => a.nome);

test("primeira visita com utm grava os dois cookies", () => {
	const a = at("/lp/motin?utm_source=facebook&utm_medium=cpc&utm_content=c1");
	expect(nomes(cookiesDeAtribuicao(a, nenhum))).toEqual([
		ATTR_COOKIE,
		ATTR_LAST_COOKIE,
	]);
});

test("entrar direto NÃO congela o first-touch", () => {
	// Sem isso, quem conheceu o site hoje sem link e amanhã chega por campanha
	// teria a origem apagada para sempre — é ela que vai no campo `origem`.
	const direto = at("/");
	expect(nomes(cookiesDeAtribuicao(direto, nenhum))).toEqual([
		ATTR_LAST_COOKIE,
	]);
});

test("visita com utm depois de uma direta grava o first-touch", () => {
	// `ATTR_LAST_COOKIE` já existe; o first-touch é o que estava faltando.
	const jaTemLast = (n: string) => n === ATTR_LAST_COOKIE;
	const campanha = at("/?utm_source=google&utm_medium=cpc");
	// O last-touch também é regravado: é o toque mais recente com atribuição.
	expect(nomes(cookiesDeAtribuicao(campanha, jaTemLast))).toEqual([
		ATTR_COOKIE,
		ATTR_LAST_COOKIE,
	]);
});

test("first-touch não muda quando já existe", () => {
	// O cookie de 90 dias não pode ser trocado por uma campanha posterior: ele
	// é a origem que vai no campo `origem` do CRM.
	const campanha = at("/?utm_source=tiktok&utm_medium=paid_social");
	const attrs = cookiesDeAtribuicao(campanha, todos);
	expect(nomes(attrs)).not.toContain(ATTR_COOKIE);
});

test("last-touch não é sobrescrito por uma visita direta", () => {
	// Navegar dentro do site não pode apagar de onde o lead veio.
	const direto = at("/obrigado");
	expect(nomes(cookiesDeAtribuicao(direto, todos))).toEqual([]);
});

test("visita com atribuição renova o last-touch", () => {
	const campanha = at("/?utm_source=newsletter&utm_medium=email");
	expect(nomes(cookiesDeAtribuicao(campanha, todos))).toEqual([
		ATTR_LAST_COOKIE,
	]);
});

// --- cookie ---

test("roundtrip do cookie preserva a atribuicao", () => {
	const a = at("/?utm_source=facebook&utm_medium=cpc&utm_campaign=natal 2026");
	const back = parse(serialize(a)) as NonNullable<ReturnType<typeof parse>>;
	expect(back.channel).toBe("meta.cpc");
	expect(back.campaign).toBe("natal 2026");
	expect(back.ts).toBe(a.ts);
});

test("cookie corrompido devolve undefined em vez de lancar", () => {
	expect(parse("%%%nao-json")).toBeUndefined();
	expect(parse(undefined)).toBeUndefined();
});

test("le cookie no formato antigo, percent-encoded", () => {
	const a = at("/?gclid=x");
	expect(parse(encodeURIComponent(JSON.stringify(a)))?.channel).toBe(
		"google.cpc",
	);
});

// --- todas as utms ---

test("guarda toda utm, inclusive as que a agencia nao previu", () => {
	const a = at(
		"/?utm_source=fb_ads_black&utm_medium=cpc&utm_campaign=black&utm_content=carrossel&utm_term=tenis&utm_id=abc123&utm_midia_offline=radio",
	);
	expect(a.utms).toEqual({
		source: "fb_ads_black",
		medium: "cpc",
		campaign: "black",
		content: "carrossel",
		term: "tenis",
		id: "abc123",
		midia_offline: "radio",
	});
});

test("visita sem utm nenhuma nao inventa o mapa", () => {
	expect(at("/").utms).toBeUndefined();
});

test("clique do Meta sem utm ganha a utm canonica, para o GA4 ver a campanha", () => {
	// O `fbclid` sozinho já era `meta.cpc` no CRM, mas o GA4 não lê `fbclid`:
	// a sessão entrava como `referral` e a linha de `meta.cpc` no Ads aparecia
	// sem sessão e com 0s de permanência.
	expect(at("/?fbclid=IwAR1").utms).toEqual({ source: "facebook", medium: "cpc" });
});

test("utm do anunciante vence a sintetizada", () => {
	const a = at("/?fbclid=IwAR1&utm_source=instagram&utm_medium=social");
	expect(a.utms).toEqual({ source: "instagram", medium: "social" });
	expect(a.channel).toBe("meta.organic");
});

test("clique do Google também não inventa utm", () => {
	// `gclid` é lido pelo Ads nativamente; só o Meta precisa do remendo.
	expect(at("/?gclid=abc").utms).toBeUndefined();
});

test("utm vazia e ignorada, e a chave e case-insensitive", () => {
	const a = at("/?utm_source=&UTM_CAMPAIGN=black");
	expect(a.utms).toEqual({ campaign: "black" });
});

test("utm sobrevive ao roundtrip do cookie", () => {
	const a = at("/?utm_source=newsletter&utm_medium=email");
	const back = parse(serialize(a)) as NonNullable<ReturnType<typeof parse>>;
	expect(back.utms).toEqual({ source: "newsletter", medium: "email" });
});

test("utm abusiva nao estoura o cookie", () => {
	// Browser corta por volta de 4 KB e descarta o cookie INTEIRO em silencio:
	// perder a atribuicao toda e pior que perder o parametro extra.
	const qs = Array.from(
		{ length: 40 },
		(_, i) => `utm_p${i}=${"x".repeat(300)}`,
	).join("&");
	const a = at(`/?${qs}`);
	expect(serialize(a).length).toBeLessThan(3000);
	expect(Object.keys(a.utms ?? {}).length).toBeLessThanOrEqual(12);
	expect(a.utms?.p0?.length).toBeLessThanOrEqual(120);
});

test("landing gigante nao domina o cookie", () => {
	const a = at(`/?${"a".repeat(5000)}`);
	expect(a.landing.length).toBeLessThanOrEqual(300);
});

// --- redirect do clique do Meta -------------------------------------------------

const url = (u: string) => new URL(u, SITE);

test("clique do Meta sem utm ganha redirect com a utm canonica", () => {
	const alvo = urlComUtmDoMeta(url("/lp/filme?fbclid=IwAR1"));
	expect(alvo).not.toBeNull();

	const q = new URL(alvo as string, SITE).searchParams;
	expect(q.get("utm_source")).toBe("facebook");
	expect(q.get("utm_medium")).toBe("cpc");
	// O `fbclid` continua: o GHL usa ele na atribuicao nativa.
	expect(q.get("fbclid")).toBe("IwAR1");
});

test("quem ja tem utm do anunciante nao e redirecionado", () => {
	// A UTM do anunciante manda, inclusive quando a campanha e organica.
	expect(urlComUtmDoMeta(url("/lp?fbclid=x&utm_source=instagram"))).toBeNull();
});

test("clique do Google nao e redirecionado", () => {
	// `gclid` o Ads le nativamente; so o Meta precisa do remendo.
	expect(urlComUtmDoMeta(url("/lp?gclid=abc"))).toBeNull();
});

test("visita comum nao e redirecionada", () => {
	expect(urlComUtmDoMeta(url("/"))).toBeNull();
	expect(urlComUtmDoMeta(url("/sobre?x=1"))).toBeNull();
});

test("o redirect nao entra em laco", () => {
	// A marca fica na URL; a segunda passagem precisa devolver null, senao o
	// visitante nunca chega na pagina.
	const primeira = urlComUtmDoMeta(url("/lp?fbclid=IwAR1")) as string;
	expect(urlComUtmDoMeta(new URL(primeira, SITE))).toBeNull();
});

test("a marca do redirect nao vira utm de campanha", () => {
	// `utm_origem` comeca com `utm_`: se entrar em `utms`, polui o CRM.
	const alvo = urlComUtmDoMeta(url("/lp?fbclid=x")) as string;
	const a = at(alvo);
	expect(a.utms).toEqual({ source: "facebook", medium: "cpc" });
	expect(a.utms?.origem).toBeUndefined();
});

test("o redirect preserva caminho, query e ancora-nao (fragmento nao vai ao servidor)", () => {
	const alvo = urlComUtmDoMeta(url("/lp/filme?a=1&b=2&fbclid=x")) as string;
	const u = new URL(alvo, SITE);
	expect(u.pathname).toBe("/lp/filme");
	expect(u.searchParams.get("a")).toBe("1");
	expect(u.searchParams.get("b")).toBe("2");
});
