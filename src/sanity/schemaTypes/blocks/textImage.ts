import { ImageIcon } from "@sanity/icons/Image"
import { defineField, defineType } from "sanity"
import { imageField } from "../fields"
import { camposDaSecao, sobrancelhaDaSecao } from "./sectionFields"

/**
 * Texto de um lado, imagem do outro. Serve à "Nossa essência" da Home e de
 * Quem somos e a cada serviço detalhado de Serviços.
 *
 * Dois formatos, uma escolha só: **Arco** (a imagem com o topo redondo, para a
 * essência da marca) e **Cartão** (a imagem em um cartão com cantos suaves, para
 * o serviço). O lado da imagem é do editor — empilhar blocos alternando o lado
 * dá o ritmo de página.
 */
export const textImage = defineType({
  name: "textImage",
  title: "Texto com imagem",
  type: "object",
  icon: ImageIcon,
  fields: [
    sobrancelhaDaSecao(),
    defineField({ name: "heading", title: "Título", type: "string" }),
    defineField({
      name: "body",
      title: "Texto",
      description: "Negrito serve para abrir um parágrafo (ex.: “Cerimônia:”).",
      type: "richText",
    }),
    defineField({ name: "cta", title: "Botão", type: "link" }),
    imageField({ name: "image", title: "Imagem" }),
    defineField({
      name: "variant",
      title: "Formato da imagem",
      type: "string",
      options: {
        layout: "radio",
        direction: "horizontal",
        list: [
          { title: "Arco", value: "arco" },
          { title: "Cartão", value: "cartao" },
        ],
      },
      initialValue: "arco",
    }),
    defineField({
      name: "imagePosition",
      title: "Lado da imagem",
      type: "string",
      options: {
        layout: "radio",
        direction: "horizontal",
        list: [
          { title: "Esquerda", value: "left" },
          { title: "Direita", value: "right" },
        ],
      },
      initialValue: "left",
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading", media: "image" },
    prepare: ({ title, media }) => ({
      title: title || "Sem título",
      subtitle: "Texto com imagem",
      media: media ?? ImageIcon,
    }),
  },
})
