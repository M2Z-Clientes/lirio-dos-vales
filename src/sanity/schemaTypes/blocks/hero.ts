import { BlockContentIcon } from "@sanity/icons/BlockContent"
import { defineField, defineType } from "sanity"
import { imageField } from "../fields"
import { camposDaSecao, sobrancelhaDaSecao } from "./sectionFields"

/**
 * Abertura de página: a tela inteira, texto centralizado sobre a foto.
 *
 * A primeira seção **com título** da página vira o `<h1>` — ver
 * `components/tituloPrincipal.ts`. No meio da página o mesmo bloco é `<h2>`.
 *
 * A foto é o fundo; sem foto, a abertura fica no fundo escuro da marca. O
 * escurecimento por cima é do componente, para o texto ler em qualquer foto.
 */
export const hero = defineType({
  name: "hero",
  title: "Destaque",
  type: "object",
  icon: BlockContentIcon,
  fields: [
    sobrancelhaDaSecao(),
    defineField({
      name: "heading",
      title: "Título",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "text", title: "Texto", type: "text", rows: 4 }),
    imageField({
      name: "image",
      title: "Foto de fundo",
      description: "Ocupa a tela inteira. Prefira uma foto horizontal, de pelo menos 1920 px.",
    }),
    defineField({ name: "cta", title: "Botão", type: "link" }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", media: "image" },
    prepare: ({ title, media }) => ({
      title: title || "Sem título",
      subtitle: "Destaque",
      media: media ?? BlockContentIcon,
    }),
  },
})
