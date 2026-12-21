import { defineField } from "sanity"

/**
 * Tom e respiro de uma seção. Três escolhas, não um seletor de cor livre: o
 * leque é o do brandbook, e cor solta aqui é o que faz o site deixar de ser do
 * cliente.
 */
export const toqueDaSecao = () =>
  defineField({
    name: "touch",
    title: "Tom",
    description: "O papel já é o padrão. ‘Suave’ e ‘Marca’ separam uma seção da seguinte.",
    type: "string",
    options: {
      layout: "radio",
      direction: "horizontal",
      list: [
        { title: "Papel", value: "default" },
        { title: "Suave", value: "surface" },
        { title: "Marca", value: "primary" },
      ],
    },
    initialValue: "default",
  })

export const espacamentoDaSecao = () =>
  defineField({
    name: "spacing",
    title: "Espaçamento",
    description: "Compacto para blocos de apoio, amplo para abertura de página.",
    type: "string",
    options: {
      layout: "radio",
      direction: "horizontal",
      list: [
        { title: "Compacto", value: "sm" },
        { title: "Padrão", value: "md" },
        { title: "Amplo", value: "lg" },
      ],
    },
    initialValue: "md",
  })

/**
 * Rótulo pequeno em caixa alta acima do título ("Como trabalhamos",
 * "Experiência comprovada"). É o gesto editorial que abre a seção.
 *
 * Curto de propósito: acima de 60 caracteres ele vira uma segunda linha de
 * texto competindo com o título.
 */
export const sobrancelhaDaSecao = () =>
  defineField({
    name: "eyebrow",
    title: "Rótulo",
    description: "Frase curta acima do título, em caixa alta. Ex.: “Como trabalhamos”.",
    type: "string",
    validation: (rule) => rule.max(60),
  })

/**
 * Nome da seção para um botão do tipo “Âncora nesta página” rolar até ela.
 * Opcional: a maioria das seções não precisa.
 */
export const ancoraDaSecao = () =>
  defineField({
    name: "anchorId",
    title: "Âncora da seção",
    description:
      "Só se um botão precisar rolar até esta seção. Escreva o nome sem # (ex.: essencia); no botão, use #essencia.",
    type: "string",
    validation: (rule) =>
      rule.regex(/^[A-Za-z][A-Za-z0-9_-]*$/, {
        name: "id de HTML",
        invert: false,
      }),
  })

/** Todo bloco começa com estes: tom, respiro e (opcional) âncora. Visual vem depois. */
export const camposDaSecao = () => [toqueDaSecao(), espacamentoDaSecao(), ancoraDaSecao()]

/**
 * O trio de abertura de quase toda seção: rótulo, título e texto.
 *
 * Existe para o editor encontrar o mesmo trio no mesmo lugar em todo bloco.
 * Bloco sem título simplesmente não chama.
 */
export const cabecalhoDaSecao = () => [
  sobrancelhaDaSecao(),
  defineField({ name: "heading", title: "Título", type: "string" }),
  defineField({ name: "text", title: "Texto", type: "text", rows: 3 }),
]
