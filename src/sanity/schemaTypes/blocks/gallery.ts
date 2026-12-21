import { ImagesIcon } from "@sanity/icons/Images"
import { defineArrayMember, defineField, defineType } from "sanity"
import { altField } from "../fields"
import { camposDaSecao, cabecalhoDaSecao } from "./sectionFields"

/**
 * Galeria de fotos em grade. As primeiras aparecem; o botão "Ver mais" mostra
 * as demais. Cada foto leva texto alternativo, como toda imagem do site.
 */
export const gallery = defineType({
  name: "gallery",
  title: "Galeria de fotos",
  type: "object",
  icon: ImagesIcon,
  fields: [
    ...cabecalhoDaSecao(),
    defineField({
      name: "images",
      title: "Fotos",
      type: "array",
      of: [
        defineArrayMember({
          type: "image",
          options: { hotspot: true },
          fields: [altField],
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    defineField({
      name: "initialCount",
      title: "Fotos visíveis antes do “Ver mais”",
      type: "number",
      initialValue: 6,
      validation: (rule) => rule.required().integer().min(1),
    }),
    defineField({
      name: "moreLabel",
      title: "Texto do botão",
      type: "string",
      initialValue: "Ver mais",
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", images: "images", media: "images.0" },
    prepare: ({ title, images, media }) => ({
      title: title || "Galeria de fotos",
      subtitle: `${(images ?? []).length} foto(s)`,
      media: media ?? ImagesIcon,
    }),
  },
})
