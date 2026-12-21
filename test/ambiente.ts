/**
 * Pré-carregado pelo `bunfig.toml` em todo `bun test`.
 *
 * O `env.ts` do Sanity exige `PUBLIC_SANITY_*` ao ser importado, e o Bun não lê
 * o `.env.local` no runner de teste. Como há teste que importa a cadeia do
 * componente (que carrega esse módulo), a suíte estourava antes de qualquer
 * verificação.
 *
 * Só preenche se estiver vazio: com `.env.local` carregado (o caso de
 * `bun run dev`), os valores reais continuam valendo. No build da imagem também
 * é o caso: o Dockerfile passa os `PUBLIC_*` como `ARG`, e eles já chegam
 * preenchidos — o `process.env` é a única fonte que existe **tanto na máquina
 * quanto no CI**, já que o `.env.local` não entra no contexto do Docker.
 */
process.env.PUBLIC_SANITY_PROJECT_ID ??= "teste";
process.env.PUBLIC_SANITY_DATASET ??= "teste";
