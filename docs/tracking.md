# Tagueamento e origem do lead

Contrato fixo. Os nomes são os mesmos em todos os projetos da agência — no GTM
cada evento é um acionador de evento personalizado com tag nativa "Evento do
GA4", e lá a conversão é marcada como evento principal. Renomear um evento
quebra a tag de **todos** os clientes e corta o histórico do GA4.

## Eventos

| Evento             | Quando                                          | Parâmetros                                                                            |
| ------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| `envio_formulario` | form validado e enviado **com sucesso**         | `form_name`, `event_category`, `event_label`, `element_type`, `event_id`, `user_data` |
| `click_whatsapp`   | o WhatsApp de fato abre (wa.me)                 | `event_category`, `element_type`                                                      |
| `click_*`          | clique num botão de destaque que não é WhatsApp | `event_category`, `event_label`, `element_type`                                       |

Todo evento sai com `area` (primeiro trecho do caminho, `home` na raiz),
`page_path` e `page_location`. Na LP, `area` é `lp`. O
`gtm-container-base.json` lê esses nomes: renomear um faz ele chegar **vazio**
no GA4 de todo cliente, sem erro.

### `element_type`

É do componente, não do editor:

- WhatsApp: `whatsapp_hero`, `whatsapp_menu`, `whatsapp_rodape`,
  `whatsapp_flutuante`, `whatsapp_link`.
- Botão (`LUGARES_BOTAO` em `src/lib/tracking/evento.ts`): `hero`, `header`,
  `secao` (`secao` é o botão que vem de um bloco do page builder).

Menu, rodapé e redes sociais não disparam evento de botão. Botão flutuante de
WhatsApp que só leva a outra página **não é evento** — não se cataloga.

### Nome do botão (`click_*`)

O editor grava o nome inteiro no campo **Nome do evento** (`click_orcamento`). A
validação está em `src/lib/tracking/evento.ts`: começa com `click_`, só letras
minúsculas, números e `_`, no máximo 40 caracteres, e não pode ser
`click_whatsapp`. O texto visível do botão pode mudar à vontade; o nome não.

Botão novo não é evento novo: é outro `click_*` no Sanity, e o acionador
`CE - click_botao` (regex `^click_.+`) do container já cobre. A tag
`GA4 - Click Botao` tem o acionador do WhatsApp como exceção, para o mesmo clique
não sair duas vezes. O nome do evento na tag é `{{Event}}`.

## Regras de implementação

- **O dev nunca escreve `dataLayer.push`.** Usa `trackFormSubmit` /
  `trackWhatsAppDirect` / `trackClick` de `src/lib/tracking/datalayer.ts`, e
  passa e-mail e telefone por `userDataDe` (telefone em `+55` — cru, ele cruza
  pior no Google e no Meta). `trackClick` só aceita nome aprovado por
  `eventoDeBotaoValido`.
- **Nenhuma tag HTML personalizada no GTM**, em nenhum cliente. Acionador de
  evento personalizado + tag nativa "Evento do GA4".
- Disparar só **após** o servidor confirmar o envio. Clique no botão não é
  conversão; envio aceito é.
- Conversão de formulário: **uma vez por visitante, por `form_name`**. Vários
  formulários no site (contato, orçamento, newsletter) são conversões próprias —
  o nome nunca se repete, nem entre site e LP.
- `event_id` vai no campo **Event ID** da tag do Pixel e no **ID da transação**
  da conversão do Google Ads. O Pixel é carregado pelo GTM — não há código de
  Meta aqui.
- **Não existe Conversions API**: nenhum `fetch` para `graph.facebook.com`,
  nenhum token do Meta no servidor. No modelo do Meta no GTM, a opção
  "Meta-enabled Conversions API" fica **desligada**.
- Retestar a conversão: entrar pelo **Preview do GTM** (ou `?mode=debug`) — sem
  isso, o segundo envio do mesmo navegador não dispara, de propósito.
- O listener é **um só para o site inteiro** (`components/TrackClicks.ts`,
  registrado no `<script>` do `Layout`). O componente emite `data-whatsapp` ou
  `data-track-event` + `data-track-type` no HTML e nada mais.

Evento de conversão novo entra aqui e em `datalayer.ts` — nunca solto num
componente.

## Container GTM

O container não se edita à mão. `bun run gtm` regrava `gtm-container-base.json`
a partir de `src/lib/tracking/gtm-container.ts`. No Studio, a ferramenta
**Container GTM** baixa o mesmo JSON com os IDs daquele cliente (GA4, Google
Ads ID, Ads Label, Meta Pixel). Campo em branco sai como `PREENCHER`.

## Origem do lead — taxonomia fixa

O canal vai só no `source` do contato (campo nativo do GHL). As UTMs e a página
de entrada vão ao CRM por **dois** caminhos que se somam:

- **campo nativo** de atribuição (`attributionSource` / `lastAttributionSource`);
- **campos fixos do template** no `customFields`: `utm_term`, `utm_content` e
  `origem` (página de entrada, ex.: `/lp/motin`). Ver `docs/gohighlevel.md`.

Os campos fixos saem do **primeiro toque**; os dois objetos nativos guardam os
dois toques.

| `source`       | Quando                                                                |
| -------------- | --------------------------------------------------------------------- |
| `meta.cpc`     | anúncio Meta — utm paga de meta/instagram, **ou `fbclid`**            |
| `google.cpc`   | anúncio Google — utm paga de google, **ou `gclid`/`wbraid`/`gbraid`** |
| `meta.organic` | post orgânico — referrer do facebook/instagram, sem clique pago       |
| `organic`      | busca orgânica e qualquer referral externo                            |
| `direct`       | sem referrer                                                          |

Mídia paga de outro canal segue o padrão: `tiktok.cpc`, `linkedin.cpc`. Lead
pago caindo em `organic` é o erro mais caro do relatório — por isso o clique pago
é detectado por click id mesmo sem UTM nenhuma.

Quem decide é `classify()` em `src/lib/tracking/attribution.ts`, uma função só,
com teste. **Não escrever uma segunda cascata de origem em lugar nenhum.**

A navegação dentro do site não reclassifica a visita (referrer interno mantém a
origem). O `middleware.ts` grava first-touch e last-touch em cookie HTTP em toda
rota, exceto `/api` e `/studio` — a LP incluída.

**O first-touch só nasce de visita com atribuição**: UTM, clique pago ou
referrer externo. Entrar direto no site não grava `direct` no first-touch — se
gravasse, quem conheceu o site hoje sem link e amanhã chegou por campanha teria
`origem` vazia para sempre. O último toque é sempre o acesso mais recente que
não seja `direct`. É esse par que `acceptLead` lê e manda ao CRM.

> Persistência é **cookie HTTP de 90 dias** (`cat_attr`, `cat_attr_last`), não
> `localStorage`: o envio ao GHL acontece no servidor, que não enxerga o
> `localStorage` do navegador. E o Safari corta cookie escrito por JS em 7 dias,
> e bloqueia `localStorage` em modo restrito — o cookie HTTP via middleware é o
> que sobrevive à navegação e chega até o formulário.

`form`: a key de campo personalizado de cada campo vem do próprio campo no
Studio (`ghlFieldKey`). Campo sem key aparece na tela mas o valor não chega ao
CRM — a API ignora key inexistente, sem erro.

**O CRM é opcional.** Sem `GHL_TOKEN` e `GHL_LOCATION_ID` o site, o GA4 e o
formulário seguem funcionando: a visita é classificada e registrada normalmente
(é dela que saem os eventos do GA4), mas o lead **não é enviado ao GoHighLevel**
— fica no log do servidor. Detalhes em `docs/gohighlevel.md`.

## Atribuição no contato

Toda a atribuição da visita vai no objeto nativo,
`attributionSource` / `lastAttributionSource`, com `utmSource`, `utmMedium`,
`utmContent`, `campaign`, `gclid`, `fbclid` e `url`. Primeiro e último toque são
campos diferentes — por isso `acceptLead` passa os dois.

Os campos nativos **não são documentados como entrada** (só na resposta). O envio
é otimista: se a conta recusar com 400/422, o upsert é refeito sem os dois
objetos nativos, para o lead não se perder.

Para conferir na conta do cliente: `GHL_LOG=1` (ligado sozinho em `bun dev`)
mostra o corpo enviado e, na resposta, `AtribuicaoVoltou` / `UltimoToqueVoltou`.
`null` significa que a conta não guardou o campo nativo.

`utm_source` **não** é substituído por `channel`: `channel` é a taxonomia da
agência (`meta.cpc`), a UTM é o que o cliente escreveu (`utm_source=fb_ads_black`).
Os dois somam.

## Testando de verdade

Localhost não basta: precisa do domínio real, depois do deploy.

1. Deploy da imagem.
2. Entra com `?utm_source=facebook&utm_medium=cpc`.
3. Navega pelo menu, depois abre uma LP e envia o formulário.
4. Confere: **GHL** (contato, oportunidade, origem `meta.cpc`), **Meta Events
   Manager → Test Events** (evento `Lead`) e **GA4 → DebugView**
   (`envio_formulario` com `area`).

A navegação interna não pode trocar a origem: o lead continua `meta.cpc` depois
de passar por `/sobre`, `/contato` e pela LP. Chegou nos três? Pode entregar.

## Erros comuns

| Erro                                       | O que é                                                 |
| ------------------------------------------ | ------------------------------------------------------- |
| `Variaveis de ambiente invalidas` no build | falta um `PUBLIC_*` obrigatório ou um valor fora do formato no `.env.local` / `--build-arg` |
| item "Integrações" no Studio com GTM desligado | `PUBLIC_GTM_ID` vazio — nada é medido; preencha e gere build novo |
| `Segredos ausentes` e o container para     | falta `SANITY_API_READ_TOKEN` (o GHL é opcional)         |
| `[GHL] desativado` no boot ou no log       | faltam `GHL_TOKEN`/`GHL_LOCATION_ID` — o lead não vai ao CRM |
| evento chega vazio no GA4                  | nome de evento ou parâmetro renomeado                   |
| valor não aparece no GHL                   | key de campo inexistente (a API ignora, sem erro)       |
| tipo não existe depois de mudar schema     | faltou `bun run typegen`                                |
| `Cannot find module`                       | faltou `bun install`                                    |
