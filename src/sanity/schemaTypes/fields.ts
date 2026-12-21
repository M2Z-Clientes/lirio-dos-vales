import { defineField } from "sanity"

/**
 * Texto alternativo de imagem. Sem ele o leitor de tela não descreve a imagem
 * e o Google não a indexa — por isso toda imagem de conteúdo leva este campo.
 */
export const altField = defineField({
  name: "alt",
  title: "Texto alternativo",
  description: "Descreva a imagem para quem não pode vê-la.",
  type: "string",
  validation: (rule) =>
    rule.custom((alt, { parent }) => ((parent as { asset?: unknown })?.asset && !alt ? "Descreva a imagem" : true)),
})

type ImageFieldOptions = {
  name: string
  title?: string
  description?: string
  required?: boolean
}

export function imageField({ name, title, description, required = false }: ImageFieldOptions) {
  return defineField({
    name,
    title,
    description,
    type: "image",
    options: { hotspot: true },
    fields: [altField],
    validation: required ? (rule) => rule.required() : undefined,
  })
}
