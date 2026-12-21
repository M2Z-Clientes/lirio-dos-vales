import { StarIcon } from "@sanity/icons/Star"
import { defineArrayMember, defineField, defineType } from "sanity"
import { ICONES_DE_DIFERENCIAL } from "../../../lib/icones"
import { camposDaSecao, cabecalhoDaSecao } from "./sectionFields"

/**
 * Diferenciais: ícone, título e frase curta, em três colunas. O ícone sai de
 * uma lista fechada (`lib/icones.ts`) — é desenho da marca, não upload.
 */
export const featureGrid = defineType({
  name: "featureGrid",
  title: "Diferenciais com ícone",
  type: "object",
  icon: StarIcon,
  fields: [
    ...cabecalhoDaSecao(),
    defineField({
      name: "items",
      title: "Diferenciais",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "feature",
          fields: [
            defineField({
              name: "icon",
              title: "Ícone",
              type: "string",
              options: { list: ICONES_DE_DIFERENCIAL },
              initialValue: "estrelas",
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "title",
              title: "Título",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            defineField({ name: "text", title: "Texto", type: "text", rows: 3 }),
          ],
          preview: { select: { title: "title", subtitle: "text" } },
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", items: "items" },
    prepare: ({ title, items }) => ({
      title: title || "Diferenciais com ícone",
      subtitle: `${(items ?? []).length} diferencial(is)`,
    }),
  },
})
