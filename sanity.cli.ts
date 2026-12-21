/**
 * Config da CLI do Sanity (`bunx sanity ...`: cors, tokens, schema extract).
 * O Bun carrega o `.env` sozinho, então a CLI lê os mesmos IDs do site.
 */
import { defineCliConfig } from "sanity/cli"

// O `schema extract` sobe este arquivo com o binário do Node, onde `Bun` não existe.
const ambiente = typeof Bun === "undefined" ? process.env : Bun.env

export default defineCliConfig({
  api: {
    projectId: ambiente.PUBLIC_SANITY_PROJECT_ID,
    dataset: ambiente.PUBLIC_SANITY_DATASET,
  },
})
