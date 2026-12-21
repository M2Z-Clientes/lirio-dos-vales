import { ThumbsUpIcon } from "@sanity/icons/ThumbsUp"
import { defineArrayMember, defineField, defineType } from "sanity"
import { imageField } from "../fields"
import { camposDaSecao, sobrancelhaDaSecao } from "./sectionFields"

/**
 * Chamada para ação: título grande no centro, uma frase de apoio, a foto em
 * arco e o botão. Serve ao "Diga sim para o seu sonho" da Home e ao convite de
 * visita de Quem somos; o nome do evento do botão vem do campo do link.
 */
export const cta = defineType({
  name: "cta",
  title: "Chamada para ação",
  type: "object",
  icon: ThumbsUpIcon,
  fields: [
    sobrancelhaDaSecao(),
    defineField({
      name: "heading",
      title: "Título",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "text", title: "Texto", type: "text", rows: 3 }),
    imageField({
      name: "image",
      title: "Foto em arco",
      description: "Aparece abaixo do texto, com o topo redondo. Opcional.",
    }),
    defineField({
      name: "buttons",
      title: "Botões",
      type: "array",
      of: [defineArrayMember({ type: "link" })],
      validation: (rule) => rule.max(2),
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", media: "image" },
    prepare: ({ title, media }) => ({
      title: title || "Chamada para ação",
      subtitle: "CTA",
      media: media ?? ThumbsUpIcon,
    }),
  },
})
