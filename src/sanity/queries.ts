import { defineQuery } from "groq";

/**
 * Toda query do site. Mudou uma? `bun run typegen` regenera os tipos em
 * `src/sanity/types.ts` — o `loadQuery` passa a devolver o formato novo tipado.
 */

const LINK_FIELDS = /* groq */ `
  _key,
  label,
  linkType,
  external,
  anchor,
  eventName,
  "internal": internal->{ _type, "slug": slug.current, "parentSlug": parent->slug.current }`;

const LINK = /* groq */ `{${LINK_FIELDS}}`;

/** Link dentro de bloco: `element_type` do clique é do componente, não do editor. */
const SECOES_LINK = /* groq */ `{${LINK_FIELDS}}`;

/** Link de menu. O submenu só entra quando este item marca "Mostrar subpáginas". */
const NAV_LINK = /* groq */ `{${LINK_FIELDS},
  "subpages": select(
    showSubpages == true => *[
      _type == "page" && ^.linkType == "internal" && parent._ref == ^.internal._ref && defined(slug.current)
    ] | order(menuOrder asc, title asc) { _id, _type, title, "slug": slug.current, "parentSlug": parent->slug.current },
    []
  )
}`;

/**
 * O documento `form` como a página precisa (e SÓ como a página precisa).
 *
 * Sem `ghlFieldKey`: a key do campo no GoHighLevel é assunto do servidor, e o
 * que sai no HTML da página vai para o navegador de qualquer visitante.
 */
const FORMULARIO = /* groq */ `{ _id, title, description, successMessage, submitLabel, fields[]{ _key, label, placeholder, tipo, type, required, options, isBusinessName, halfWidth } }`;

/**
 * Toda seção carrega `touch` e `spacing` — é o que o componente lê para saber
 * o tom e o respiro. Bloco novo começa com os dois e a projeção dele logo
 * abaixo, no mesmo padrão.
 */
const CAMPOS_SECAO = /* groq */ `
  _key,
  _type,
  touch,
  spacing,
  anchorId,
  _type == "hero" => { eyebrow, heading, text, image, "cta": cta${SECOES_LINK} },
  _type == "textImage" => {
    eyebrow,
    heading,
    body,
    image,
    variant,
    imagePosition,
    "cta": cta${SECOES_LINK}
  },
  _type == "cardGrid" => { eyebrow, heading, text, items[]{ _key, title, text, image } },
  _type == "featureGrid" => { eyebrow, heading, text, items[]{ _key, icon, title, text } },
  _type == "cta" => { eyebrow, heading, text, image, buttons[]${SECOES_LINK} },
  _type == "gallery" => { eyebrow, heading, text, images[]{ _key, asset, hotspot, crop, alt }, initialCount, moreLabel },
  _type == "logoCloud" => { eyebrow, heading, logos[]{ _key, name, url, image } },
  _type == "testimonials" => { eyebrow, heading, items[]{ _key, quote, author, image } },
  // O bloco só escolhe o documento; a definição (com os ids do GHL) vem dele.
  _type == "formSection" => {
    eyebrow,
    heading,
    text,
    image,
    imageHeading,
    imageText,
    "form": form->${FORMULARIO}
  },
  // Os dados de contato são de Configurações do site: mudam num lugar só.
  _type == "contactInfo" => {
    eyebrow,
    heading,
    text,
    showMap,
    mapLabel,
    "contato": *[_type == "settings" && _id == "settings"][0]{
      phone,
      email,
      address,
      socialLinks[]{ _key, network, url }
    }
  }
`;

const SECOES = /* groq */ `sections[]{ ${CAMPOS_SECAO} }`;

export const SETTINGS_QUERY =
	defineQuery(`*[_type == "settings" && _id == "settings"][0]{
  		siteName,
  		logo,
  		logoLight,
  		phone,
  email,
  whatsapp,
  address,
  socialLinks[]{ _key, network, url },
  seo,
  notFoundTitle,
  notFoundText
}`);

export const HEADER_QUERY =
	defineQuery(`*[_type == "header" && _id == "header"][0]{
  "navigation": navigation[]${NAV_LINK},
  "cta": cta${LINK}
}`);

export const FOOTER_QUERY =
	defineQuery(`*[_type == "footer" && _id == "footer"][0]{
  text,
  "navigation": navigation[]${NAV_LINK},
  copyright,
  credit
}`);

export const HOME_QUERY = defineQuery(`*[_type == "home" && _id == "home"][0]{
  _id,
  _type,
  title,
  ${SECOES},
  seo
}`);

const PAGE = /* groq */ `{
  _id,
  _type,
  title,
  "slug": slug.current,
  "parentSlug": parent->slug.current,
  ${SECOES},
  seo
}`;

/** Só página de primeiro nível: a subpágina não responde fora do endereço da mãe. */
export const PAGE_QUERY = defineQuery(
	`*[_type == "page" && slug.current == $slug && !defined(parent)][0]${PAGE}`,
);

export const SUBPAGE_QUERY = defineQuery(
	`*[_type == "page" && slug.current == $subpage && parent->slug.current == $slug][0]${PAGE}`,
);

/** Landing page: mesmo page builder, em `/lp/<slug>`. */
export const LP_QUERY =
	defineQuery(`*[_type == "lp" && slug.current == $slug][0]{
  _id,
  _type,
  title,
  "slug": slug.current,
  showHeader,
  showFooter,
  ${SECOES},
  seo
}`);

/** Tudo que é publicado e não está marcado "não indexar" no SEO do documento. */
export const SITEMAP_QUERY = defineQuery(`{
  "singletons": *[_type == "home" && _id == "home" && seo.noIndex != true]{ _type, _updatedAt },
  "documents": *[
    _type in ["page", "lp"] && defined(slug.current) && seo.noIndex != true
  ]{ _type, _updatedAt, "slug": slug.current, "parentSlug": parent->slug.current }
}`);
