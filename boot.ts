/**
 * Sobe o servidor de produção. Segredo ausente do Sanity encerra o processo
 * antes de aceitar tráfego.
 *
 * O GoHighLevel **não** entra nessa conta: sem `GHL_TOKEN`/`GHL_LOCATION_ID`
 * o site sobe normalmente e o lead só não é enviado ao CRM (`logEstadoGhl`
 * avisa no boot). Ver `docs/gohighlevel.md`.
 *
 * Não importa `lib/env.ts`. Aquele módulo exige os `PUBLIC_*`, que já foram
 * gravados no build e não existem de novo no container.
 *
 * **O servidor do Astro não sobe sozinho.** `ASTRO_NODE_AUTOSTART=disabled`
 * desliga o `listen` do `entry.mjs` e o servidor é nosso, num proxy mínimo que
 * só acrescenta o `Cache-Control` dos estáticos (ver `src/lib/estaticos.ts`).
 * As rotas continuam sendo atendidas pelo `handler` do `entry.mjs` — é ele que
 * injeta `Astro.request`/`Astro.cookies`, então não pode ser substituído.
 */
import { createServer } from "node:http";
import { CACHE, ehEstaticoComCache } from "./src/lib/estaticos.ts";
import { logEstadoGhl, logEstadoResend, validarSegredos } from "./src/lib/segredos.ts";
import { logKeysDeCampo } from "./src/lib/tracking/ghl-config.ts";

// O boot é o caminho de **produção**: encerra mesmo sem `NODE_ENV`, porque um
// container que sobe sem o token do Sanity se passa por saudável e só quebra
// quando alguém abre a pré-visualização. Em `dev` quem sobe é o `astro dev`, e
// lá `validarSegredos` só avisa (ver `segredos.ts`).
process.env.NODE_ENV ??= "production";
validarSegredos();
// Diz se o CRM está ligado; sem ele o lead só não sai do servidor.
logEstadoGhl();
logEstadoResend();
// Keys de campo personalizado são opcionais, mas uma faltando é silenciosa no
// CRM: o valor do formulário simplesmente não aparece no contato. Diz no boot.
logKeysDeCampo();

// `entry.mjs` exporta `handler` e, com o autostart desligado, não abre porta.
process.env.ASTRO_NODE_AUTOSTART = "disabled";
const { handler } = (await import("./dist/server/entry.mjs")) as {
	handler: import("node:http").RequestListener;
};

const porta = Number(Bun.env.PORT ?? 3000);
const host = Bun.env.HOST ?? "0.0.0.0";

/**
 * O `Cache-Control` de um estático tem de chegar no **header**, antes do
 * primeiro byte do corpo. O handler do Astro escreve os headers sozinho e o
 * Node os congela na primeira escrita.
 *
 * A solução é não deixar o header sair até o fim: os `res.write` do estático
 * viram buffer, e o `res.end` — que é quem grava headers e corpo de uma vez —
 * recebe o `Cache-Control` antes. O corpo sai idêntico; o que muda é o momento
 * do header.
 */
function comCacheNoEstatico(res: import("node:http").ServerResponse) {
	const escreverReal = res.write.bind(res);
	const terminarReal = res.end.bind(res);
	const partes: Buffer[] = [];

	res.write = ((pedaco: unknown, ...resto: unknown[]) => {
		partes.push(Buffer.isBuffer(pedaco) ? pedaco : Buffer.from(String(pedaco)));
		// Repassa o callback opcional (`write(chunk, cb)`).
		const cb = resto.find((arg) => typeof arg === "function") as
			| (() => void)
			| undefined;
		cb?.();
		return true;
	}) as typeof res.write;

	res.end = ((pedaco?: unknown, ...resto: unknown[]) => {
		if (pedaco && typeof pedaco !== "function") {
			partes.push(
				Buffer.isBuffer(pedaco) ? pedaco : Buffer.from(String(pedaco)),
			);
		}
		// Só 200 ganha cache: 404/304 imutável envenenaria CDN e navegador.
		if (res.statusCode === 200) res.setHeader("Cache-Control", CACHE);
		void escreverReal;
		const cb = resto.find((arg) => typeof arg === "function") as
			| (() => void)
			| undefined;
		return (terminarReal as (...args: unknown[]) => typeof res)(
			Buffer.concat(partes),
			cb,
		);
	}) as typeof res.end;
}

createServer((req, res) => {
	if (ehEstaticoComCache(req.url)) comCacheNoEstatico(res);
	handler(req, res);
}).listen(porta, host, () => {
	console.log(`[boot] servindo em http://${host}:${porta}`);
});
