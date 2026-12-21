import { defineArrayMember, defineField, defineType } from "sanity"
import { MenuIcon } from "@sanity/icons/Menu"

export const header = defineType({
  name: "header",
  title: "Cabeçalho",
  type: "document",
  icon: MenuIcon,
  fields: [
    defineField({
      name: "navigation",
      title: "Menu",
      type: "array",
      of: [defineArrayMember({ type: "link" })],
    }),
    defineField({ name: "cta", title: "Botão de destaque", type: "link" }),
  ],
  preview: { prepare: () => ({ title: "Cabeçalho" }) },
})
