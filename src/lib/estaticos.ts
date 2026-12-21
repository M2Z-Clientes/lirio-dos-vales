/**
 * Cache (`Cache-Control`) dos estáticos servidos de `public/` e de `/_astro/`.
 *
 * **Por que não no `astro.config.mjs`.** O `server.headers` do Astro descreve
 * cabeçalhos de *rotas de página*; estáticos de `public/` são servidos pelo
 * handler de arquivos do `@astrojs/node`, que só marca `/_astro/*` como
 * imutável **pelo pathname** e deixa o resto em `max-age=0`.
 *
 * **Por que não subir o servidor pelo `startServer()` exportado.** Quem injeta
 * `Astro.request`/`Astro.cookies` nas rotas é o `entry.mjs`; chamar
 * `startServer()` de fora dele deixa toda página em 500 — e o sintoma não
 * aponta para cá.
 *
 * Então o `entry.mjs` roda normalmente e expõe o `handler` dele; o site sobe
 * por um proxy mínimo que acrescenta o `Cache-Control` nos estáticos e
 * repassa todo o resto sem tocar.
 */

/**
 * Prefixos que ganham cache longo.
 *
 * `/_astro/` é o CSS e o JS do build — o adapter marca pelo pathname interno,
 * mas o caminho que chega aqui é o público, então a regra é nossa também.
 * `fonts`, `logo` e o `tracking.js` gerado no build são os que o PageSpeed
 * acusa. Projeto que não usa um deles simplesmente não tem o arquivo.
 */
export const PREFIXOS = [
	"/_astro/",
	"/fonts/",
	"/logo/",
	"/tracking.js",
] as const;

/** 1 ano, imutável: trocar o arquivo exige nome novo (o build já versiona por hash). */
export const CACHE = "public, max-age=31536000, immutable";

/** `/logo/logo.svg?v=2` também casa: só o caminho importa. */
export function ehEstaticoComCache(url: string | undefined): boolean {
	if (!url) return false;
	const caminho = url.split("?")[0]?.split("#")[0] ?? "";
	return PREFIXOS.some((prefixo) => caminho.startsWith(prefixo));
}
