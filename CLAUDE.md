# CLAUDE.md — Site Institucional

Leia antes de gerar qualquer código neste repo.

Este projeto nasceu de `m2z-template-site-institucional` e passou a rodar
em Astro. O padrão não é sugestão: se o código que você vai escrever não cabe
nas regras abaixo, **pergunte** em vez de inventar uma estrutura nova. Projeto
sem padrão é projeto sem manutenção.

O que este template entrega é um **site institucional montado como lego**: o
editor cria Home, Páginas e Landing pages empilhando blocos no Sanity. A marca
(cores, fontes, forma) é **código**: mora em `src/styles/globals.css` e muda com
deploy. O nosso trabalho é entregar o lego pronto e confiável; a montagem de
conteúdo é do cliente. Formulário de lead, tracking e deploy existem, mas são
infraestrutura, não o centro do produto.

## Stack — fixa

Astro · TypeScript · Tailwind · Zod · Sanity (CMS) · Bun · Supabase (quando houver banco).

Não instalar: outro lib de UI, ORM, state manager, lib de form, lib de data,
axios, lodash. `fetch`, `Intl` e `URLSearchParams` cobrem o que um site
institucional precisa.

## Estrutura — não criar pastas novas

```
src/pages/            rotas: Home, páginas, /lp, blog, sitemap, robots e /api
src/pages/api/        /api/lead, /api/health, /api/draft-mode/
src/components/       componentes do site (Header, Footer, LeadForm, BlogList…)
src/components/blocks/ um componente por bloco do page builder
src/components/ui/    peças visuais sem Sanity (Card, CardGrade, Botao)
src/layouts/          Layout comum, <head>, GTM
src/lib/              schema.ts, env.ts, segredos.ts, secao.ts, pagination.ts
src/lib/tracking/     atribuição, GoHighLevel, dataLayer, container GTM
src/sanity/           client, queries, rotas, metadata, presentation, limpeza do build
src/sanity/schemaTypes/documents/  documents do CMS (home, page, lp, theme, post, …)
src/sanity/schemaTypes/blocks/     seções do page builder
src/sanity/schemaTypes/objects/    seo, link, richText
```

**Proibido criar:** `services/`, `repositories/`, `controllers/`, `dto/`,
`usecases/`, `domain/`, `infra/`, `adapters/`. Não há backend separado — o
`/api/lead` É o backend. "DTO" aqui é um schema Zod em `src/lib/schema.ts`.
`src/sanity/schemaTypes/` não é camada de arquitetura: é o lugar onde o CMS
declara seus tipos.

Um arquivo por responsabilidade. Não criar `index.ts` que só re-exporta.

## Páginas e rotas

| Rota                          | Arquivo                                 | Origem do conteúdo                |
| ----------------------------- | --------------------------------------- | --------------------------------- |
| `/`                           | `src/pages/index.astro`                 | document `home`                   |
| `/<slug>`                     | `src/pages/[slug].astro`                | document `page` de primeiro nível |
| `/<slug>/<subpage>`           | `src/pages/[slug]/[subpage].astro`      | `page` com `parent`               |
| `/lp/<slug>`                  | `src/pages/lp/[lp].astro`               | document `lp`                     |
| `/blog`                       | `src/pages/blog/index.astro`            | document `blog` + `post`          |
| `/blog/<slug>`                | `src/pages/blog/[slug].astro`           | `post`                            |
| `/blog/categoria/<slug>`      | `src/pages/blog/categoria/[slug].astro` | `category`                        |
| `/sitemap.xml`, `/robots.txt` | `src/pages/*.ts`                        | queries                           |

Regras:

- **A URL de um documento mora em `src/sanity/routes.ts`** (`hrefFor`), nunca
  escrita à mão numa página, num link ou no sitemap. Mudar uma rota é mudar
  ali.
- **Subpágina tem um nível só** (`/mae/filha`). O menu, o sitemap e as rotas
  contam com isso; não abrir terceiro nível sem combinar com o time.
- Slug reservado (`blog`, `studio`, `api`, `lp`) não pode ser usado por
  página nem por LP: o schema já bloqueia.
- Toda página usa `<Layout meta={...}>` e `pageMetadata()` — título, canonical,
  OG e `noindex` saem de lá, nunca escritos no `<head>` da página.
- Home, Página e LP passam o conteúdo para o **mesmo `PageBuilder`**.

## Ilhas — o conteúdo é HTML do servidor, a interação é ilha

O site é Astro, não uma SPA. A regra, depois da medição de performance
(PageSpeed), é: **bloco sem estado é `.astro` e sai no HTML; só o que tem estado
vira ilha React**, e com `client:visible`.

Antes, o `PageBuilder` era **uma ilha só** (`client:load`) com a página inteira. O visitante
baixava e executava React para desenhar título, texto e imagem — o relatório
acusava 356 KiB de JS e 2,7 s de main thread. Hoje a Home sai com **três
ilhas** e o resto é HTML: ~59 KiB de documento, sem um chunk de React antes da
primeira rolagem.

| O que                                                  | Diretiva           | Por quê                                                    |
| ------------------------------------------------------ | ------------------ | ---------------------------------------------------------- |
| `PageBuilder.astro` e os blocos estáticos              | **nenhuma**        | O conteúdo sai no HTML; a página não baixa React.          |
| `HeroForm`, `PictureCardGrid`, `Testimonials` (`.tsx`) | `client:visible`   | Estado (formulário, filtro/popup, autoplay): isso é ilha.  |
| `Header`, `Footer` (`.astro`)                          | **nenhuma**        | Menu e links são `<details>` e CSS; cadeia zero de JS.     |
| `WhatsAppButton`                                       | `client:idle`      | Ilha cara (leva o `LeadForm`) e ninguém clica no 1º paint. |
| `public/tracking.js`                                   | `defer`, sem React | Um listener de clique não precisa de runtime.              |
| `SanityVisualEditing`, `DisableDraftMode`              | `client:only`      | Só existem no browser e só na pré-visualização.            |

**Consequência prática para quem escreve bloco:** se o bloco não tem estado,
ele é `blocks/<Nome>.astro` e entra no `PageBuilder.astro` e no
`RenderizadorDeBloco.astro`. Só vira `.tsx` + `BLOCOS_INTERATIVOS`
(`src/lib/secao.ts`) se realmente precisar de `useState`/`useRef` — o
`test/ilhas.test.ts` falha se um estático ganhar `client:*`.

**`client:only` é proibido em componente de conteúdo.** Ele entrega
`<main>` vazio e mata o SEO do site institucional. `client:only` só para os dois
acima.

O que **não** vira ilha, e não deve virar:

- **`src/pages/*.astro`** — a rota. Ela faz `loadQuery`, decide 404 e
  `pageMetadata`, e monta `Casca` + `PageBuilder`. Ilha não tem
  `Astro.params`, `Astro.cookies` nem acesso a segredo.
- **`Layout.astro`** — o `<head>`, o GTM e a casca; **`src/styles/globals.css`**
  — os tokens da marca saem no HTML. Tema como ilha faria flash de marca errada.
- **`sitemap.xml`, `robots.txt`, `/api/*`** — `APIRoute` do Astro.
- **`Lib` e `schemaTypes`** — TypeScript puro (o teste de token cobre).

A fronteira é: **a página decide o que buscar e se é 404; quem desenha é o
servidor.** A ilha só assume o que precisa de JavaScript. Nada de token atravessa a prop.

A casca (`Header`, `Footer`, WhatsApp, rastreamento) mora em
**`components/Casca.astro`**, usada em dois pedaços: `lado="inicio"` antes do
conteúdo, `lado="fim"` depois. O `Layout.astro` é só cabeçalho de documento +
`<slot>`: sem casca ele não sabe onde o conteúdo termina. As páginas fazem:

```astro
<Layout meta={meta}>
  <Casca lado="inicio" header={mostrarHeader} marca={marca} />
  <main id="conteudo"><PageBuilder sections={secoes} marca={marca} /></main>
  <Casca lado="fim" footer={mostrarFooter} marca={marca} />
</Layout>
```

O **`PageBuilder.astro`** mapeia `_type` → componente e é o único lugar que
decide ilha × estático. Bloco que contém outros blocos (`Columns`) renderiza
pelo `RenderizadorDeBloco.astro`, que é o catálogo dos estáticos — e não tem
ilhas dentro.

## Performance — o que o PageSpeed cobra

O relatório de performance do site vinha em vermelho em **"Reduce unused
JavaScript"** e **"Minimize main-thread work"**: React era baixado e executado
na primeira dobra para desenhar conteúdo que já era HTML.

As regras que saíram daí e estão testadas:

- **HTML primeiro.** Bloco estático é `.astro` (ver "Ilhas"). A página só baixa
  o runtime de uma ilha quando um bloco interativo **chega na tela**
  (`client:visible`) ou quando o WhatsApp fica ocioso (`client:idle`).
- **Casca sem JS.** `Header`, `Footer`, blog, política e páginas usam
  `<details>`/`<a>`; o clique é registrado por um listener em `defer`
  (`src/tracking.ts` → `public/tracking.js`, gerado no build).
- **Cuidado com `client:*` e componentes `.astro`:** o Astro **não** aceita
  diretiva em componente `.astro` — ela funciona sem erro e o componente volta
  a renderizar no servidor. Diretiva só em `.tsx`.
- **`src/components/blocks/Secao.tsx` é o espelho de `Secao.astro`**, para as
  ilhas. Os dois leem a mesma regra de `lib/secao.ts`; mudou uma, mude a outra.
- **Medir antes de acreditar.** `sanity-seed/html-paginas.test.ts` sobe o build e
  falha se um bloco estático deixar de sair no HTML ou se uma ilha inesperada
  aparecer.
- **Imagem nunca vai pelo original.** `imageUrls` (`sanity/image.ts`) monta o
  `srcset` a partir da largura real do recorte; `atributosDaImagem`
  (`components/imagemProps.ts`) resolve `src`/`srcset`/`sizes` para o `.astro` e
  para a ilha. O `sizes` do chamador é a promessa do tamanho na tela — um logo
  de 48px não pede 180. `test/imagens-cache.test.ts` trava a regra.
- **Cache de `public/` mora no `boot.ts`.** O `server.headers` do Astro não
  chega ao `entry.mjs`; `src/lib/estaticos.ts` intercepta só `/fonts/`,
  `/logo/` e `/tracking.js` (1 ano, `immutable`).
- **A imagem da dobra vai de `preload`.** `preloadDoHero`
  (`components/preloadHero.ts`) acha a primeira seção **com título** e devolve
  o `src`/`srcset`/`sizes` que o `Layout` escreve como
  `<link rel="preload" as="image">` no `<head>`. A regra é `atributosDaImagem`,
  a mesma do `<img>`: divergir faz o navegador baixar a imagem duas vezes.
  `test/preload-hero.test.ts` cobra as duas pontas.

  Duas armadilhas já pagas: `<link>` é **elemento vazio** e o Astro descarta o
  filho — o JSX precisa ser a própria expressão do `{...}`, e não um bloco com
  `&&` contendo comentário antes; e arquivo em `src/pages/` começando com `_`
  **não entra** no build (rotas privadas do Astro), então teste de HTML real
  usa nome de página normal e apaga depois.
- **O Studio vai para o build.** O Studio é servido pelo **próprio site** em
  `/studio`, na mesma origem — é lá que o editor entra em produção. A rota vem
  da integração `@sanity/astro` (`astro.config.mjs`) e leva junto o bundle do
  Sanity, o Vision e o editor de código (~20 MB de `_astro/`, todos em chunks
  separados, baixados só quando alguém abre `/studio`; página do site não paga).
  Tirar a rota do build é possível (`limpar-build` usado no passado), mas
  derruba o `/studio` de produção com 404.

  Duas coisas não se mexem nesse caminho: o `middleware.ts` pula `/studio`
  (editor não é visita) e o `robots.txt` o mantém no `Disallow` — Studio não é
  página de busca. `sanity-seed/ilhas-build.test.ts` sobe o build e cobra que
  `/studio` responda com a tela do Studio e que o grafo de cada ilha feche.

O que **ainda** pesa e precisa de decisão (não é código): o GTM (GA4, Meta
Pixel, Ads) e o `iframe` de `ns.html`.

**O GTM começa o mais cedo possível — sem mudar o que se mede.** O container
publicado pesa ~168 KB gzip, dos quais ~98% são o motor genérico do GTM: não
existe container magro, e as APIs de envio por servidor foram descartadas.
Então o único ganho sem tocar em tracking é abrir a conexão antes:

- `<link rel="preconnect">` para `googletagmanager.com` e
  `google-analytics.com`, no **começo** do `<head>` (`PRECONNECT` em
  `lib/tracking/gtm-snippet.ts`). Sem isso a conexão só começa quando o
  snippet roda, no fim do `<head>` — são ~70 ms só de TLS no caminho.
- Lista curta de propósito: cada `preconnect` reserva um socket e compete com
  o CDN das imagens. `connect.facebook.net` fica fora: o Pixel entra pelo GTM.
- Snippet no formato oficial, com `j.async = true` e o `dataLayer.push({ event:
  "gtm.js" })` **intacto** — é ele que dispara GA4 Config, Ads Config, Pixel
  base e Clarity. Adiar o bloco (`defer`) atrasaria ou perderia o page_view.
  `test/gtm-snippet.test.ts` trava as três coisas.
- `ns.html` fica como está: 121 B, só para quem tem JS desligado.

## Landing page

LP não é um projeto separado nem uma cópia do site: é um documento `lp`,
montado com **os mesmos blocos** da Home e das Páginas, em `/lp/<slug>`.

- O que a LP muda é só a casca: `showHeader` / `showFooter` no documento
  desligam menu e rodapé (padrão: desligados). A página passa
  `header={...} footer={...}` para o `Casca` — nenhuma página remonta o
  `Layout` nem o `PageBuilder`.
- O que a LP **não** muda: mesmo `Layout` (GTM, tema, tracing), mesmo
  `/api/lead`, mesma origem de lead, mesmo sitemap. LP tem a mesma medição do
  site, por construção.
- Botão de conversão é `link` com **Nome do evento** gravado no Sanity
  (`click_orcamento`). Não existe evento especial de LP: o container cobre.
- LP sai no sitemap (`/lp/<slug>`) e é indexável, a menos que o SEO do
  documento marque "não indexar". LP de campanha que não deve aparecer na
  busca: marcar `noIndex` no SEO, não esconder no código.
- **Abertura com vídeo** (`heroForm`): `video` é opcional e entra **em cima**
  de `image`, que continua preenchida — ela é o fundo antes do vídeo carregar
  e o que aparece com `prefers-reduced-motion` ligado. Vídeo sem imagem deixa
  a dobra preta no 4G, e vídeo sem `muted` não começa sozinho.

## Conteúdo — tudo vem do Sanity

Nenhum texto, imagem ou link de cliente hardcoded em componente. Se o editor
precisa mudar, está no schema; se está no schema, entra na query
`src/sanity/queries.ts` e no tipo gerado.

- **Home, Páginas e LP são montadas por seções** (`pageBuilder`).
- **Toda página tem um `<h1>`, e ele é o título da primeira seção que tem
  título** — não o primeiro bloco. A regra mora em
  `components/tituloPrincipal.ts` (com teste): home que abre com "Texto com
  imagem" e só depois tem o Destaque ganhava página sem `<h1>`. Bloco novo com
  `heading` entra em `BLOCOS_COM_TITULO`, senão nunca vira `<h1>`.
- **Todo bloco tem `touch` e `spacing`** (`blocks/sectionFields.ts`), e o
  componente lê **só** por `Secao` (`components/blocks/Secao.astro`). Bloco novo
  nasce com estes dois campos.
- **`columns` (Duas colunas) contém outros blocos**, um nível só. A coluna é
  uma lista do page builder e o componente chama o mesmo `renderBloco` da
  página. O TypeGen não infere `_type` em array aninhado (volta `null`), então
  `columns.left` tem conversão documentada em `blocks/Columns.astro`.
- **Toda imagem usa `imageField`** (`schemaTypes/fields.ts`), que cobra o
  texto alternativo. Imagem sem `alt` não passa.
- **Nome técnico em inglês, rótulo em português.** `name: "heading"` vai no
  código; `title: "Título"` é o que o editor lê.
- **Campo com dado em produção não se apaga** — deixa como obsoleto antes.
- Mudou schema ou query? Rode `bun run typegen` e commite `src/sanity/types.ts`.
- Pré-visualização sempre por `loadQuery` + `draftOf`. Nunca `fetch` direto no
  Studio client dentro de página, e nunca `stega` em SEO, sitemap ou JSON-LD
  (`stega: false`).

### Bloco novo — a receita inteira

1. Schema em `src/sanity/schemaTypes/blocks/<nome>.ts`, começando com
   `...camposDaSecao()`.
2. Registrar em `schemaTypes/index.ts` **e** em `blocks/pageBuilder.ts`.
3. Projeção da seção em `SECOES` (`src/sanity/queries.ts`).
4. Componente **`.astro`** em `src/components/blocks/<Nome>.astro`, usando
   `Secao.astro`; um `case` em `PageBuilder.astro` **e** no catálogo
   `RenderizadorDeBloco.astro`. Se o bloco tem `heading`, adicione o `_type` em
   `BLOCOS_COM_TITULO` (`tituloPrincipal.ts`).
5. `bun run typegen`.

Só use `.tsx` + `BLOCOS_INTERATIVOS` (`src/lib/secao.ts`) se o bloco tiver
estado de verdade: então ele é ilha `client:visible` no `PageBuilder.astro` e
não entra nos dois catálogos estáticos. `test/ilhas.test.ts` e
`test/formato.test.ts` cobram a regra — `.tsx` novo fora das categorias
justificadas falha o build.

Cada peça tem **uma** casa:

| Peça | Arquivo | Por quê |
| --- | --- | --- |
| Imagem | `SanityImage.astro` | Todo bloco é `.astro`; as ilhas têm o `SanityImage.tsx`. |
| Link | `SanityLink.astro` | Mesmo contrato do `SanityLink.tsx` (ilhas); regra em `linkSanity.ts`. |
| Texto rico | `RichText.astro` | Renderer no servidor; regra em `richText.tsx`. |
| Marca | `marca.ts` (dados) + `MarcaSvg.astro` | O `HeroForm` usa os dados + `<img>` próprio. |
| Destaque | `destaque.tsx` | Uma regra, duas saídas: `comDestaqueHtml` (`.astro`) e `comDestaque` (ilhas). |
| Casca | `blocks/Secao.astro` | `blocks/Secao.tsx` é o espelho para as ilhas, e só isso. |

Os cinco passos são para o bloco existir. Faltou um, o editor cria a seção e
ela não aparece — sem erro.

## Design system — agora no código

**O tema não está mais no Studio.** Cores, fontes, largura e arredondamento
moram em `src/styles/globals.css`, no bloco `@theme` / `:root`. Trocar a marca é
editar aquele arquivo e fazer deploy — não é mais trabalho de editor.

O que **continua** no Studio: em **Configurações do site**, `siteName`, `marca`
(qual arte do brandbook o site usa) e, como reserva, `logo` / `logoLight`.

- **Logo é SVG no código.** `public/logo/motin_{films,projects,content}.svg` são
  as artes do brandbook; `components/MarcaSvg.tsx` desenha a escolhida em
  `settings.marca`. O `logo` do Studio continua valendo quando `marca` está em
  branco — é o caminho para um site de outra empresa derivado deste repo.
- **Marca por página.** Um documento `lp` pode ter a própria (`marca`), e o
  `Layout` repassa em `chrome.marca`: a LP de Motin Projects mostra a Projects no
  cabeçalho e no rodapé, mesmo rodando no domínio da Films.

- Os tokens em `globals.css` são a fonte única: `primary`, `secondary`,
  `accent`, `background`, `surface`, `foreground`, `muted`, `border`, `header`,
  `footer`, fontes, `--container-site` e `--radius-card`.
- Componente usa `bg-primary`, `text-primary-foreground`, `border-border`,
  `rounded-card`, `font-heading`, `max-w-site`. **Nunca** `bg-black`,
  `text-white`, `text-gray-500`, `max-w-5xl`. Precisou de uma cor que não existe?
  Ela entra em `globals.css`, não num className espalhado.
- `src/lib/secao.ts` traduz `touch`/`spacing` em classes e é o único lugar que
  faz isso. `touch` e `spacing` continuam sendo escolha do editor no bloco; o
  que virou código foi a **paleta** deles.
- Não existe mais `Theme` no schema, nem `THEME_QUERY`, nem CSS injetado no
  `<head>`: o `<style>` do Layout saiu junto.

**Destacar palavra no título** é o gesto de marca: dentro de `h1`–`h3`, um `<em>`
vira DM Serif Display itálico dourado (`globals.css`). Campo de título do Sanity
é `string` e não tem marcação, então o editor escreve `*palavra*` e
`components/destaque.tsx` (`comDestaqueHtml`/`comDestaque`) transforma em `<em>`. Título novo no
site passa por `comDestaque(heading)` — sem isso o `*` aparece cru. O campo no
schema leva o aviso `DESTAQUE_AVISO` (`sectionFields.ts`), a mesma frase em todo
lugar.

## Movimento — entrada e parallax

Toda seção entra suavemente ao aparecer na tela (`secao-entra`, aplicada por
`Secao`), e a imagem do Destaque tem parallax leve. É **CSS puro** com
`animation-timeline: view()`: roda no compositor, sem biblioteca e sem listener
de scroll.

Regras que não se negociam:

- **Movimento é opt-in: `@media (--movimento)`**, que é
  `prefers-reduced-motion: no-preference` — o `@custom-media` está no topo do
  `globals.css`. Quem pediu menos movimento não chega a declarar animação nem a
  esconder seção; não é questão de desfazer com `!important`.
- **O escondido é opt-in do `.js`**, marcado no `Layout` antes do primeiro
  paint. Sem JavaScript, nada fica invisível: o conteúdo sai no HTML para o
  Google e para quem bloqueia script. O `.js` só nasce se `podeAnimar()`
  (`src/styles/movimento.ts`) disser sim — a **mesma condição** do CSS.
- **Firefox não anima** — ele não roda efeito preso à rolagem no compositor e
  avisa na tela. Lá a seção aparece pronta; nenhuma animação é conteúdo.
- **Longhand, não `animation:`** — o minificador colapsa o shorthand junto com
  `animation-timeline` numa declaração inválida.
- Navegador sem scroll-driven recebe um `IntersectionObserver` de ~15 linhas no
  `Layout`, não uma biblioteca.

O `data-motion` da seção escolhe o deslocamento (`subir` padrão, `lateral`).
Bloco novo usa `Secao` e ganha tudo de graça; só passe `motion="none"` quando a
seção não puder se mover (ex.: conteúdo fixo na dobra).

Bloco que quiser animação própria (a faixa de marcas) declara a animação
parada (`animation-play-state: paused`) e liga em `@media (--movimento)` — a
seção pode entrar na tela antes do CSS terminar de carregar.

Ao mudar a condição, mude nos dois lados e marque o `@media` com `@movimento`
no comentário: `src/styles/globals.test.ts` compara CSS, `movimento.ts` e
`Layout`, e falha se um deles sair de linha.

## Tagueamento — contrato fixo, não inventar nomes

Nomes em português, os mesmos em todos os projetos da agência. No GTM cada um
é um acionador de evento personalizado com tag nativa "Evento do GA4", e lá a
conversão é marcada como evento principal.

O GA4 tem recomendados equivalentes (`generate_lead`, `contact`) que populam os
relatórios nativos de graça. A escolha pelos nomes próprios é deliberada: são
os que os containers dos clientes já usam, e trocar obrigaria a refazer
acionador em cada conta, com janela sem conversão em cada deploy.

Um site institucional tem mais de um canal — o evento é o canal, não a página.

| Evento             | Quando                                          | Parâmetros                                                                            |
| ------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| `envio_formulario` | form validado e enviado **com sucesso**         | `form_name`, `event_category`, `event_label`, `element_type`, `event_id`, `user_data` |
| `click_whatsapp`   | o WhatsApp de fato abre (wa.me)                 | `event_category`, `element_type`                                                      |
| `click_*`          | clique num botão de destaque que não é WhatsApp | `event_category`, `event_label`, `element_type`                                       |

`element_type` do WhatsApp é do componente, não do editor, e diz de onde veio
o clique: `whatsapp_hero`, `whatsapp_menu`, `whatsapp_rodape`,
`whatsapp_flutuante`, `whatsapp_link`. O container segmenta por ele.

O nome `click_*` não é fixo no código. O editor grava o nome inteiro no campo
**Nome do evento** do botão (`click_orcamento`). A validação está em
`src/lib/tracking/evento.ts`: começa com `click_`, só letras minúsculas,
números e `_`, no máximo 40 caracteres, e não pode ser `click_whatsapp`.
Trocar o nome depois de publicado parte o histórico do GA4. O texto visível do
botão pode mudar à vontade.

`element_type` do botão (`hero`, `header`, `secao`) é do componente, não do
editor. Menu, rodapé e redes sociais não disparam evento de botão. Os valores
moram em `LUGARES_BOTAO` (`src/lib/tracking/evento.ts`); `secao` é o botão que
vem de um bloco do page builder.

Todo evento sai com `area` (primeiro trecho do caminho, `home` na raiz),
`page_path` e `page_location`. Na LP, `area` é `lp`. São os nomes que o
`gtm-container-base.json` lê: renomear um aqui faz ele chegar **vazio** no GA4
de todo cliente, sem erro.

Botão flutuante de WhatsApp que só leva a outra página **não é evento** — não
se cataloga, nem aqui nem no GTM.

Regras que não se negociam:

- **O dev nunca escreve `dataLayer.push`.** Usa `trackFormSubmit` /
  `trackWhatsAppDirect` / `trackClick` de `src/lib/tracking/datalayer.ts`, e
  passa e-mail e telefone por `userDataDe` (telefone em +55 — cru, ele cruza
  pior no Google e no Meta). Os nomes de conversão existem num lugar só.
  `trackClick` só aceita um nome que passou em `eventoDeBotaoValido`.
- **Nenhuma tag HTML personalizada no GTM**, em nenhum cliente. Acionador de
  evento personalizado + tag nativa "Evento do GA4". É na tag custom que a
  configuração diverge entre projetos.
- Disparar só **após** o servidor confirmar o envio. Clique no botão não é
  conversão; envio aceito é.
- Conversão de formulário: **uma vez por visitante, por `form_name`**. Com
  vários formulários no site (contato, orçamento, newsletter), cada um é uma
  conversão própria — por isso o nome nunca se repete entre eles, mesmo entre
  site e LP.
- `event_id` vai no campo **Event ID** da tag do Pixel no GTM e no **ID da
  transação** da conversão do Google Ads. O Pixel é carregado pelo GTM — este
  projeto não tem código de Meta. **Não existe Conversions API aqui**
  (removida em 2026-09-22, decisão da mídia): nenhum `fetch` para
  `graph.facebook.com`, nenhum token do Meta no servidor. No modelo do Meta no
  GTM, a opção "Meta-enabled Conversions API" fica **desligada**.
- Retestar a conversão: entrar pelo **Preview do GTM** (ou `?mode=debug`) —
  sem isso, o segundo envio do mesmo navegador não dispara, de propósito.
- O listener é **um só para o site inteiro** (`TrackClicks`, no `Layout`). Não
  adicionar `onClick` de medição em componente solto; o componente só emite
  `data-whatsapp` ou `data-track-event` + `data-track-type`.

Evento de conversão novo entra aqui e em `datalayer.ts` — nunca solto num
componente. Botão novo não é evento novo: é outro `click_*` no Sanity, e o
acionador `CE - click_botao` do container já cobre. Esse acionador é regex
`^click_.+`, e a tag `GA4 - Click Botao` tem o acionador do WhatsApp como
exceção, para o mesmo clique não sair duas vezes. O nome do evento na tag é
`{{Event}}`.

O container não se edita à mão. `bun run gtm` regrava `gtm-container-base.json`
a partir de `src/lib/tracking/gtm-container.ts`. No Studio, a ferramenta
**Container GTM** baixa o mesmo JSON com os IDs daquele cliente.

## Origem do lead — taxonomia fixa

O canal vai no `source` do contato e no `source` da oportunidade (nativos do
GHL, string livre). **Nenhum dos dois é substituído por campo personalizado.**

**Toda UTM vai para o CRM por dois caminhos, e só por eles:**

- **Campo nativo** (`attributionSource` / `lastAttributionSource`): o formato que
  o GHL usa nos relatórios de atribuição dele, com `utmSource`, `utmMedium`,
  `utmContent`, `campaign`, `gclid`, `fbclid` e `url`. Primeiro toque e último
  toque são campos diferentes, e é por isso que `acceptLead` passa os dois.
- **Campos fixos do template** em `customFields` (`camposDeAtribuicao` em
  `tracking/mapear-lead.ts`): `utm_term`, `utm_content` e `origem` (página de
  entrada, ex.: `/lp/motin`). São **contrato fixo**, iguais em todo cliente, e
  saem do **primeiro toque**. Este é o caminho que o cliente lê em coluna no
  CRM — o objeto nativo não é documentado como entrada.
- UTM **livre** (nome que o cliente inventou) **não** vira
  `contact.utm_<nome>`: só as três keys acima existem.

> ⚠️ Os campos nativos **não estão documentados como entrada** na API (só na
> resposta). O envio é otimista: se a conta recusar o corpo com 400/422, o
> upsert é refeito sem os dois objetos, para o lead não se perder. O recuo
> **não** atinge o `customFields`: os campos fixos de atribuição seguem no
> contato.
>
> Para conferir na conta do cliente: `GHL_LOG=1` (ligado sozinho em `bun dev`)
> mostra no terminal o corpo enviado e, na resposta, `AtribuicaoVoltou` /
> `UltimoToqueVoltou`. `null` ali significa que a conta **não** guardou o campo
> nativo.

### Clique do Meta sem UTM — o redirect do `middleware`

O Meta manda o clique só com `fbclid`. O CRM entende (`meta.cpc`), mas o **GA4
não lê `fbclid`**: sem UTM a sessão entra como `referral`, e no Google Ads a
linha de `meta.cpc` aparece **sem sessão e com 0s de permanência**.

`urlComUtmDoMeta` (em `tracking/attribution.ts`) resolve com **um redirect 302**
para a mesma URL com `utm_source=facebook&utm_medium=cpc&utm_origem=meta`. É o
único caminho que o GA4 entende sem configuração no container.

Regras, todas com teste:

- **só GET** — redirect em POST perde o corpo (e `/api/*` já está fora);
- **UTM do anunciante vence** — a sintética só entra quando não há nenhuma;
- **`gclid` não é tocado** — o Ads lê nativamente;
- **`utm_origem` é a trava anti-laço** e é ignorada por `utmsDaUrl`: não é
  campanha, não vai para o CRM como `utm_origem`.

### Campos personalizados do contato

Só existem a partir do **campo do formulário**: o editor informa a key
(`ghlFieldKey`) no campo, no Studio, e o valor preenchido vai para
`customFields` no upsert do contato.

- Key com prefixo `contact.`/`opportunity.` é aceita e o prefixo é removido
  antes do envio.
- Key que não existe na conta é **ignorada pela API, sem erro** — o valor some
  do relatório em silêncio. Campo sem key não vira custom field.
- E-mail e telefone vão nos campos nativos; o e-mail/telefone **excedente** do
  formulário vai para o custom field, se o campo tiver key.
- O campo de empresa não usa key: vira `companyName` (nativo) e cria a empresa.

**As keys fixas do template são `id_envio`, `utm_term`, `utm_content` e
`origem`** (`KEY_ID_ENVIO` e companhia em `tracking/mapear-lead.ts`). `id_envio`
é carimbo do **servidor** — ISO 8601 em UTC, gerado no momento do envio — para
distinguir dois envios do mesmo formulário no mesmo dia, que o upsert do GHL
deduplicaria por e-mail/telefone. Ninguém lê o valor: é identificador.

> As quatro keys precisam existir como Custom Field na conta. Se não existirem,
> a API ignora em silêncio. O log do `gohighlevel.ts` avisa
> (`custom field nao gravado`), então crie os campos antes do primeiro envio em
> cada sub-account.

Quando o editor aponta um campo do formulário para uma dessas keys, o valor
**digitado vence**: o GHL aplica o último valor da mesma key e os campos fixos
vão antes da lista do formulário.
- As variáveis `GHL_CF_*` de origem/mídia/UTM foram removidas. Restam
  `GHL_CF_FORM` e `GHL_CF_MSG` como key **padrão** para esses campos quando o
  campo no Studio veio sem key. São lidas em **execução**, por
  `src/lib/tracking/ghl-config.ts` (não em `env.ts`): no container elas vêm do
  ambiente, e compiladas o container subia sem elas — o valor chegava vazio no
  CRM, sem erro. O `boot.ts` registra no log quais keys padrão existem.

### Empresa do lead

O formulário precisa de um campo de empresa (rótulo `Empresa`/`Company` ou o
toggle **É a empresa do lead** no campo). Ele é **obrigatório sempre** — o
servidor cobra mesmo se o Studio não marcar — porque é esse valor que cria o
registro em `POST /businesses/`.

**Esse campo não pede key de campo personalizado.** Ele não passa por
`customFields`: vira o nativo `companyName` do contato. Os demais campos
continuam exigindo key no Studio.

- A empresa é criada **uma vez por conta**: antes de criar, o código lista as
  existentes (`GET /businesses/`) e compara o nome sem caixa e sem espaço.
- A empresa **não** vira campo personalizado: nem no contato, nem na
  oportunidade. Ela vai no `companyName` do contato — campo **nativo e
  documentado** — e como registro em `businesses`. Repetir em `cf_*` seria a
  mesma informação duas vezes.
- O id da empresa **não** vai no contato. `businessId` não existe no corpo do
  `POST /contacts/upsert`: a API responde **422** (`property businessId should
  not exist`) em toda conta. Como esse 422 disparava o recuo, a atribuição
  nativa era descartada junto. Quem deixa a empresa visível no contato é o
  `companyName`; o registro em `businesses` continua existindo pelo nome.
- As duas rotas de empresa **exigem barra final** (`/businesses/`). Sem ela a API
  responde **404**, não 401 — foi exatamente esse 404 que impediu a criação.
- Falha ao criar empresa **não** derruba o lead: contato e oportunidade seguem.

O rótulo do campo é lido pelo nome do input, então `Empresa`, `Nome da empresa`,
`Razão social` e `Company` contam. Antes a regra exigia a palavra exata e
`Nome da empresa` passava batido — o lead chegava sem empresa, sem erro nenhum.

> A API não documenta vínculo entre contato e empresa. O que liga os dois aqui é
> o **nome**, então renomear a empresa no GHL faz o próximo lead criar outra.

### Origem da oportunidade

A oportunidade leva o **mesmo `source` do contato**. O campo não aparece
documentado no corpo da oportunidade (só na resposta), então vai no melhor
esforço, como os campos nativos de atribuição.

> `utm_source` **não** é substituído por `channel`: `channel` é a taxonomia da
> agência (`meta.cpc`), a UTM é o que o cliente escreveu na campanha
> (`utm_source=fb_ads_black`). Os dois somam, um não substitui o outro.

| `source`       | Quando                                                                | `medium`  |
| -------------- | --------------------------------------------------------------------- | --------- |
| `meta.cpc`     | anúncio Meta — utm paga de meta/instagram, **ou `fbclid`**            | `cpc`     |
| `google.cpc`   | anúncio Google — utm paga de google, **ou `gclid`/`wbraid`/`gbraid`** | `cpc`     |
| `meta.organic` | post orgânico — referrer do facebook/instagram, sem clique pago       | `organic` |
| `organic`      | busca orgânica e qualquer referral externo                            | `organic` |
| `direct`       | sem referrer                                                          | `none`    |

Mídia paga de outro canal segue o padrão: `tiktok.cpc`, `linkedin.cpc`. Lead
pago caindo em `organic` é o erro mais caro do relatório — por isso o clique
pago é detectado por click id mesmo sem UTM nenhuma.

Quem decide é `classify()` em `src/lib/tracking/attribution.ts`, uma função só,
com teste. **Não escrever uma segunda cascata de origem em lugar nenhum** — dois
vocabulários para a mesma visita é o que faz ninguém confiar no número.

A navegação **dentro do site não reclassifica** a visita (referrer interno
mantém a origem). O `middleware.ts` grava first-touch e last-touch em cookie
HTTP em toda rota, exceto `/api` e `/studio` — a LP incluída. A regra está em
`cookiesDeAtribuicao` (em `tracking/attribution.ts`, com teste):

- **first-touch só nasce de visita com atribuição** (UTM, clique pago ou
  referrer externo). Entrar direto **não** grava `direct` — se gravasse, a
  `origem` de quem chegou por campanha depois ficaria vazia para sempre.
- **last-touch** é o acesso mais recente que não seja `direct`.
- Persistência é cookie HTTP de 90 dias, **não `localStorage`**: o envio ao GHL
  é no servidor, que não lê o `localStorage`; e o Safari corta cookie escrito
  por JS em 7 dias. Não troque esse caminho por `document.cookie`.

`form`: **referenciado pela key do campo personalizado (`GHL_CF_FORM`), nunca
redigitado.** Uma key que não existe na conta é **ignorada pela API, sem erro** —
o valor some do relatório em silêncio. Por isso a key vem do ambiente da
execução (`ghl-config.ts`), e não de uma string escrita no meio do código.

## Segredos

`GHL_TOKEN`, `GHL_LOCATION_ID` e `SANITY_API_READ_TOKEN` são **server-only**.
Nunca `PUBLIC_`, nunca em ilha React (`.tsx`), nunca em props de componente,
nunca em `import.meta.env` — o Vite gravaria o token no JavaScript. Se você
precisa de um token no browser, a arquitetura está errada — pergunte.

**Só o `SANITY_API_READ_TOKEN` é obrigatório.** Sem ele o container não sobe.
O **GoHighLevel é opcional**: sem `GHL_TOKEN` **e** `GHL_LOCATION_ID` o site, o
GA4, o Studio e o formulário funcionam, e o lead apenas não é enviado ao CRM
(fica no log). A regra mora em `ghlAtivo()` (`src/lib/segredos.ts`) e é a
**única** para decidir se a integração está ligada — não leia `Bun.env` de
token do GHL em outro lugar.

- Um id só não liga: com `GHL_TOKEN` sem `GHL_LOCATION_ID` a API falharia em
toda requisição. `segredosGhlFaltando()` diz o que falta.
- `logEstadoGhl()` (no `boot.ts`) e `acceptLead` registram no log em qual modo
o lead entrou. **Não silencie isso**: sem o log, o lead só "desaparece".
- No Studio, o schema continua **com os campos do GHL**, em somente leitura e
  com aviso — nunca esconder. O schema é do build, o segredo é da execução, e
  conteúdo já salvo continuaria no dataset. A página
  `src/pages/studio/[...params].astro` passa `window.__INTEGRACOES__`, lido por
  `src/sanity/estado-ghl.ts`.
- **O aviso das integrações é um item no menu lateral do Studio**
  (`src/sanity/PaginaDeIntegracoes.tsx`, registrada em `src/sanity/structure.ts`
  com `S.component()`): mostra CRM desligado e `PUBLIC_GTM_ID` ausente, com o
  que fazer. **Item de menu, não aviso na barra** — faixa, badges e ícone
  flutuante foram tentados e cobriam botões ou sumiam. Não depende de
  `z-index`, `overflow` nem plugin.
- **O estado vem de `/api/integracoes`** (`src/pages/api/integracoes.ts`),
  consultado ao abrir a página. Não é `script` na página do Studio: o
  `@sanity/astro` injeta a rota `/studio/[...params]` e, em `bun dev`, ela vence
  uma página nossa do mesmo caminho — o script não aparecia e a página dizia
  "tudo configurado". O endpoint devolve só booleanos, nunca valores.
- **`PUBLIC_GTM_ID` e `PUBLIC_SITE_URL` são opcionais.** Vazio, o `Layout.astro`
  não injeta o snippet nem o `noscript` (nada de `id=undefined`), e o Studio
  avisa que a medição está desligada. Sem a URL, sitemap, robots e `canonical`
  usam o **host da requisição** (`urlAbsoluta` em `env.ts`): clone novo sobe sem
  preencher nada além do Sanity.
- **Não existe `PUBLIC_META_PIXEL_ID`.** O Pixel é configurado na ferramenta
  **Container GTM** do Studio e vai dentro do container importado. Variável
  para ele era duplicação.
- **`astro.config.mjs` não pode usar `import.meta.dir` nem `import.meta.url`.**
  Em `bun run dev` o Astro carrega o config pelo *module runner* do Vite, onde
  os dois são `undefined`, e o `loadEnv` estoura com
  `The "paths[0]" property must be of type string, got undefined`: clone novo
  nem subia. Use `process.cwd()`.
  `test/clone-novo.test.ts` guarda as três regras.

O `GHL_TOKEN` é o Private Integration Token (PIT) da sub-account, criado no
painel do GoHighLevel com os escopos `contacts.write` e `opportunities.write`.
Toda chamada leva `Version: v3`; sem o header a API responde 401.

Todo env público novo entra em `src/lib/env.ts` (Zod). Todo segredo entra em
`src/lib/segredos.ts`. ID errado = lead de um cliente caindo na conta de outro;
o build tem que quebrar antes do deploy.

## Ao adicionar um formulário

O formulário **não é código**: o editor cria em **Formulários** no Studio —
campos, tipo de cada um, o que é obrigatório, a que campo do GoHighLevel cada
um vai e o texto do botão. O bloco **Formulário** escolhe um desses documentos.

O que continua sendo código:

1. **A key do campo no GHL.** Cada campo do Studio aponta para um campo
   personalizado da conta pela key (`ghlFieldKey`), como `contact.empresa`.
   Key, não id: a key é a mesma em qualquer sub-account, então o formulário
   continua valendo quando o cliente troca de conta. O prefixo `contact.` é
   removido antes do envio — a API ignora, sem erro, uma key que não existe ou
   que chega prefixada. Crie o campo no painel antes.
2. **A atribuição.** Origem, mídia, campanha, palavra-chave e página de
   entrada usam os ids de `src/lib/env.ts`, e o formulário pode sobrescrever um
   por um.
3. Nada de `fetch` direto pro GHL ou pro Meta a partir do client — o envio vai
   sempre por `/api/lead`.

O `_id` do documento é o `form_name` do GA4 **e** o valor do campo de formulário
no GHL: é o que faz os dois relatórios cruzarem. Duplicar o documento muda o
`_id`, e é isso que separa as conversões.

`title` é o **nome** do documento (Studio e relatório); `description` é o texto
que o **visitante lê** acima dos campos. A descrição viaja em `FORMULARIO`
(`queries.ts`) e é desenhada pelo `LeadForm`, que a repassa a toda tela onde o
formulário aparece. No `heroForm`, o `formHeading` do bloco ganha o lugar: os
dois no mesmo cartão seriam dois títulos empilhados.

O navegador **nunca** recebe a key do campo no GHL: a query da página projeta o
formulário sem ela, e o servidor resolve o destino em
`tracking/mapear-lead.ts`. Tem teste (`estrutura.test.ts`) contra regressão.

Layout: o formulário é uma coluna. **Lado a lado de campos** é decisão do campo
(`halfWidth` em `formField`): dois campos seguidos com a opção ligada dividem a
linha no tablet/desktop e voltam a ocupar a linha inteira no celular. Texto
longo nunca divide. Antes havia um "Formato: lado a lado" no bloco da página,
que só estreitava a seção e não punha campo nenhum ao lado de outro — foi
removido.

Para pôr o formulário ao lado de um texto na página, use o bloco **Duas
colunas**, que é de layout de página, não de formulário.

### Botão que rola até o formulário

Link do tipo **Âncora nesta página** (`#formulario`). Não é endereço externo:
o campo `external` é `url`, e o validador recusa `#` puro — era por isso que
o botão não salvava. A âncora tem campo próprio, `string`, validado contra
`id` de HTML (`#`, letra ou número, e hífen). `resolveHref` (`SanityLink.tsx`)
traduz o tipo para o `href`; sem esse ramo o botão sai vazio e não é desenhado.

O destino tem de existir na página: o formulário tem `id="formulario"` no
`heroForm`; bloco novo que precise de âncora cria o seu `id`.

## As regras acima têm teste

`test/estrutura.test.ts` falha se alguma for quebrada: pasta de arquitetura em
camadas, `dataLayer` fora de `datalayer.ts`, token em ilha ou template,
dependência fora da allowlist, nome de evento alterado. `src/lib/secao.test.ts`
cobre a tradução de tom em classe e `src/styles/globals.test.ts` cobre a
entrada das seções (e que nada fica escondido sem JavaScript).
`test/ancora.test.ts` cobre o link de âncora: tipo no schema, regra do `#` e o
`resolveHref` que o transforma em `href`.

Não contorne o teste nem edite a allowlist para fazer passar — se a regra
precisa mudar, isso é conversa com o time, não uma edição.

## Ao mexer em `src/lib/tracking/`

Esse código é o mesmo em todos os projetos. Corrigiu um bug aqui? Ele existe
nos outros repos também — avise, não conserte só neste.

Rodar `bun test` antes de commitar mudança em `attribution.ts`.
