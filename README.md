# Recanto Lírio dos Vales — site institucional

Site do **Recanto Lírio dos Vales**, espaço de casamentos e festas de 15 anos em
Diadema (SP), na beira da represa. São sete páginas — Home, Quem Somos, Nossos
Serviços, Diferenciais, Galeria, Contato e Trabalhe Conosco — com formulário de
contato que chega por e-mail, por WhatsApp e, se ligado, no GoHighLevel, e
medição de conversão no GA4.

O site é Astro. O Studio do Sanity fica em `/studio`, na mesma origem.

**O conteúdo é do cliente, o código é nosso:** as páginas são montadas no Studio
empilhando blocos, e a marca (cores, fontes, largura, arredondamento) mora em
`src/styles/globals.css` e muda com deploy.

## Stack

Astro · TypeScript · Tailwind · Zod · Sanity · React (só o formulário) · Bun.

O projeto roda **só com [Bun](https://bun.sh)** — instalação, dev, build, testes
e produção. Não use `npm`, `yarn` nem `pnpm`: o lockfile é o `bun.lock`.

O site é montado com dez blocos (`hero`, `textImage`, `cardGrid`, `featureGrid`, `cta`, `gallery`,
`logoCloud`, `testimonials`, `formSection`, `contactInfo`) e as sete páginas do
site. O conteúdo vem do Sanity; `sanity-seed/` o recria do zero — ver
**Seed do conteúdo**.

## Começando

```bash
bun install
cp .env.example .env.local     # preencha com os IDs do cliente
bun run dev                    # site em :4321, Studio em :4321/studio
```

Scripts: `bun run dev`, `bun run build`, `bun test`, `bun run lint`,
`bun run typecheck`, `bun run typegen` (depois de mudar schema ou query) e
`bun run gtm`.

### Variáveis do `.env.local`

Cada cliente tem as suas. Quem cuida das contas fornece.

| Variável                   | O que é                            |
| -------------------------- | ---------------------------------- |
| `PUBLIC_SANITY_PROJECT_ID` | projeto do CMS (um por cliente) — **único obrigatório para rodar** |
| `PUBLIC_SANITY_DATASET`    | normalmente `production`           |
| `PUBLIC_SITE_URL` (opcional) | endereço final do site — vazio, sitemap/robots/canonical usam o host da requisição |
| `PUBLIC_GTM_ID` (opcional) | container do Google Tag Manager — vazio, nada é medido e o Studio avisa |
| `SANITY_API_READ_TOKEN`    | token Viewer, só pré-visualização (**obrigatório em produção**) |
| `GHL_TOKEN` (opcional)     | Private Integration Token do GHL   |
| `GHL_LOCATION_ID` (opcional) | sub-account que recebe o lead    |
| `GHL_PIPELINE_ID` (opcional) | pipeline onde a oportunidade nasce — em branco, só o contato é criado |
| `GHL_CF_FORM` (opcional)   | key do nome do formulário no GHL   |
| `GHL_CF_MSG` (opcional)    | key do campo mensagem no GHL       |

`GHL_TOKEN` e `SANITY_API_READ_TOKEN` são **segredos**: só no servidor, nunca
`PUBLIC_`, nunca commitados. Os campos personalizados não têm variável própria:
cada campo do formulário aponta para o campo do GHL pela key definida no Studio.

**O GoHighLevel é opcional.** Sem `GHL_TOKEN` e `GHL_LOCATION_ID` o site, o
Studio, o GA4 e o formulário funcionam — o lead só **não é enviado ao CRM**
(fica no log do servidor), e os campos do GHL no Studio aparecem com aviso e em
somente leitura. Prefere testar sem CRM? Deixe as duas em branco. Detalhes em
[`docs/gohighlevel.md`](docs/gohighlevel.md).

**Sanity:** crie o projeto, um dataset `production`, um token Viewer e libere os
domínios do Studio no CORS (`bunx sanity cors add <url> --credentials`).

**GTM:** preencha os IDs do cliente, importe o container gerado e publique.

## Estrutura

```
src/pages/             rotas: home, páginas, /lp, sitemap, robots e /api
src/components/        peças do site (Header, Footer, LeadForm, PageBuilder)
src/components/blocks/ um componente por bloco do page builder
src/layouts/           Layout comum: <head>, GTM e casca
src/styles/            globals.css — os tokens da marca
src/lib/               schema, env, segredos, seção, estáticos, formulário
src/lib/tracking/      medição: atribuição, GoHighLevel, dataLayer, container GTM
src/sanity/            client, queries, rotas, metadata, schemaTypes, Studio
src/sanity/camposBasicos.ts  tipos básicos do formulário (nome, e-mail…)
src/sanity/image.ts    regra única de imagem: src, srcset e dimensões
src/tracking.ts        listener de clique (vira public/tracking.js no build)
```

O conteúdo é `.astro`, renderizado no servidor. A única ilha React é o
`LeadForm`, que existe para enviar o formulário.

### Rotas

| Rota                          | Arquivo                            |
| ----------------------------- | ---------------------------------- |
| `/`                           | `src/pages/index.astro`            |
| `/<slug>`                     | `src/pages/[slug].astro`           |
| `/<slug>/<subpage>`           | `src/pages/[slug]/[subpage].astro` |
| `/lp/<slug>`                  | `src/pages/lp/[lp].astro`          |
| `/api/lead`, `/health`        | `src/pages/api/`                   |
| `/studio`                     | Studio do Sanity                   |
| `/sitemap.xml`, `/robots.txt` | `src/pages/*.ts`                   |

A URL de cada documento mora em `src/sanity/routes.ts`. Mudar uma rota é mudar
ali, nunca na página.

## O que o editor vê no Studio

| Item                  | Tipo    | O quê                                                       |
| --------------------- | ------- | ----------------------------------------------------------- |
| Configurações do site | único   | nome, logos, contato, WhatsApp, endereço, redes, SEO padrão |
| Cabeçalho             | único   | menu, submenu e botão de destaque                           |
| Rodapé                | único   | texto, links e direitos autorais                            |
| Home                  | único   | seções da página inicial e SEO                              |
| Páginas               | coleção | páginas institucionais, montadas por seções                 |
| Landing pages         | coleção | LPs em `/lp/<slug>`, com os mesmos blocos                   |
| Formulários           | coleção | campos, tipo e key de cada campo no GoHighLevel             |

"Único" é um documento que existe uma vez só: o Studio abre direto nele e não
deixa duplicar nem apagar.

### 3b. Configurar o GTM do cliente

1. No Studio (`/studio`), abra **Container GTM**. Preencha os quatro IDs e
   clique em **Baixar container**:
   - **GA4 ID** — medição da propriedade, no formato `G-XXXX`
   - **Google Ads ID** — número da conta, sem o prefixo `AW-`
   - **Google Ads Label** — rótulo da conversão de formulário
   - **Meta Pixel ID** — 15 ou 16 dígitos
2. Campo em branco sai como `PREENCHER`. A tag falha no Preview em vez de
   mandar o dado para a conta de outro cliente.
3. No GTM: **Administrador → Importar contêiner** com o arquivo baixado,
   substituindo o conteúdo. **Enviar** a versão. Sem publicar, o Preview vê a
   tag e o site no ar não.
4. O `GTM-XXXXXXX` desse container vai em `PUBLIC_GTM_ID`. Trocar o valor exige
   um build novo: o ID entra no JavaScript na hora do build.
5. Em cada botão de destaque (hero e cabeçalho), preencha **Nome do evento**
   com um nome único, por exemplo `click_orcamento`. Publique o conteúdo.
   Menu e rodapé não têm esse campo. Um botão que abre o WhatsApp continua
   só no evento `click_whatsapp`.
6. O formulário é o mesmo em todas as páginas do site — Home, contato,
   orçamento. Cada documento em **Formulários** é uma conversão separada no GA4
   e no GHL.

Para conferir: no Preview do GTM, o clique no botão mostra o nome gravado no
Sanity e a tag `GA4 - Click Botao` disparada. Um link `wa.me` mostra só
`click_whatsapp`, com `element_type` dizendo de onde veio (`whatsapp_hero`,
`whatsapp_menu`, `whatsapp_rodape`, `whatsapp_flutuante`). No GA4, o evento
aparece no DebugView. Não marque o botão como conversão.

O `gtm-container-base.json` do repositório é o modelo, com `PREENCHER`. Quem
regenera esse arquivo — não o container do cliente — roda `bun run gtm`.

Quem valida a medição antes de ligar campanha é o time de mídia, pelo
checklist de tagueamento.

### 3c. Configurar o Sanity do cliente

Cada cliente tem o **próprio projeto** no Sanity — nunca reaproveite o de
outro cliente.

1. Em [sanity.io/manage](https://www.sanity.io/manage), crie o projeto com um
   dataset `production`.
2. Copie o **Project ID** para `PUBLIC_SANITY_PROJECT_ID` no `.env.local`.
3. Crie um token **Viewer** e coloque em `SANITY_API_READ_TOKEN`. Ele só existe
   na execução: a pré-visualização lê rascunho com ele.
4. Libere os endereços que vão abrir o Studio (o `--credentials` é obrigatório
   para o login funcionar):

   ```bash
   bunx sanity cors add http://localhost:4321 --credentials
   bunx sanity cors add https://www.cliente.com.br --credentials
   ```

   A CLI lê o projeto do `.env.local` (o Bun carrega o arquivo sozinho).
5. Convide quem vai editar em **sanity.io/manage → projeto → Members**.

### 4. Rodar

```bash
bun run dev
```

Abre `http://localhost:4321` para o site e `http://localhost:4321/studio` para
o Studio. Toda vez que você salvar um arquivo, a página atualiza sozinha.

---

## O que você pode mudar à vontade

Esta é a sua parte. Mexe sem medo:

| Onde                       | O quê                                                                |
| -------------------------- | -------------------------------------------------------------------- |
| `src/pages/`               | as páginas do site e `/lp/<slug>`                                    |
| `src/layouts/Layout.astro` | estrutura comum, `<head>` e GTM                                      |
| `src/components/`          | o visual do site — cabeçalho, rodapé, formulário                     |
| `src/components/blocks/`   | o visual de cada seção do page builder                               |
| `src/components/LeadForm.tsx` | a única ilha React: o formulário                                  |
| `src/styles/globals.css`   | **os tokens da marca** (cores, fontes, largura, raio) e estilos base |
| `src/sanity/schemaTypes/`  | quais campos o cliente edita no Studio                               |

Componente novo? Cria dentro de `src/components/`. Bloco novo de seção? Ver
[Blocos](#blocos).

> **Regra do visual:** componente não escreve cor, fonte nem largura solta.
> Usa `bg-primary`, `text-primary-foreground`, `border-border`,
> `rounded-card`, `font-heading`, `max-w-site`. Essas classes leem os tokens de
> `src/styles/globals.css`.

---

## Ilhas (como o site é entregue ao navegador)

O site é **Astro, não uma SPA**: cada página é um arquivo `.astro` e o conteúdo
é montado no servidor. React só entra onde há interação de verdade — hoje, **um
único componente**: o `LeadForm`, usado dentro do bloco de formulário.

| Arquivo                                   | Papel                                                     |
| ----------------------------------------- | --------------------------------------------------------- |
| `src/pages/*.astro`                       | a rota: busca no Sanity, decide 404, monta o `<head>`     |
| `src/components/PageBuilder.astro`        | empilha os blocos, também no servidor                     |
| `src/components/blocks/*.astro`           | cada seção, renderizada no servidor                       |
| `src/components/Header.astro`, `Footer.astro` | casca do site, também no servidor                     |
| `src/components/blocks/FormSection.astro` | a única ilha: `LeadForm` com `client:load`                |
| `src/components/SanityVisualEditing.tsx`  | `client:only`: existe só na pré-visualização              |
| `src/layouts/Layout.astro`                | o que **não** pode ser ilha: `<head>`, GTM e scripts      |

O `client:load` renderiza no servidor **e depois** hidrata no navegador: o HTML
chega pronto ao Google, com título, texto e imagens. `client:only` não renderiza
nada no servidor — o `<main>` sai vazio até o JavaScript rodar — e por isso é
restrito ao editor visual do Sanity e ao botão de sair dele. O `bun test` falha
se um componente de conteúdo virar ilha.

O Layout fica no servidor de propósito: SEO, GTM e HTML pronto. A marca vem do
CSS (`globals.css`), que entra num `<link>` normal, e o listener de clique
(`tracking.js`) é um script `defer`, sem hidratar componente.

O que já está pronto para você não precisar pensar nisso:

- trocar o visual de um bloco é editar o `.astro` dele; a rota não muda;
- trocar a marca é editar `src/styles/globals.css`; nenhum componente muda;
- bloco novo entra no `switch` de `components/PageBuilder.astro` e já funciona
  em Home, Página, Subpágina e LP, sem tocar em página nenhuma.

---

## Conteúdo (Sanity)

Todo texto e toda imagem do site saem do Sanity. O cliente edita em
`site.com.br/studio`, com o login do Sanity, e a mudança publicada aparece no
site sem novo deploy.

O Studio fica **dentro do site** (`studioBasePath` no `astro.config.mjs`), na
mesma imagem Docker. Mudar **conteúdo** é na hora; mudar **schema** (campo ou
bloco novo) é código, e entra com o próximo deploy.

### O que o editor vê no Studio

| Item                              | Tipo    | O quê                                                                |
| --------------------------------- | ------- | -------------------------------------------------------------------- |
| Configurações do site             | único   | nome, **logos**, contato, WhatsApp, endereço, redes, SEO padrão      |
| Cabeçalho                         | único   | menu, submenu e botão de destaque                                    |
| Rodapé                            | único   | texto, links e direitos autorais                                     |
| Home                              | único   | seções da página inicial e SEO                                       |
| Páginas                           | coleção | páginas institucionais (`/sobre`, `/servicos`…), montadas por seções |
| **Landing pages**                 | coleção | LPs em `/lp/<slug>`, montadas com os mesmos blocos                   |

"Único" é um documento que existe uma vez só: o Studio abre direto nele, e
não deixa criar outro, duplicar nem apagar.

---

## Design system (marca)

A marca do site vive **no código**: `src/styles/globals.css`, no bloco `@theme`.

| Token              | Variável                           | Onde aparece                       |
| ------------------ | ---------------------------------- | ---------------------------------- |
| Cor principal      | `--color-primary`                  | botões, destaques, links           |
| Cor secundária     | `--color-secondary`                | apoio: etiquetas, ícones, detalhes |
| Cor de destaque    | `--color-accent`                   | chamadas pontuais                  |
| Fundo              | `--color-background`               | o papel do site                    |
| Superfície         | `--color-surface`                  | cartões e blocos sobre o fundo     |
| Texto              | `--color-foreground`               | o texto padrão                     |
| Texto secundário   | `--color-muted-foreground`         | apoio, legendas, datas             |
| Bordas             | `--color-border`                   | linhas e divisores                 |
| Cabeçalho / Rodapé | `--color-header`, `--color-footer` | fundo e texto de cada um           |

Além das cores: `--font-heading`, `--font-body`, `--container-site` (largura) e
`--radius-card` (arredondamento).

No Studio sobra o que é identidade e não estilo: em **Configurações do site**, o
**nome do site**, a **logo** e o **logo para fundo escuro**.

Componente nunca escreve cor solta: usa `bg-primary`, `text-foreground`,
`border-border`, `rounded-card`, `font-heading`, `max-w-site` — ou outro token
criado no `globals.css`, sempre seguindo o design system do cliente. Precisou de
uma cor que não existe? Ela entra em `globals.css`, não num className espalhado.

**Escala tipográfica:** `text-display`, `text-h2`, `text-h3`, `text-h4`,
`text-lead`, `text-body`, `text-small` e `text-eyebrow`, todas fluidas (crescem
com a tela, sem salto no breakpoint).

**Rótulo de seção (`eyebrow`):** frase curta em caixa alta acima do título, com
o traço do `::before`. O estilo é `.eyebrow` no `globals.css`, e a cor escurece
sozinha sobre fundo claro (`[data-touch="surface"]`) — o componente não decide
cor. Todo bloco com título tem o campo no Studio.

---

## Páginas, subpáginas e landing pages

Em **Páginas**, cada documento vira uma URL:

- Página de primeiro nível → `site.com.br/servicos`
- Página com **Página-mãe** preenchida → `site.com.br/servicos/consultoria`

Só existe um nível de subpágina. A subpágina não abre sozinha: ela responde
sempre dentro do endereço da mãe.

No **Cabeçalho**, um item de menu pode marcar **Mostrar subpáginas**. O menu
ganha um dropdown (no celular, uma lista recuada) abrindo sem JavaScript. No
rodapé, o item mostra as mesmas subpáginas. A ordem é o campo **Ordem no menu**
de cada subpágina.

### Landing pages (campanha)

**Landing pages** fica no mesmo menu, logo abaixo de Páginas. Cada LP:

- mora em `site.com.br/lp/<endereço>`;
- é montada com **os mesmos blocos** da Home e das Páginas;
- decide se mostra o **cabeçalho** e o **rodapé** do site — o padrão é não
  mostrar, para uma LP de campanha ficar só com o conteúdo;
- envia para as **mesmas conversões** e aparece nos **mesmos relatórios** que o
  site. LP não é um segundo projeto: o formulário, o WhatsApp e o tracking são
  os do site.

O botão de conversão da LP é um link normal, com **Nome do evento** preenchido
(ex.: `click_orcamento`). É esse nome que aparece no GA4.

LP que não deve aparecer na busca do Google: marcar **Esconder dos
buscadores** no SEO do documento. Ela sai do sitemap sozinha.

## Blocos

Home, Páginas e Landing pages são montadas pela mesma lista de **seções**, que
o editor adiciona, remove e reordena.

Os blocos do site, todos `.astro` e sem JavaScript — exceto onde a coluna
"Ilha" diz o contrário:

| Bloco               | Schema                                         | Ilha                     | Onde aparece                              |
| ------------------- | ---------------------------------------------- | ------------------------ | ----------------------------------------- |
| Destaque            | `src/sanity/schemaTypes/blocks/hero.ts`        | —                        | abertura de toda página (tela cheia)      |
| Texto com imagem    | `.../blocks/textImage.ts`                      | —                        | essência (arco) e serviços (cartão)       |
| Grade de cartões    | `.../blocks/cardGrid.ts`                       | —                        | serviços e espaços exclusivos             |
| Diferenciais        | `.../blocks/featureGrid.ts`                    | —                        | diferenciais com ícone                    |
| Chamada para ação   | `.../blocks/cta.ts`                            | —                        | "Diga sim", convite de visita             |
| Galeria de fotos    | `.../blocks/gallery.ts`                        | — ("Ver mais" é CSS)     | página Galeria                            |
| Logos de clientes   | `.../blocks/logoCloud.ts`                      | —                        | selos de prêmios (marquee em CSS)         |
| Depoimentos         | `.../blocks/testimonials.ts`                   | carrossel, `client:visible` | Home                                   |
| Formulário          | `.../blocks/form.ts`                           | formulário, `client:load` | Home, Contato, Trabalhe conosco          |
| Contato e mapa      | `.../blocks/contactInfo.ts`                    | —                        | Home e Contato (dados de Configurações)   |

**Âncora.** Um botão do tipo "Âncora nesta página" (`#essencia`) rola até a
seção que tem "Âncora da seção" (`essencia`). O campo existe em todo bloco.

## Seed do conteúdo

`sanity-seed/seed.ts` recria no Sanity as 7 páginas, o cabeçalho, o rodapé, as
configurações e os 2 formulários do site original:

```bash
bun sanity-seed/seed.ts --dry   # só lista o que gravaria
bun sanity-seed/seed.ts         # grava (recusa se o dataset já tiver conteúdo)
bun sanity-seed/seed.ts --force # sobrescreve os mesmos ids
```

As fotos são as do cliente, escolhidas para combinar com o texto de cada seção e
otimizadas em WebP (até 2400px nas aberturas, 1600px no resto) em
`sanity-seed/fotos/`. Cada espaço tem o texto alternativo certo no seed, e o editor
troca qualquer foto no Studio.

Precisou de **Equipe, Depoimentos, Serviços, FAQ ou Texto com
imagem**? Siga a receita de **Bloco novo** abaixo — é uma seção por projeto, não
uma peça do site.

Todo bloco tem **Tom** (Papel, Suave, Marca) e **Espaçamento** (Compacto,
Padrão, Amplo). A primeira seção com título vira o `<h1>` da página.

**Bloco novo** (faltou um passo, a seção aparece no Studio e não no site):

1. Schema em `schemaTypes/blocks/<nome>.ts`, começando com `...camposDaSecao()`.
2. Registrar em `schemaTypes/index.ts` **e** em `blocks/pageBuilder.ts`.
3. Projeção em `CAMPOS_SECAO` (`src/sanity/queries.ts`).
4. Componente em `components/blocks/<Nome>.astro` e um `case` no `switch` de
   `components/PageBuilder.astro`.
5. `bun run typegen`.

## Landing pages

LP não é um projeto separado: é um documento `lp` em `/lp/<slug>`, com os
mesmos blocos, o mesmo formulário e a mesma medição do site. O que muda é só a
casca: `showHeader` / `showFooter` ligam ou desligam cabeçalho e rodapé (padrão:
desligados). LP que não deve aparecer na busca: marcar **Esconder dos
buscadores** no SEO do documento.

## Formulário

O formulário é criado **no Studio** (menu **Formulários**). O bloco
**Formulário** só escolhe o documento — o mesmo pode aparecer em várias páginas
e continua sendo uma conversão só.

**Formulário novo já nasce pronto:** Nome, WhatsApp e E-mail, na ordem da tela.
Esses três vão para os campos **nativos** do GoHighLevel e não pedem key.

**Empresa é opcional e não vem no padrão.** Adicione no Studio se o CRM do
cliente trabalha com empresas — sem ela, o contato e a oportunidade são criados
igualmente, apenas sem o registro em `POST /businesses/`. Nenhum campo é
obrigatório por natureza: quem decide é a marca **Obrigatório** de cada campo.
A única exigência do formulário é ter **um e-mail ou um telefone**, porque é por
ele que o contato é identificado no CRM.

Cada campo começa pela escolha **Tipo**:

| Tipo                | Destino no GoHighLevel                    | Pede key? |
| ------------------- | ----------------------------------------- | --------- |
| Nome                | `firstName` e `name` do contato           | não       |
| E-mail              | `email`                                   | não       |
| Telefone            | `phone`                                   | não       |
| Empresa             | `companyName` + empresa em `/businesses/` | não       |
| Campo personalizado | campo personalizado, pela key do Studio   | **sim**   |

Além do tipo, o campo tem **Tipo do campo na tela** (texto, e-mail, telefone,
texto longo ou **lista de opções**), **Obrigatório**, **Meia largura** e
**Tags no contato**.

Coisas que o servidor garante, mesmo que o HTML seja alterado:

- campo fora do formulário é ignorado — o navegador não inventa dado no CRM;
- valor fora das opções de uma lista é recusado (`Opção inválida`);
- só entra o que o editor marcou como **Obrigatório**;
- a **key do campo nunca vai para o navegador**: quem resolve é o servidor, em
  `src/lib/tracking/mapear-lead.ts`.

O `_id` do documento vira o `form_name` do GA4 e o campo de formulário do GHL;
duplicar o documento cria outra conversão. O envio vai sempre por `/api/lead` —
nunca `fetch` direto para o GHL a partir do navegador.

### Campos fixos de atribuição no CRM

Todo lead leva ao GHL quatro campos personalizados que **não vêm do formulário**
— são fixos do projeto. Crie os quatro em **Settings → Custom Fields** de cada
conta (a API ignora key que não existe, sem erro):

| Key           | Valor                                        |
| ------------- | -------------------------------------------- |
| `utm_term`    | `utm_term` da campanha, do primeiro toque    |
| `utm_content` | `utm_content` da campanha, do primeiro toque |
| `origem`      | página de entrada, ex.: `/lp/motin`          |
| `id_envio`    | data/hora do envio, carimbada pelo servidor  |

As UTMs e a atribuição continuam indo também no formato nativo do GHL
(`attributionSource`); os campos acima são para ler em coluna no CRM.

### Para onde vai o envio

Ao enviar, o `/api/lead` valida contra o formulário do Sanity e então:

- manda ao **GoHighLevel**, se `GHL_TOKEN` e `GHL_LOCATION_ID` existirem;
- manda por **e-mail (Resend)**, se `RESEND_API_KEY` e `RESEND_TO` existirem
  (`RESEND_TO` aceita vários, separados por vírgula; `RESEND_FROM` é opcional e
  precisa de domínio verificado — sem ele vale o remetente de teste da Resend);
- devolve um link **`wa.me`** com os campos preenchidos na mensagem, usando o
  WhatsApp de Configurações do site. O navegador abre o link e a tela de sucesso
  mostra o botão "Continuar no WhatsApp" (celulares podem bloquear a janela).

Cada destino é independente: um que falha não derruba os outros. O número do
telefone no cabeçalho também abre `wa.me`.

## Medição (resumo)

Detalhes e taxonomia completa ficam em `docs/tracking.md`.

- Origem do lead: `meta.cpc`, `google.cpc`, `meta.organic`, `organic` ou
  `direct`, decidida em `src/lib/tracking/attribution.ts`.
- A visita é gravada em cookie HTTP de 90 dias (`cat_attr` / `cat_attr_last`):
  o **primeiro** acesso com UTM ou referrer define a origem, e ela não se perde
  ao navegar pelo site. Entrar direto não fixa `direct`.
- Eventos: `envio_formulario`, `click_whatsapp` e `click_<nome>` (nome gravado
  no botão, no Sanity).
- `src/lib/tracking/` e `src/middleware.ts` são iguais em todos os projetos.
  Corrigiu um bug ali? Ele existe nos outros repos — avise o time.

## O que não mexer

| Arquivo                 | O que faz                                                 |
| ----------------------- | --------------------------------------------------------- |
| `src/lib/tracking/`     | descobre a origem do lead e manda para o GHL e o GTM      |
| `src/middleware.ts`     | guarda de onde a pessoa veio, mesmo que volte dias depois |
| `src/lib/env.ts`        | confere os IDs públicos do cliente no build               |
| `src/lib/segredos.ts`   | lê os tokens só no servidor                               |
| `boot.ts`               | valida segredos e serve com cache nos estáticos           |
| `src/pages/api/lead.ts` | recebe o formulário                                       |

Esses arquivos fazem o lead chegar no lugar certo. O sintoma de errar é
silencioso: o site continua funcionando e o lead some do relatório.

## Trabalhando com IA

`CLAUDE.md` é lido pela IA antes de escrever código. Ele define a estrutura, o
padrão de blocos e o que não pode ser tocado. `bun test` verifica as regras
principais (pastas proibidas, dependência nova, token vazando para o navegador,
conteúdo virando ilha, nome de evento alterado) — falhou, a mensagem diz o que
fazer.

Peça em termos de **visual e conteúdo** ("destaca o hero", "põe o formulário ao
lado do texto") e não de estrutura.

## Antes de entregar

```bash
bun run lint     # lint limpo?
bun run typecheck
bun test         # as regras continuam valendo?
bun run build    # compila? os IDs do cliente estão preenchidos?
bun run dev      # formulário envia? menu abre? a LP abre?
```

Se algum falhar, **não entrega**.

| Erro                                       | O que é                                                 |
| ------------------------------------------ | ------------------------------------------------------- |
| `Variaveis de ambiente invalidas` no build | falta um `PUBLIC_*` no `.env.local` ou no `--build-arg` |
| `Segredos ausentes` e o container para     | falta `SANITY_API_READ_TOKEN` (o GHL é opcional)        |
| `[GHL] desativado` no boot                 | faltam `GHL_TOKEN`/`GHL_LOCATION_ID`; o site funciona, o lead não vai ao CRM |
| tipo não existe depois de mudar schema     | faltou `bun run typegen`                                |
| `Cannot find module`                       | faltou `bun install`                                    |

## Deploy (Docker)

Produção é **sempre** a imagem gerada pelo `Dockerfile` — três estágios
(`deps`, `build`, `runner`), com `lint`, `typecheck`, `test` e `build` no build:
código com diagnóstico não gera imagem.

**Build × execução:**

- `PUBLIC_*` entram no **build** (`--build-arg` / Build Variable no Coolify):
  o Astro grava o valor no JavaScript. Trocou um ID? Redeploy, não restart.
  **Cada cliente tem a sua imagem.**
- Segredos (`GHL_TOKEN`, `SANITY_API_READ_TOKEN`) entram na **execução**, como
  variável de ambiente. Nunca como `--build-arg`: fica gravado na imagem.

Faltando um `PUBLIC_*` **obrigatório**, o build falha; faltando um segredo,
o container encerra na subida e diz qual. O `PUBLIC_GTM_ID` é a exceção: vazio,
o build passa e o site não injeta o container — o Studio mostra o item **Integrações**
avisando que nada está sendo medido. Healthcheck em `/api/health`, porta 3000.

**O `boot.ts` sobe o servidor por um proxy próprio.** Ele desliga o autostart do
`entry.mjs` e responde pelo `handler` dele, acrescentando o `Cache-Control` dos
estáticos de `public/` (`/fonts`, `/logo`, `/tracking.js`) — o adapter do Astro
só marca `/_astro/` como imutável e deixa o resto em `max-age=0`, o que o
PageSpeed acusa. A regra mora em `src/lib/estaticos.ts`.

O `runner` copia o `boot.ts` **e cada arquivo que ele importa**
(`segredos.ts`, `tracking/ghl-config.ts`, `estaticos.ts`). Import novo no boot
sem `COPY` correspondente mata o container com `Cannot find module`, e o build
não pega — por isso `test/infra.test.ts` confere a cadeia inteira contra o
`Dockerfile`.

No Coolify: GitHub App → branch `main` → **Dockerfile**, porta exposta `3000`,
domínio com HTTPS, as `PUBLIC_*` como **Build Variable**, e o CORS do Sanity
liberado depois do primeiro deploy.

## Referência rápida

```
src/pages/              rotas do site, sitemap, robots e /api
src/components/         peças do site                     ← sua parte
src/components/blocks/  visual de cada seção              ← sua parte
src/sanity/schemaTypes/ campos do Studio e blocos         ← sua parte
src/styles/globals.css  tokens da marca                   ← sua parte
src/sanity/queries.ts   toda query (rode typegen depois)
src/sanity/routes.ts    a URL de cada documento, num lugar só
src/lib/tracking/       medição                           ← não mexer
src/middleware.ts       origem do lead                    ← não mexer
boot.ts                 valida segredos, serve e aplica cache nos estáticos
src/lib/estaticos.ts    quais caminhos ganham Cache-Control longo
src/tracking.ts         listener de clique (vira public/tracking.js)
test/infra.test.ts      trava: boot × Dockerfile e cache dos estáticos
Dockerfile              imagem de produção
CLAUDE.md               regras para IA
docs/                   tracking, GoHighLevel e deploy
```
