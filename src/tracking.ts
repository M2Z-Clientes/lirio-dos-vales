/**
 * O listener de clique do site inteiro, sem React.
 *
 * O menu, o rodapé e os links já saem prontos no HTML; o que precisa de
 * JavaScript é **saber quando alguém clicou** num link de WhatsApp ou num botão
 * com nome de evento gravado no Sanity. Isso é um `addEventListener` no
 * documento — não precisa de componente, de estado nem do runtime React.
 *
 * Antes isto era uma ilha (`TrackClicks`) dentro do `Layout`: todo visitante
 * baixava e executava o runtime para registrar um listener.
 *
 * Carregado com `defer` por `DeferredScript.astro`, a partir de
 * `public/tracking.js` — a cópia é gerada por `astro.config.mjs` (aqui e lá
 * não podem divergir).
 */
import { trackClick, trackWhatsAppDirect } from "@/lib/tracking/datalayer";

function aoClicar(event: MouseEvent) {
	const alvo = event.target;
	if (!(alvo instanceof Element)) return;
	const link = alvo.closest("[data-whatsapp], [data-track-event]");
	if (!(link instanceof HTMLElement)) return;
	if (link.dataset.whatsapp) {
		trackWhatsAppDirect(link.dataset.whatsapp || "whatsapp_link");
		return;
	}
	const eventName = link.dataset.trackEvent;
	const elementType = link.dataset.trackType;
	if (eventName && elementType) trackClick(eventName, elementType);
}

document.addEventListener("click", aoClicar);
