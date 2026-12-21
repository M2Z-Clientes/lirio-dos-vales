/**
 * Estado das integrações externas, para o **Studio**.
 *
 * O schema é empacotado junto com o Studio, então este módulo roda no navegador
 * e dentro do `sanity schema extract` (Node). Nenhuma chamada a `Bun` aqui.
 *
 * **De onde vem o dado.** O segredo do GHL só existe no servidor, e o
 * `PUBLIC_GTM_ID` é do build — o bundle do Studio não vê nenhum dos dois. A
 * resposta certa está no endpoint `/api/integracoes`, consultado pelo
 * componente (`useEstadoDasIntegracoes`).
 *
 * Já tentamos publicar o estado como um `script` na página `/studio`, mas o
 * `@sanity/astro` injeta a própria rota `/studio/[...params]` e, em `dev`, ela
 * **vence** a nossa: o script nunca aparecia e o Studio mostrava "tudo
 * configurado" mesmo sem as variáveis. Por isso o endpoint.
 *
 * **`sanity schema extract`** não tem HTTP: lê do ambiente do processo, onde o
 * segredo existe. Sem `Bun` nem ambiente, assume **ligado** — o schema extraído
 * é o da conta completa, e não queremos um campo obrigatório sumindo do extrato
 * só porque o CI não tinha o token.
 */

export type EstadoIntegracoes = { ghl: boolean; gtm: boolean };

/** Caminho do endpoint que informa o estado (ver `src/pages/api/integracoes.ts`). */
export const ROTA_ESTADO = "/api/integracoes";

const ROTA = ROTA_ESTADO;

function doProcesso(): boolean | undefined {
	// No navegador nem `Bun` nem `process` existem. Cada um é checado por
	// `typeof`, que não lança em identificador indefinido — acessar
	// `process.env` direto estourava com `ReferenceError: process is not
	// defined` e derrubava a hidratação do Studio.
	const bun = (globalThis as { Bun?: { env?: Record<string, string | undefined> } }).Bun;
	const node = (globalThis as { process?: { env?: Record<string, string | undefined> } })
		.process;
	const ambiente = bun?.env ?? node?.env;
	if (!ambiente) return undefined;
	const token = ambiente.GHL_TOKEN?.trim();
	const location = ambiente.GHL_LOCATION_ID?.trim();
	if (!token && !location) return undefined;
	return Boolean(token && location);
}

/**
 * Lê o estado do servidor. Usado pelo componente, que já está no navegador.
 *
 * `undefined` = não deu para saber (Studio aberto fora do site, por exemplo
 * `sanity dev` sem a API): o chamador decide o padrão, que é **não acusar**.
 */
export async function buscarEstadoDasIntegracoes(): Promise<
	EstadoIntegracoes | undefined
> {
	try {
		const res = await fetch(ROTA, { headers: { accept: "application/json" } });
		if (!res.ok) return undefined;
		const dados = (await res.json()) as Partial<EstadoIntegracoes>;
		if (typeof dados.ghl !== "boolean") return undefined;
		return { ghl: dados.ghl, gtm: Boolean(dados.gtm) };
	} catch {
		return undefined;
	}
}

/**
 * Versão **síncrona**, para o schema — que é avaliado no bundle, sem fetch.
 *
 * No `sanity schema extract` (Node, com o ambiente do processo) responde de
 * verdade. No navegador devolve "tudo ligado": quem mostra o estado real é a
 * página, via `buscarEstadoDasIntegracoes`. Errar para o lado de "ligado" aqui
 * só deixa os campos editáveis — nunca esconde conteúdo salvo.
 */
export function ghlAtivoNoStudio(): boolean {
	return doProcesso() ?? true;
}

/**
 * Mensagem para o editor quando a integração está desligada. Diz **o que
 * acontece** com o lead, para o formulário não parecer quebrado.
 */
export const AVISO_GHL_DESLIGADO =
	"GoHighLevel não configurado neste ambiente: o formulário funciona e o lead é registrado, mas os dados não são enviados ao CRM, e os campos abaixo não têm efeito. Para ligar, preencha GHL_TOKEN e GHL_LOCATION_ID no servidor.";

/** Mesma ideia para o GA4: sem container, nenhum evento do site é medido. */
export const AVISO_GTM_AUSENTE =
	"Google Tag Manager não configurado: o site funciona, mas nenhum evento é medido — nem o clique no WhatsApp, nem o envio de formulário chegam ao GA4. Preencha PUBLIC_GTM_ID e faça um novo build (o ID entra no HTML no build).";
