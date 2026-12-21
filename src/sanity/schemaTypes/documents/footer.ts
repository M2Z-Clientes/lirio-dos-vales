import { defineArrayMember, defineField, defineType } from "sanity"
import { ThListIcon } from "@sanity/icons/ThList"

export const footer = defineType({
  name: "footer",
  title: "Rodapé",
  type: "document",
  icon: ThListIcon,
  fields: [
    defineField({ name: "text", title: "Texto", type: "text", rows: 3 }),
    defineField({
      name: "navigation",
      title: "Links",
      type: "array",
      of: [defineArrayMember({ type: "link" })],
    }),
    defineField({ name: "copyright", title: "Direitos autorais", type: "string" }),
    defineField({
      name: "credit",
      title: "Crédito",
      description: "Linha final do rodapé, ex.: “by M2Z Creative Tech”. Opcional.",
      type: "string",
    }),
  ],
  preview: { prepare: () => ({ title: "Rodapé" }) },
})
