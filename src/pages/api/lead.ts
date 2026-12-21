import type { APIRoute } from "astro";
import { leadSchema } from "@/lib/schema";
import { ATTR_COOKIE, ATTR_LAST_COOKIE } from "@/lib/tracking/attribution";
import { acceptLead } from "@/lib/tracking/handle-lead";
import { buscarFormulario, buscarWhatsapp } from "@/sanity/formularios";

/**
 * Único endpoint do projeto.
 *
 * O formulário vem do Sanity, então quem valida os campos é o servidor, contra
 * a definição que o editor salvou — não existe lista de campos em código para
 * divergir do Studio. O `form` do corpo é o `_id` do documento.
 */
export const POST: APIRoute = async ({ request, cookies }) => {
	const body = await request.json().catch(() => null);
	const parsed = leadSchema.safeParse(body);
	if (!parsed.success) {
		return Response.json({ error: "dados invalidos" }, { status: 400 });
	}

	return acceptLead({
		schema: leadSchema,
		body: parsed.data,
		firstRaw: cookies.get(ATTR_COOKIE)?.value,
		lastRaw: cookies.get(ATTR_LAST_COOKIE)?.value,
		form: await buscarFormulario(parsed.data.form),
		whatsapp: await buscarWhatsapp().catch(() => null),
		pagina: request.headers.get("referer") ?? undefined,
	});
};
