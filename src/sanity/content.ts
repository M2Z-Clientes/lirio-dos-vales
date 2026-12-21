import type { StegaBranded } from "@sanity/client/stega"

/**
 * Resultado de query como chega num componente: limpo ou com a marcação
 * invisível da pré-visualização. Props de componente usam isto; para comparar
 * um valor com texto fixo, passar por `stegaClean` antes.
 */
export type Content<T> = T | StegaBranded<T>
