/**
 * Tom e respiro de uma seção, a partir da escolha do editor.
 *
 * `touch` é um token ("default" | "surface" | "primary"), não uma cor. Quem
 * traduz token em classe é esta função — componente que inventa cor por conta
 * própria fica fora do brandbook na primeira troca de tema.
 */

/**
 * Tom e respiro de uma seção, a partir da escolha do editor.
 *
 * `touch` é um token ("default" | "surface" | "primary"), não uma cor. Quem
 * traduz token em classe é esta função — componente que inventa cor por conta
 * própria fica fora do design system na primeira troca de tema.
 */

/**
 * Os blocos que precisam de JavaScript no navegador.
 *
 * A lista é curta de propósito: só entra quem tem **estado** — formulário, grade
 * com filtro e fila automática. Todo o resto sai no HTML do servidor e não custa
 * React. Bloco novo só entra aqui se realmente precisar; ver o `PageBuilder.astro`.
 */
export const BLOCOS_INTERATIVOS = [
	"heroForm",
	"pictureCardGrid",
	"testimonials",
] as const;

export type BlocoInterativo = (typeof BLOCOS_INTERATIVOS)[number];

export function ehBlocoInterativo(tipo: string): tipo is BlocoInterativo {
	return (BLOCOS_INTERATIVOS as readonly string[]).includes(tipo);
}

export const TONS = [
	"default",
	"surface",
	"primary",
	"secondary",
	"accent",
] as const;
export type Tom = (typeof TONS)[number];

export const ESPACAMENTOS = ["sm", "md", "lg"] as const;
export type Espacamento = (typeof ESPACAMENTOS)[number];

const COR: Record<Tom, string> = {
	default: "text-foreground",
	surface: "bg-surface text-surface-foreground",
	primary: "bg-primary text-primary-foreground",
	secondary: "bg-secondary text-secondary-foreground",
	accent: "bg-accent text-accent-foreground",
};

const ESPACO: Record<Espacamento, string> = {
	sm: "py-10",
	md: "py-16",
	lg: "py-24",
};

export function tomDaSecao(touch?: string | null): Tom {
	return TONS.find((valor) => valor === touch) ?? "default";
}

/** Só a cor do tom (fundo e texto), sem respiro: para a seção de tela cheia. */
export function corDaSecao(touch?: string | null) {
	return COR[tomDaSecao(touch)];
}

/** Classes do contêiner: tom, texto e respiro. */
export function secao({
	touch,
	spacing,
}: {
	touch?: string | null;
	spacing?: string | null;
}) {
	const respiro = ESPACAMENTOS.find((valor) => valor === spacing) ?? "md";
	return `${COR[tomDaSecao(touch)]} ${ESPACO[respiro]}`;
}

/**
 * O tom também vai como atributo, não só como classe.
 *
 * O CSS de destaque escurece a cor de apoio sobre fundo claro (o dourado da
 * marca some no branco), e `[data-touch="surface"]` é como ele sabe onde está.
 * Sem isso, a única saída seria um className por bloco — o que o design system
 * justamente evita.
 */
export function atributosDaSecao(touch?: string | null) {
	return { "data-touch": tomDaSecao(touch) };
}

/** Largura útil do site, tirada do design system. */
export const CONTEUDO = "mx-auto w-full max-w-site px-4";

/** Texto de apoio: cor secundária no papel, opacidade nas cores da marca. */
export function textoSuave(touch?: string | null) {
	return tomDaSecao(touch) === "default"
		? "text-muted-foreground"
		: "opacity-80";
}
