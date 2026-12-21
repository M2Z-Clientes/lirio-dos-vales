import { defineField, defineType } from "sanity"
import { SearchIcon } from "@sanity/icons/Search"

const TITULO_MAX = 60
const DESCRICAO_MAX = 160

/** Campos vazios caem no SEO padrão de Configurações do site. */
export const seo = defineType({
  name: "seo",
  title: "SEO",
  type: "object",
  icon: SearchIcon,
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({
      name: "title",
      title: "Título na busca",
      type: "string",
      validation: (rule) => rule.max(TITULO_MAX).warning(`O Google corta depois de ~${TITULO_MAX} caracteres`),
    }),
    defineField({
      name: "description",
      title: "Descrição na busca",
      type: "text",
      rows: 3,
      validation: (rule) => rule.max(DESCRICAO_MAX).warning(`O Google corta depois de ~${DESCRICAO_MAX} caracteres`),
    }),
    defineField({
      name: "image",
      title: "Imagem de compartilhamento",
      description: "Aparece ao compartilhar o link no WhatsApp e redes sociais. Ideal: 1200×630.",
      type: "image",
    }),
    defineField({
      name: "noIndex",
      title: "Esconder dos buscadores",
      type: "boolean",
      initialValue: false,
    }),
  ],
})
