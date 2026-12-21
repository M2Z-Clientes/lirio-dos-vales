import { EnvelopeIcon } from "@sanity/icons/Envelope";
import { WarningOutlineIcon } from "@sanity/icons/WarningOutline";
import { useEffect, useState } from "react";
import { buscarEstadoDasIntegracoes } from "./estado-ghl";

/**
 * Ícone do item **Integrações** no menu lateral, e o fundo do aviso.
 *
 * O aviso precisa aparecer **no menu**, sem que o editor abra a página — mas o
 * `structure.ts` roda no **build** e não tem acesso a segredo nem ao
 * `PUBLIC_GTM_ID`. Daí um componente como ícone do item: o Sanity repassa o
 * ícone direto ao `PaneItem`, sem clonar, então ele monta no navegador e pode
 * consultar `/api/integracoes`.
 *
 * Escolha deliberada: **só o ícone e o fundo do item mudam.** Título, subtítulo
 * e a página de integrações não são tocados. A tentativa anterior de trocar o
 * item inteiro por um componente substituiu a página pelo item — não repetir.
 *
 * O fundo é aplicado por CSS, não por props: o Sanity desenha o item e não
 * expõe cor de fundo. O seletor usa `data-testid="pane-item-<título>"`, que o
 * próprio `PaneItem` gera (`pane-item-${title}`) — é o gancho estável que
 * existe no DOM. O estilo só vale enquanto este componente estiver montado, e
 * ele mesmo remove a classe ao desmontar.
 *
 * Sem resposta do endpoint (Studio aberto fora do site), mantém o ícone normal e
 * não pinta nada: não se acusa problema que não se sabe existir.
 */

const CLASSE = "item-integracoes-com-aviso";
const SELETOR = `[data-testid="pane-item-Integrações"]`;

/**
 * Fundo **sutil** de aviso, derivado das cores do próprio tema.
 *
 * A primeira versão usava um amarelo fixo (`rgba(245,197,24,.12)`, com o texto
 * do Sanity por cima). O resultado era ilegível: o Sanity troca a cor do texto
 * entre selecionado e não selecionado (e entre claro e escuro), e um fundo de
 * cor fixa não acompanha.
 *
 * Agora o fundo **substitui** o do Sanity e a cor do texto vai junto: um par
 * fixo (fundo âmbar claro + texto âmbar escuro), com contraste medido em ~7:1.
 * Se só o fundo fosse trocado, o texto herdado do Sanity ficaria ilegível no
 * estado selecionado.
 *
 * Vale nos dois estados de propósito: o par é o mesmo selecionado ou não, então
 * não há combinação em que o contraste se perca. O hover escurece de leve.
 *
 * `!important` é necessário: o Sanity escreve fundo e texto em classes geradas
 * (styled-components), que ganham em especificidade de uma classe só.
 *
 * A cor do **ícone** não está aqui: ela vai inline no componente (`COR_ICONE`),
 * porque as classes do Sanity no `<svg>` venceram duas tentativas por
 * especificidade.
 */
const CSS = `
.${CLASSE},
.${CLASSE}:hover,
.${CLASSE}[data-selected="true"],
.${CLASSE} [class*="Text"],
.${CLASSE} span {
	color: #4a3900 !important;
}
.${CLASSE} {
	background-color: #fdf6dc !important;
}
.${CLASSE}:hover {
	background-color: #fbf0c4 !important;
}
/* Tema escuro do Sanity: ele marca data-scheme no elemento raiz, e é isso que
   vale — prefers-color-scheme não reflete a escolha manual do usuário. */
[data-scheme="dark"] .${CLASSE},
[data-scheme="dark"] .${CLASSE}:hover,
[data-scheme="dark"] .${CLASSE} [class*="Text"],
[data-scheme="dark"] .${CLASSE} span {
	color: #ffe9a8 !important;
}
[data-scheme="dark"] .${CLASSE} {
	background-color: rgba(217, 164, 0, 0.18) !important;
}
[data-scheme="dark"] .${CLASSE}:hover {
	background-color: rgba(217, 164, 0, 0.26) !important;
}
`;

export function IconeDeIntegracoes() {
	const [desligadas, setDesligadas] = useState(false);

	useEffect(() => {
		let vivo = true;
		buscarEstadoDaIntegracoesComSeguranca().then((temProblema) => {
			if (vivo) setDesligadas(temProblema);
		});
		return () => {
			vivo = false;
		};
	}, []);

	// Pinta o item enquanto houver problema. O Sanity pode redesenhar a lista
	// (filtro, troca de aba), então a classe é reaplicada por observer.
	useEffect(() => {
		if (!desligadas) return;

		const estilo = document.createElement("style");
		estilo.textContent = CSS;
		document.head.append(estilo);

		const pintar = () => {
			for (const item of document.querySelectorAll(SELETOR)) {
				item.classList.add(CLASSE);
			}
		};
		pintar();
		const observador = new MutationObserver(pintar);
		observador.observe(document.body, { childList: true, subtree: true });

		return () => {
			observador.disconnect();
			estilo.remove();
			for (const item of document.querySelectorAll(`.${CLASSE}`)) {
				item.classList.remove(CLASSE);
			}
		};
	}, [desligadas]);

	if (!desligadas) return <EnvelopeIcon />;

	return (
		<span
			title="Há integração desligada (GoHighLevel ou Google Tag Manager). Abra para ver o que fazer."
			data-icone-aviso=""
			style={{ display: "inline-flex", lineHeight: 0 }}
		>
			{/*
				A cor vai no próprio SVG, não no span que o envolve.
				WarningOutlineIcon espalha as props no SVG, então isto é style inline
				no elemento que o Sanity pinta em cinza — o contêiner dele aplica
				color no SVG, e herança do span perde.
			*/}
			<WarningOutlineIcon style={{ color: COR_ICONE }} />
		</span>
	);
}

/**
 * Cor do ícone de aviso.
 *
 * Vai **inline no `<svg>`** (`<WarningOutlineIcon style={{ color }} />`).
 *
 * As tentativas anteriores pintavam o `<span>` que envolve o ícone e contavam
 * com a herança (`currentColor`). Não funcionou: o Sanity aplica `color` no
 * próprio `<svg>` a partir do contêiner do preview, e isso vence a herança do
 * span. Inline no `<svg>` é o único ponto sem disputa.
 *
 * Âmbar escuro fixo, o mesmo tom do texto do aviso sobre o fundo claro.
 */
const COR_ICONE = "#a36d00";

async function buscarEstadoDaIntegracoesComSeguranca(): Promise<boolean> {
	const estado = await buscarEstadoDasIntegracoes();
	return !!estado && (!estado.ghl || !estado.gtm);
}
