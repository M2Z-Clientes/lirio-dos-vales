/**
 * Gera `src/sanity/types.ts` a partir de `src/sanity/schema.json` e das queries.
 * Roda via `bun run typegen`, depois do `sanity schema extract`.
 *
 * O `schema extract` roda pelo binário do Node: no runtime do Bun a CLI
 * trava (Sanity 6.23). A geração dos tipos chama a biblioteca em vez de
 * `sanity typegen generate`, pelo mesmo motivo. Voltar para a CLI quando
 * isso for corrigido.
 */
import { runTypegenGenerate } from "@sanity/codegen"

const raiz = Bun.fileURLToPath(new URL("../..", new URL(".", import.meta.url))).replace(/[\\/]$/, "")

const resultado = await runTypegenGenerate({
  workDir: raiz,
  config: {
    path: ["./src/**/*.{ts,tsx}"],
    schema: "./src/sanity/schema.json",
    generates: "./src/sanity/types.ts",
    overloadClientMethods: true,
  },
})

console.log(`Tipos gerados em src/sanity/types.ts (${resultado.queriesCount} queries).`)
