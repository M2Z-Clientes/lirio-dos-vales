import { defineArrayMember, defineType } from "sanity";

/**
 * As seções que o editor adiciona, remove e reordena numa página — Home,
 * Página e Landing page usam a mesma lista.
 *
 * Bloco novo: schema em `blocks/`, membro aqui, projeção em `queries.ts`,
 * componente em `components/blocks/` e ramo em `components/PageBuilder.astro`.
 */
export const pageBuilder = defineType({
	name: "pageBuilder",
	title: "Seções",
	type: "array",
	of: [
		defineArrayMember({ type: "hero" }),
		defineArrayMember({ type: "textImage" }),
		defineArrayMember({ type: "cardGrid" }),
		defineArrayMember({ type: "featureGrid" }),
		defineArrayMember({ type: "cta" }),
		defineArrayMember({ type: "gallery" }),
		defineArrayMember({ type: "logoCloud" }),
		defineArrayMember({ type: "testimonials" }),
		defineArrayMember({ type: "formSection" }),
		defineArrayMember({ type: "contactInfo" }),
	],
});
