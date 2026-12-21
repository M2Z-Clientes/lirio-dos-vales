/**
 * Grava o container de importação.
 *
 * Sem argumentos, reescreve o modelo do repositório (`gtm-container-base.json`),
 * com os IDs em PREENCHER. Com argumentos, grava `gtm-container-cliente.json`
 * para importar na conta deste cliente — esse arquivo não entra no Git.
 *
 *   bun run gtm
 *   bun run gtm -- --ga4 G-XXXX --ads-id 123 --ads-label AbCd --pixel 123456789012345
 */
import { montarContainer, serializarContainer, type IdsCliente } from "./gtm-container"

function lerArgs(argv: string[]): IdsCliente {
  const ids: IdsCliente = {}
  for (let i = 0; i < argv.length; i++) {
    const valor = argv[i + 1]
    if (!valor || valor.startsWith("--")) continue
    if (argv[i] === "--ga4") ids.ga4 = valor
    if (argv[i] === "--ads-id") ids.adsId = valor
    if (argv[i] === "--ads-label") ids.adsLabel = valor
    if (argv[i] === "--pixel") ids.pixel = valor
  }
  return ids
}

const entrada = lerArgs(process.argv.slice(2))
const preenchido = Boolean(entrada.ga4 || entrada.adsId || entrada.adsLabel || entrada.pixel)
const destino = new URL(preenchido ? "../../../gtm-container-cliente.json" : "../../../gtm-container-base.json", import.meta.url)

try {
  await Bun.write(destino, serializarContainer(montarContainer(entrada)))
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : erro)
  process.exit(1)
}

console.log(destino.pathname)
