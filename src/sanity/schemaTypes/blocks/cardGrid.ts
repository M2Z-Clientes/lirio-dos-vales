import { ThLargeIcon } from "@sanity/icons/ThLarge"
import { defineArrayMember, defineField, defineType } from "sanity"
import { imageField } from "../fields"
import { camposDaSecao, cabecalhoDaSecao } from "./sectionFields"

/**
 * Grade de cartões com foto, título e texto: "Nossos serviços" e "Espaços
 * exclusivos". Três por linha no desktop, dois no tablet, um no celular.
 */
export const cardGrid = defineType({
  name: "cardGrid",
  title: "Grade de cartões",
  type: "object",
  icon: ThLargeIcon,
  fields: [
    ...cabecalhoDaSecao(),
    defineField({
      name: "items",
      title: "Cartões",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "card",
          fields: [
            imageField({ name: "image", title: "Foto" }),
            defineField({
              name: "title",
              title: "Título",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            defineField({ name: "text", title: "Texto", type: "text", rows: 4 }),
          ],
          preview: {
            select: { title: "title", subtitle: "text", media: "image" },
          },
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", items: "items" },
    prepare: ({ title, items }) => ({
      title: title || "Grade de cartões",
      subtitle: `${(items ?? []).length} cartão(ões)`,
    }),
  },
})
