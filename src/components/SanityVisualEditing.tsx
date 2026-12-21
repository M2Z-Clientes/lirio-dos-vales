import { useCallback } from "react";
import type { ClientPerspective } from "@sanity/client";
import { VisualEditingComponent } from "@sanity/astro/visual-editing/component";
import { perspectiveCookieName } from "@sanity/preview-url-secret/constants";

function serializePerspective(perspective: ClientPerspective): string {
	return typeof perspective === "string"
		? perspective
		: JSON.stringify(perspective);
}

function getCookie(name: string): string | undefined {
	const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
	return match ? decodeURIComponent(match[1]) : undefined;
}

/** O Presentation troca a perspectiva (rascunho, content release) por este cookie. */
function setPerspectiveCookie(perspective: ClientPerspective): boolean {
	const next = serializePerspective(perspective);
	if (getCookie(perspectiveCookieName) === next) return false;
	const partitioned = window.self !== window.top ? "; Partitioned" : "";
	// biome-ignore lint/suspicious/noDocumentCookie: é o cookie do Presentation do Sanity; a API do SDK entrega a perspectiva deste jeito, e esta linha roda só no browser da pré-visualização.
	document.cookie = `${perspectiveCookieName}=${encodeURIComponent(next)}; Path=/; SameSite=None; Secure${partitioned}`;
	return true;
}

export function SanityVisualEditing() {
	const onPerspectiveChange = useCallback((perspective: ClientPerspective) => {
		if (setPerspectiveCookie(perspective)) window.location.reload();
	}, []);

	// `portal` nao vai aqui: o VisualEditingComponent ja monta a overlay num
	// portal (ele mesmo passa a prop pro VisualEditing interno).
	return <VisualEditingComponent onPerspectiveChange={onPerspectiveChange} />;
}
