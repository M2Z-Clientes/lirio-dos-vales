import { CommentIcon } from "@sanity/icons/Comment"
import { defineArrayMember, defineField, defineType } from "sanity"
import { imageField } from "../fields"
import { camposDaSecao, sobrancelhaDaSecao } from "./sectionFields"

/**
 * Depoimentos em carrossel: foto redonda, citação em itálico e o nome de quem
 * assinou. É a única seção com estado (setas, pontos): por isso é ilha.
 */
export const testimonials = defineType({
  name: "testimonials",
  title: "Depoimentos",
  type: "object",
  icon: CommentIcon,
  fields: [
    sobrancelhaDaSecao(),
    defineField({ name: "heading", title: "Título", type: "string" }),
    defineField({
      name: "items",
      title: "Depoimentos",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "testimonial",
          fields: [
            defineField({
              name: "quote",
              title: "Depoimento",
              type: "text",
              rows: 5,
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "author",
              title: "Quem assina",
              description: "Ex.: Gleici e Wadeson",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            imageField({ name: "image", title: "Foto" }),
          ],
          preview: { select: { title: "author", subtitle: "quote", media: "image" } },
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", items: "items" },
    prepare: ({ title, items }) => ({
      title: title || "Depoimentos",
      subtitle: `${(items ?? []).length} depoimento(s)`,
    }),
  },
})
