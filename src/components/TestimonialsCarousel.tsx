import { useState } from "react";

/**
 * O carrossel de depoimentos: a única parte do bloco que tem estado.
 *
 * Recebe só dados já resolvidos pelo servidor (texto e atributos da `<img>`):
 * nada do Sanity, nenhum token. Todos os depoimentos saem no HTML — o ativo
 * visível, os outros com `hidden` — para o texto existir antes (e sem) o
 * JavaScript.
 */

export type SlideDeDepoimento = {
	quote: string;
	author: string;
	image: {
		src: string;
		srcset?: string;
		sizes: string;
		width: number;
		height?: number;
		alt: string;
	} | null;
};

type Props = {
	slides: SlideDeDepoimento[];
	titulo?: string | null;
};

export function TestimonialsCarousel({ slides, titulo }: Props) {
	const [ativo, setAtivo] = useState(0);
	const total = slides.length;
	if (total === 0) return null;

	const ir = (indice: number) => setAtivo((indice + total) % total);

	return (
		<div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
			<div className="mx-auto w-full max-w-sm">
				{slides.map((slide, i) => (
					<div
						key={slide.author}
						hidden={i !== ativo}
						className="aspect-square overflow-hidden rounded-full border-[12px] border-background bg-secondary shadow-xl"
					>
						{slide.image && (
							<img
								src={slide.image.src}
								srcSet={slide.image.srcset}
								sizes={slide.image.sizes}
								width={slide.image.width}
								height={slide.image.height}
								alt={slide.image.alt}
								loading="lazy"
								decoding="async"
								className="h-full w-full object-cover"
							/>
						)}
					</div>
				))}
			</div>

			<div>
				{titulo && <h2 className="text-h2">{titulo}</h2>}
				<div className={titulo ? "mt-8" : ""}>
					{slides.map((slide, i) => (
						<figure
							key={slide.author}
							hidden={i !== ativo}
							aria-hidden={i !== ativo}
							className="m-0"
						>
							<span
								aria-hidden="true"
								className="font-serif text-6xl leading-none text-accent/60 italic"
							>
								“
							</span>
							<blockquote className="m-0 font-serif text-xl leading-relaxed text-muted-foreground italic md:text-2xl md:leading-[1.7]">
								{slide.quote}
							</blockquote>
							<figcaption className="mt-8 flex items-center gap-4 text-sm font-semibold tracking-[0.08em] uppercase">
								<span aria-hidden="true" className="h-px w-8 bg-foreground/40" />
								{slide.author}
							</figcaption>
						</figure>
					))}
				</div>

				{total > 1 && (
					<div className="mt-10 flex items-center gap-4">
						<button
							type="button"
							onClick={() => ir(ativo - 1)}
							aria-label="Depoimento anterior"
							className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-accent"
						>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
								<path d="m15 18-6-6 6-6" />
							</svg>
						</button>
						<div className="flex items-center gap-2">
							{slides.map((slide, i) => (
								<button
									key={slide.author}
									type="button"
									onClick={() => ir(i)}
									aria-label={`Ver depoimento de ${slide.author}`}
									aria-current={i === ativo}
									className={`h-2.5 rounded-full transition-all ${i === ativo ? "w-6 bg-accent" : "w-2.5 bg-border"}`}
								/>
							))}
						</div>
						<button
							type="button"
							onClick={() => ir(ativo + 1)}
							aria-label="Próximo depoimento"
							className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-accent"
						>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
								<path d="m9 18 6-6-6-6" />
							</svg>
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
