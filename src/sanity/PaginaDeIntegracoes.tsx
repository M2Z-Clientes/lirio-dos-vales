import { useEffect, useState } from "react";
import {
	buscarEstadoDasIntegracoes,
	type EstadoIntegracoes,
	ROTA_ESTADO,
} from "./estado-ghl";

/**
 * Conteúdo do aviso de integrações desligadas.
 *
 * Vive no **menu lateral** do Studio (ver `structure.ts`), e não na barra: um
 * item fixo, sem flutuar sobre nada e sem depender de `z-index`, `overflow` ou
 * `<dialog>`. Nas tentativas anteriores (faixa acima do Studio, badges sobre os
 * botões da barra, ícone sem fundo) o aviso sumia ou cobria algo.
 *
 * Puro: sem estado, sem portal. A página é renderizada no pane do Studio.
 */

type Problema = {
	id: string;
	/** O que está desligado. */
	titulo: string;
	/** O que o editor precisa saber sobre o efeito. */
	consequencia: string;
	/** Como resolver, com a variável a preencher. */
	acao: string;
};

const PROBLEMAS: Array<{
	chave: keyof EstadoIntegracoes;
	problema: Problema;
}> = [
	{
		chave: "gtm",
		problema: {
			id: "gtm",
			titulo: "Google Tag Manager não configurado",
			consequencia:
				"O site funciona normalmente, mas nada é medido: nem o envio do formulário, nem os cliques no WhatsApp aparecem no GA4 ou no Google Ads.",
			acao: "Preencha PUBLIC_GTM_ID (o container GTM-XXXXXXX) e gere um build novo — o ID entra no HTML no build, então reiniciar o servidor não basta.",
		},
	},
	{
		chave: "ghl",
		problema: {
			id: "ghl",
			titulo: "GoHighLevel não configurado",
			consequencia:
				"O formulário funciona e o visitante vê a confirmação, mas o lead não chega ao CRM: ele fica registrado apenas no log do servidor.",
			acao: "Preencha GHL_TOKEN e GHL_LOCATION_ID no ambiente do servidor e reinicie o container. Os dois são necessários — com um só, a integração continua desligada.",
		},
	},
];

/** Problemas que devem ser mostrados para um estado. Testável sem React. */
export function problemasDeIntegracao(estado: EstadoIntegracoes): Problema[] {
	return PROBLEMAS.filter(({ chave }) => !estado[chave]).map(
		({ problema }) => problema,
	);
}

/** Nome de variável no meio do texto. */
function Variavel({ nome }: { nome: string }) {
	return (
		<code
			style={{
				background: "var(--card-code-bg-color, rgba(0,0,0,.06))",
				borderRadius: 3,
				fontFamily:
					"ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
				fontSize: "0.92em",
				padding: "1px 4px",
			}}
		>
			{nome}
		</code>
	);
}

/** Trecho da ação, destacando as variáveis de ambiente citadas. */
function Acao({ texto }: { texto: string }) {
	return (
		<>
			{texto.split(/(\b[A-Z][A-Z0-9_]{3,}\b)/g).map((parte) =>
				/^[A-Z][A-Z0-9_]{3,}$/.test(parte) ? (
					<Variavel key={parte} nome={parte} />
				) : (
					parte
				),
			)}
		</>
	);
}

/** Quantas integrações faltam, a partir de um estado. */
export function estadosDesligados(estado: EstadoIntegracoes | undefined): number {
	return estado ? problemasDeIntegracao(estado).length : 0;
}

/**
 * Página do item **Integrações** no menu lateral.
 *
 * Mostra o que está desligado, o que isso causa e como resolver. Busca o estado
 * em `/api/integracoes` ao montar: o bundle do Studio não vê segredo nem o
 * `PUBLIC_GTM_ID` do build. Enquanto não chega, não afirma nada — dizer "tudo
 * configurado" antes de saber era exatamente o bug anterior.
 */
export function PaginaDeIntegracoes() {
	const [estado, setEstado] = useState<EstadoIntegracoes | undefined>();
	const [carregando, setCarregando] = useState(true);

	useEffect(() => {
		let vivo = true;
		buscarEstadoDasIntegracoes()
			.then((e) => {
				if (vivo) setEstado(e);
			})
			.finally(() => {
				if (vivo) setCarregando(false);
			});
		return () => {
			vivo = false;
		};
	}, []);

	const problemas = estado ? problemasDeIntegracao(estado) : [];

	const cor = {
		borda: "var(--card-border-color, rgba(0,0,0,.14))",
		fundo: "var(--card-bg-color, #fff)",
		texto: "var(--card-fg-color, #1a1a1a)",
		apagado: "var(--card-muted-fg-color, rgba(0,0,0,.55))",
	};

	return (
		<div
			style={{
				color: cor.texto,
				display: "grid",
				font: "inherit",
				fontSize: 14,
				gap: 16,
				lineHeight: 1.5,
				margin: "0 auto",
				maxWidth: 620,
				padding: "32px 24px",
			}}
		>
			<header style={{ display: "grid", gap: 4 }}>
				<h1 style={{ fontSize: 20, margin: 0 }}>Integrações</h1>
				<p style={{ color: cor.apagado, margin: 0 }}>
					GoHighLevel (lead no CRM) e Google Tag Manager (medição). O site
					funciona sem qualquer uma das duas — o que muda está abaixo.
				</p>
			</header>

			{carregando ? (
				<section
					style={{
						background: cor.fundo,
						border: `1px solid ${cor.borda}`,
						borderRadius: 6,
						padding: 16,
					}}
				>
					<p style={{ color: cor.apagado, margin: 0 }}>
						Consultando o servidor…
					</p>
				</section>
			) : estado === undefined ? (
				<section
					style={{
						background: cor.fundo,
						border: `1px solid ${cor.borda}`,
						borderLeft: "4px solid #b42318",
						borderRadius: 6,
						padding: 16,
					}}
				>
					<strong>Não foi possível consultar o estado.</strong>
					<p style={{ color: cor.apagado, margin: "6px 0 0" }}>
						O endpoint <code>/{ROTA_ESTADO}</code> não respondeu. Se o Studio
						foi aberto fora do site (por exemplo <code>sanity dev</code>), isso
						é esperado — não há como saber o estado por aqui.
					</p>
				</section>
			) : problemas.length === 0 ? (
				<section
					style={{
						background: cor.fundo,
						border: `1px solid ${cor.borda}`,
						borderRadius: 6,
						padding: 16,
					}}
				>
					<strong>Tudo configurado.</strong> Os leads são enviados ao CRM e os
					eventos chegam ao GA4.
				</section>
			) : (
				problemas.map((problema) => (
					<section
						key={problema.id}
						style={{
							background: cor.fundo,
							border: `1px solid ${cor.borda}`,
							borderLeft: "4px solid #d9a400",
							borderRadius: 6,
							display: "grid",
							gap: 8,
							padding: 16,
						}}
					>
						<strong style={{ fontSize: 15 }}>{problema.titulo}</strong>
						<p style={{ color: cor.apagado, margin: 0 }}>
							{problema.consequencia}
						</p>
						<p style={{ margin: 0 }}>
							<strong>Como resolver:</strong>{" "}
							<Acao texto={problema.acao} />
						</p>
					</section>
				))
			)}

			<p style={{ color: cor.apagado, margin: 0, fontSize: 13 }}>
				Detalhes de configuração ficam em{" "}
				<code>docs/gohighlevel.md</code> no repositório.
			</p>
		</div>
	);
}
