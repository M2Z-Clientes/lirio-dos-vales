import { defineField, defineType } from "sanity"
import { HomeIcon } from "@sanity/icons/Home"

export const home = defineType({
  name: "home",
  title: "Home",
  type: "document",
  icon: HomeIcon,
  fields: [
    defineField({
      name: "title",
      title: "Título",
      description: "Nome interno e título padrão da aba do navegador.",
      type: "string",
      initialValue: "Home",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "sections", title: "Seções", type: "pageBuilder" }),
    defineField({ name: "seo", type: "seo" }),
  ],
  preview: { prepare: () => ({ title: "Home" }) },
})
