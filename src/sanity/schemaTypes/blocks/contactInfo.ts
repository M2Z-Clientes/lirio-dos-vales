import { PinIcon } from "@sanity/icons/Pin"
import { defineField, defineType } from "sanity"
import { camposDaSecao, cabecalhoDaSecao } from "./sectionFields"

/**
 * Contato com mapa: endereço, telefone, e-mail e redes sociais de um lado, o
 * mapa do outro.
 *
 * **Os dados não são deste bloco.** Vêm de Configurações do site (`address`,
 * `phone`, `email`, `socialLinks`), o mesmo lugar que alimenta o rodapé — assim
 * o telefone muda uma vez só. O bloco decide o título, o texto e se mostra o
 * mapa.
 */
export const contactInfo = defineType({
  name: "contactInfo",
  title: "Contato e mapa",
  type: "object",
  icon: PinIcon,
  fields: [
    ...cabecalhoDaSecao(),
    defineField({
      name: "showMap",
      title: "Mostrar o mapa",
      description: "O mapa usa o endereço de Configurações do site.",
      type: "boolean",
      initialValue: true,
    }),
    defineField({
      name: "mapLabel",
      title: "Texto do link do mapa",
      type: "string",
      initialValue: "Abrir no Google Maps",
    }),
    ...camposDaSecao(),
  ],
  preview: {
    select: { title: "heading" },
    prepare: ({ title }) => ({
      title: title || "Contato e mapa",
      subtitle: "Dados de Configurações do site",
    }),
  },
})
