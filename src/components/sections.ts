import type { Content } from "@/sanity/content";
import type { LP_QUERY_RESULT } from "@/sanity/types";

/**
 * Tipo de cada bloco do page builder, derivado da query — não escrito à mão.
 *
 * `SectionOf<"hero">` é o bloco como o Sanity devolve; cada componente de
 * bloco tipa as props como `Content<SectionOf<"...">>` para aceitar também os
 * valores da pré-visualização (que chegam com marcação invisível).
 */
export type Section = Extract<
	NonNullable<NonNullable<LP_QUERY_RESULT>["sections"]>[number],
	{ _key: string }
>;

export type SectionOf<T extends Section["_type"]> = Extract<
	Section,
	{ _type: T }
>;

/** Lista de blocos como chega num componente: limpa ou com stega. */
export type Sections = Content<Section>[];
