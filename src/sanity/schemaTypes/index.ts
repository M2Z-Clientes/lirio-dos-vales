import { cardGrid } from "./blocks/cardGrid";
import { contactInfo } from "./blocks/contactInfo";
import { cta } from "./blocks/cta";
import { featureGrid } from "./blocks/featureGrid";
import { form, formSection } from "./blocks/form";
import { gallery } from "./blocks/gallery";
import { hero } from "./blocks/hero";
import { logoCloud } from "./blocks/logoCloud";
import { pageBuilder } from "./blocks/pageBuilder";
import { testimonials } from "./blocks/testimonials";
import { textImage } from "./blocks/textImage";
import { footer } from "./documents/footer";
import { header } from "./documents/header";
import { home } from "./documents/home";
import { lp } from "./documents/lp";
import { page } from "./documents/page";
import { settings } from "./documents/settings";
import { formField } from "./objects/formField";
import { link } from "./objects/link";
import { richText } from "./objects/richText";
import { seo } from "./objects/seo";

/** Todo tipo do Studio. Tipo fora desta lista não existe para o Sanity. */
export const schemaTypes = [
	// documentos únicos
	settings,
	header,
	footer,
	home,
	// coleções
	page,
	lp,
	form,
	// objetos
	seo,
	link,
	richText,
	formField,
	// seções
	pageBuilder,
	hero,
	textImage,
	cardGrid,
	featureGrid,
	cta,
	gallery,
	logoCloud,
	testimonials,
	formSection,
	contactInfo,
];

/**
 * Documentos que existem uma vez só, com `_id` igual ao nome do tipo.
 * A estrutura do Studio abre direto no documento, e eles somem do botão
 * "criar" e das ações de duplicar e apagar.
 */
export const SINGLETONS = new Set<string>([
	settings.name,
	header.name,
	footer.name,
	home.name,
]);
