import type { APIRoute } from "astro"

/** Healthcheck do container. Não toca em integração externa. */
export const GET: APIRoute = () => Response.json({ ok: true })
