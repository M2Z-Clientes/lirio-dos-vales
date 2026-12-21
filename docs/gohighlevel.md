# GoHighLevel — envio do lead

## A integração é opcional

O GoHighLevel **não é pré-requisito** para o site rodar. O template sobe sem
`GHL_TOKEN` e sem `GHL_LOCATION_ID`, e tudo o que não depende do CRM continua
funcionando:

| Com o GHL ligado                  | Sem os segredos                                        |
| --------------------------------- | ------------------------------------------------------ |
| Site, Studio, GA4, formulário     | iguais — nada muda para o visitante                    |
| Lead enviado ao CRM               | lead **validado e registrado no log**, sem envio       |
| Contato/oportunidade criados      | nada é criado                                          |
| Campos do GHL editáveis no Studio | campos visíveis, em **somente leitura**, com um aviso  |

### Como ligar e desligar

A integração está **ligada** quando `GHL_TOKEN` **e** `GHL_LOCATION_ID` estão
preenchidos. Falta um dos dois? Ela fica desligada: com só um id a API
falharia em toda requisição, e um erro por lead é pior que assumir que o CRM
não está configurado.

É lido em **execução**, nunca no build: preencher o `.env` e reiniciar o
container já liga a integração, sem rebuild.

### O que o operador vê

**No boot:**

```
[GHL] ligado · contatos e atribuição serão enviados
```

```
[GHL] desativado · faltam GHL_TOKEN e GHL_LOCATION_ID; o lead é validado e registrado no log, mas não vai ao CRM
```

**No log de cada lead** (`/api/lead`):

```
[lead] recebido · form-contato · destino log do servidor (GHL desligado) · customFields [...]
[GHL] desligado: lead validado e registrado no log, sem envio ao CRM
```

**No Studio (`/studio`):** o item **Integrações**, no fim do menu lateral,
abre uma página com o estado das duas integrações — o que está desligado, o que
isso causa no site e **como resolver**, com a variável a preencher:

- **GoHighLevel não configurado** — o lead não vai ao CRM (segredo de execução).
- **Google Tag Manager não configurado** — nenhum evento é medido (ID do build).

Quando tudo está configurado, a página diz isso em vez de sumir — o editor não
fica na dúvida se o item está quebrado.

> A página é `src/sanity/PaginaDeIntegracoes.tsx`, registrada em
> `src/sanity/structure.ts` com `S.component()`. É um **item de menu**, e não um
> aviso na barra: nas tentativas anteriores (faixa acima do Studio, badges sobre
> os botões, ícone no canto) o aviso cobria botões ou sumia. Item de menu não
> flutua, não depende de `z-index` nem de `overflow`. Busca o estado em
> `/api/integracoes` ao abrir — o bundle do Studio não vê segredo nem o
> `PUBLIC_GTM_ID` do build.
>
> **Não tente publicar isso como `script` na página `/studio`:** o
> `@sanity/astro` injeta a própria rota `/studio/[...params]` e, em `bun dev`,
> ela **vence** uma página nossa do mesmo caminho. O script simplesmente não
> aparece e a página mostra "tudo configurado" — foi o bug que motivou o
> endpoint.

No documento de formulário, os campos **Key do campo no GoHighLevel** e
**Pipeline do GoHighLevel** ficam em somente leitura, com o motivo. Nada é
escondido: esconder faria o editor achar que o dado existe no conteúdo e sumiu
da tela.

### Por que o GTM pode faltar sem quebrar o build

O ID do GTM entra no HTML no **build**. Vazio, o site não injeta o snippet (nada
de `id=undefined` em toda página) e o build segue: a medição é importante, mas
não é o que faz o site existir. O aviso no Studio é o que impede a entrega sem
medição passar batido.

### O que continua obrigatório

- `SANITY_API_READ_TOKEN`: sem ele o container não sobe. Sem conteúdo não há
  site, e um site vazio parecendo saudável é pior que um container parado.
- `PUBLIC_SANITY_PROJECT_ID`/`PUBLIC_SANITY_DATASET`: obrigatórios no **build**
  (e no `dev`): sem projeto não há conteúdo.
- `PUBLIC_SITE_URL` e `PUBLIC_GTM_ID` são **opcionais**: vazio, o build passa. Sem
  a URL, sitemap/robots/canonical usam o host da requisição; sem o GTM, o site
  não injeta o container e o item **Integrações** do Studio avisa.
- O **Meta Pixel não tem variável própria**: ele é configurado na ferramenta
  **Container GTM** do Studio, junto com GA4 e Google Ads, e vai dentro do
  container importado.

O formulário também continua exigindo um campo de e-mail ou telefone: é por ele
que o contato seria identificado no CRM, e a regra vale para que o formulário
já esteja certo quando o GHL for ligado.

## Por que o Studio não esconde os campos

A primeira ideia era remover os campos do GHL do schema quando não houvesse
segredo. Foi descartada porque:

1. **O schema é do build, o segredo é da execução.** O Studio é empacotado na
   imagem; decidir o schema por um segredo faria o CRM mudar o CMS sem deploy.
2. **Conteúdo já salvo não desaparece.** Um `pipelineId` gravado antes continua
   no dataset; um campo oculto simplesmente fica sem como ser editado.
3. **Falha silenciosa.** O editor criaria o formulário normalmente e o lead
   não iria a lugar nenhum, sem entender o motivo.

Mostrar + somente leitura + aviso entrega a mesma economia de tela sem nenhum
desses três problemas.

## Envio do lead

O lead vai sempre por `/api/lead` (o navegador nunca fala com o GHL). O token é
o Private Integration Token (PIT) da sub-account, com os escopos
`contacts.write` e `opportunities.write`. Toda chamada leva `Version: v3`; sem o
header a API responde 401.

`GHL_TOKEN`, `GHL_LOCATION_ID`, `GHL_PIPELINE_ID` e `GHL_PIPELINE_STAGE_ID` são
por cliente e mudam sem código: entram como variável de ambiente do container e
são lidos em runtime por `src/lib/segredos.ts`. Os dois primeiros ligam a
integração; sem eles ela fica desligada (ver acima).

## Oportunidade é opcional

O lead sempre vira **contato**. A **oportunidade** só é aberta quando existe um
funil para colocá-la:

| De onde vem o pipeline              | Quando vale                      |
| ----------------------------------- | -------------------------------- |
| Campo **Pipeline** do formulário    | Sempre que preenchido (vence)    |
| `GHL_PIPELINE_ID` do container      | Quando o formulário não escolhe  |
| Nenhum dos dois                     | **Só contato**, sem oportunidade |

`GHL_PIPELINE_ID` **não é obrigatório** e o container sobe sem ele. Sem funil em
lugar nenhum, `/opportunities/` não é chamado e o log registra
`sem pipeline, nenhuma oportunidade criada`.

## Campos personalizados

Cada campo do formulário aponta para um campo personalizado do GoHighLevel pela
**key**, definida no próprio campo no Studio (`ghlFieldKey`). A key é a mesma em
qualquer sub-account; o id do campo muda a cada location.

Não existe variável de ambiente para o destino de um campo comum: ele mora no
formulário. Crie o campo no painel antes (Settings → Custom Fields) e copie a
**key**.

### Campos básicos do contato

O campo do formulário começa pela escolha **Tipo**: `Nome`, `E-mail`,
`Telefone`, `Empresa` ou **Campo personalizado**. Escolhido um dos quatro
primeiros, o valor vai para o campo **nativo** do contato e a key deixa de ser
necessária — e o campo de key some da tela.

- O primeiro e-mail/telefone vira o nativo; um segundo só chega ao CRM se tiver
  `ghlFieldKey` (o que exige trocar o tipo para **Campo personalizado**).
- `Empresa` cria o registro em `businesses` e vai no `companyName`.
- O tipo manda no input da tela: `Telefone` vira `<input type="tel">`,
  `E-mail` vira `email`, mesmo que o campo **Tipo do campo na tela** tenha
  ficado no padrão.
- Formulários publicados antes dessa escolha continuam valendo: o servidor cai
  para o toggle antigo `isBusinessName` e para os tipos de input (`email`/`tel`).

### Lista de opções

O tipo do campo na tela aceita **Lista de opções** (`select`). As opções vão no
campo **Opções da lista**, uma por linha.

- A primeira opção desenhada é sempre “Selecione”, com `value=""` — convite, não
  escolha.
- Lista com menos de duas opções **some da tela** em vez de virar um `<select>`
  impossível de preencher.
- O servidor recusa valor fora das opções (`Opção inválida`): quem mexer no HTML
  pelo DevTools não injeta resposta no CRM.

### Keys padrão (opcionais, em runtime)

Duas keys podem ser definidas por variável de ambiente do container. São só
fallback: o `ghlFieldKey` do Studio manda.

| Variável      | Usada quando                        |
| ------------- | ----------------------------------- |
| `GHL_CF_FORM` | `form_name` no contato/oportunidade |
| `GHL_CF_MSG`  | campo de mensagem/comentário        |

O `GHL_CF_FORM` é o que permite cruzar o relatório do GHL com o GA4: o mesmo
valor vai para o parâmetro `form_name` do dataLayer. Ele é aplicado em
`mapear-lead.ts` pela conta (`cfForm`), não por campo.

São lidas em **execução** (`Bun.env`), não no build: trocar exige restart, não
rebuild. No boot, o processo loga apenas **quais** estão preenchidas, nunca os
valores.

A **origem** (taxonomia `meta.cpc`) não usa key: vai no campo nativo `source` do
contato. A página de entrada vai no campo fixo `origem` (ver acima).

### Keys fixas do template (sempre enviadas)

Três campos personalizados do contato **não vêm do formulário**: são fixos do
template, iguais em todo cliente, e vão em **todo** lead que chega ao CRM.

| Key           | Valor                                                          | Vem de            |
| ------------- | -------------------------------------------------------------- | ----------------- |
| `utm_term`    | `utm_term` da campanha                                         | **primeiro toque** |
| `utm_content` | `utm_content` da campanha                                      | **primeiro toque** |
| `origem`      | página de entrada, só o caminho — ex.: `/lp/motin`              | **primeiro toque** |
| `id_envio`    | ISO 8601 em UTC, carimbo do servidor no momento do envio        | relógio do servidor |

Crie esses quatro campos em **Settings → Custom Fields** de cada sub-account,
com essas keys. A API ignora key inexistente **sem erro** e o valor some do
relatório em silêncio; o log do container avisa (`custom field nao gravado`).

- **`utm_term` / `utm_content`** carregam o valor da UTM, sem o prefixo. Visita
  sem UTM simplesmente não traz o campo.
- **`origem`** é a **página de entrada** da primeira visita com atribuição,
  sem domínio e sem query (`/lp/motin`). Não é a taxonomia de canal (`meta.cpc`)
  — essa continua no `source`, que é nativo.
- Todos saem do **primeiro toque** (o primeiro acesso com UTM ou referrer),
  e não do último: é a campanha que trouxe a pessoa. A atribuição de último
  toque continua em `lastAttributionSource`.
- Campo sem valor **não é enviado**: não vai string vazia para o CRM.
- Se o editor apontar um campo do formulário para uma dessas keys, o valor que o
  **visitante digitou vence** (o GHL aplica o último valor da mesma key, e os
  campos fixos vão antes).

Estes campos são **além** do formato nativo: as UTMs continuam em
`attributionSource` / `lastAttributionSource`, e o recuo otimista (abaixo) não
atinge o `customFields` — se a conta recusar o objeto nativo, os campos fixos
seguem no contato.

## Empresa do lead (opcional)

A empresa **não é obrigatória**. O campo só existe se o editor adicionar um
campo com o tipo `Empresa` (nos formulários antigos, o toggle **É a empresa do
lead**) e escolher se é obrigatório como qualquer outro campo.

**Sem campo de empresa, o lead é enviado igual.** O contato é criado pelo
upsert normal (dedupe por e-mail ou telefone) e a oportunidade entra na
pipeline; o que não acontece é a chamada a `POST /businesses/` e o
`companyName`. Ou seja: a empresa enriquece o contato, não é pré-requisito
dele.

Quando o campo existe e vem preenchido:

- Não pede key de campo personalizado: não passa por `customFields`, vira o
  nativo `companyName` do contato.
- A empresa é criada **uma vez por conta**: antes, o código lista as existentes
  (`GET /businesses/`) e compara o nome sem caixa e sem espaço.
- O `businessId` **não vai no corpo do contato**: a API responde 422
  (`property businessId should not exist`) sempre. Quem mostra a empresa no
  contato é o `companyName`; o registro em `/businesses/` existe de qualquer
  forma.
- As duas rotas de empresa **exigem barra final** (`/businesses/`). Sem ela a API
  responde **404**, não 401.
- Falha ao criar empresa **não** derruba o lead: contato e oportunidade seguem.

O tipo é a fonte: o rótulo pode ser trocado (“Razão social”, “Sua marca”) sem
perder o destino. Só quando não há tipo nem toggle é que o servidor procura pelo
nome do input: `Empresa`, `Nome da empresa`, `Razão social` e `Company` contam.

> A API não documenta vínculo entre contato e empresa. O que liga os dois é o
> **nome**: renomear a empresa no GHL faz o próximo lead criar outra.

## Origem da oportunidade

A oportunidade leva o **mesmo `source` do contato**. O campo não aparece
documentado no corpo da oportunidade (só na resposta), então vai no melhor
esforço, como os campos nativos de atribuição.

## Diagnóstico

`GHL_LOG=1` mostra no terminal o corpo enviado e a resposta, inclusive se o campo
nativo de atribuição voltou preenchido. É ligado sozinho em `bun dev`; em
produção fica desligado porque o log carrega e-mail e telefone do lead.

A taxonomia de origem (`meta.cpc`, `google.cpc`, …) e o comportamento de
first-touch / last-touch estão em `docs/tracking.md`.
