# syntax=docker/dockerfile:1

# Mesma versão do `packageManager` no package.json.
ARG BUN_VERSION=1.4.4

# --- dependências ------------------------------------------------------------
FROM oven/bun:${BUN_VERSION}-slim AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

# --- build -------------------------------------------------------------------
FROM oven/bun:${BUN_VERSION}-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Gravadas no JavaScript durante o build: uma imagem por cliente.
#
# Segredos (GHL_TOKEN, SANITY_API_READ_TOKEN) e os ids que mudam por cliente
# (GHL_LOCATION_ID, GHL_PIPELINE_ID) NÃO entram aqui — ficariam nas camadas da
# imagem. Esses quatro são lidos em runtime por `src/lib/segredos.ts`; o PIT do
# GHL e o id da location são OPCIONAIS (sem eles o site sobe e o lead só não vai
# ao CRM). O `boot.ts` encerra o processo só se faltar o token do Sanity.
ARG PUBLIC_SITE_URL=
ARG PUBLIC_GTM_ID=
ARG PUBLIC_SANITY_PROJECT_ID
ARG PUBLIC_SANITY_DATASET=production
# Opcional: só preenche a etapa da oportunidade no GHL. Ausente, o build passa.
ARG GHL_PIPELINE_STAGE_ID=
ENV PUBLIC_SITE_URL=$PUBLIC_SITE_URL \
    PUBLIC_GTM_ID=$PUBLIC_GTM_ID \
    PUBLIC_SANITY_PROJECT_ID=$PUBLIC_SANITY_PROJECT_ID \
    PUBLIC_SANITY_DATASET=$PUBLIC_SANITY_DATASET \
    GHL_PIPELINE_STAGE_ID=$GHL_PIPELINE_STAGE_ID \
    ASTRO_TELEMETRY_DISABLED=1

RUN bun run lint && bun run typecheck && bun test && bun run build

# --- execução ----------------------------------------------------------------
FROM oven/bun:${BUN_VERSION}-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    ASTRO_TELEMETRY_DISABLED=1 \
    HOST=0.0.0.0 \
    PORT=3000

COPY --from=build --chown=bun:bun /app/dist ./dist
COPY --from=build --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/package.json ./package.json
COPY --from=build --chown=bun:bun /app/boot.ts ./boot.ts
COPY --from=build --chown=bun:bun /app/src/lib/segredos.ts ./src/lib/segredos.ts
# `boot.ts` importa a config do GHL para avisar no log quais keys existem. Sem
# este arquivo o container morre no boot com "Cannot find module".
COPY --from=build --chown=bun:bun /app/src/lib/tracking/ghl-config.ts ./src/lib/tracking/ghl-config.ts
# `boot.ts` sobe o servidor por um proxy que acrescenta o `Cache-Control` dos
# estáticos de `public/` (ver `src/lib/estaticos.ts`).
COPY --from=build --chown=bun:bun /app/src/lib/estaticos.ts ./src/lib/estaticos.ts

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
    CMD bun -e "fetch('http://127.0.0.1:' + (Bun.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"

CMD ["bun", "boot.ts"]
