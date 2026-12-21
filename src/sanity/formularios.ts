import { defineQuery } from "groq";
import type { FormularioDoSanity } from "@/lib/formulario";
import { loadQuery } from "./load";

/**
 * Um formulário pelo `_id`, como o `/api/lead` precisa dele.
 *
 * Lê **publicado**, sem stega e sem CDN: é o servidor validando um envio, não
 * pré-visualização. Rascunho aqui faria o formulário mudar de contrato no meio
 * de um teste do editor.
 */
const FORMULARIO_QUERY = defineQuery(`*[_type == "form" && _id == $id][0]{
  _id,
  title,
  description,
  successMessage,
  submitLabel,
  pipelineId,
  fields[]{ _key, label, tipo, ghlFieldKey, type, required, options, isBusinessName, halfWidth, tags }
}`);

export async function buscarFormulario(
	id: string,
): Promise<FormularioDoSanity | null> {
	// `draft.` nunca vale na API: o visitante envia o formulário publicado.
	const publicado = id.replace(/^drafts\./, "");
	const { data } = await loadQuery<FormularioDoSanity | null>({
		query: FORMULARIO_QUERY,
		params: { id: publicado },
		stega: false,
	});
	return data;
}

/** Número de WhatsApp de Configurações do site, para o link que o formulário abre. */
export async function buscarWhatsapp(): Promise<string | null> {
	const { data } = await loadQuery<string | null>({
		query: `*[_type == "settings" && _id == "settings"][0].whatsapp`,
		stega: false,
	});
	return data ?? null;
}
