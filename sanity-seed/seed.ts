/**
 * Seed do Recanto Lírio dos Vales: recria no Sanity o conteúdo do site
 * https://recantoliriodosvales.com/ (7 páginas, cabeçalho, rodapé, configurações
 * e os dois formulários), com as imagens originais enviadas como assets.
 *
 *   bun sanity-seed/seed.ts          grava no dataset (recusa se já houver conteúdo)
 *   bun sanity-seed/seed.ts --dry    só mostra o que gravaria, sem enviar nada
 *   bun sanity-seed/seed.ts --force  sobrescreve os documentos com o mesmo _id
 *
 * As fotos são as que o cliente mandou (pasta "02 - MATERIAIS DO CLIENTE"),
 * escolhidas para combinar com o texto de cada seção e otimizadas em WebP em
 * `sanity-seed/fotos/`. O texto alternativo de cada uma está aqui; o editor
 * troca qualquer foto no Studio.
 *
 * Usa `SANITY_API_READ_TOKEN` (precisa de permissão de escrita) e os ids do
 * projeto de `.env.local`. O token fica só neste processo de servidor — nada
 * daqui vai para o navegador nem para o build.
 *
 * Os ids dos documentos são fixos (`page-quem-somos`, `form-contato`…): rodar de
 * novo com `--force` recria igual, sem duplicar. Sem `--force`, o script para se
 * achar `home`, `page` ou `form` no dataset — é conteúdo de editor.
 */
import { createClient } from "@sanity/client";

const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");

const projectId = Bun.env.PUBLIC_SANITY_PROJECT_ID;
const dataset = Bun.env.PUBLIC_SANITY_DATASET;
const token = Bun.env.SANITY_API_READ_TOKEN;
if (!projectId || !dataset || !token) {
	console.error("Faltam PUBLIC_SANITY_PROJECT_ID, PUBLIC_SANITY_DATASET ou SANITY_API_READ_TOKEN.");
	process.exit(1);
}

const client = createClient({
	projectId,
	dataset,
	apiVersion: "2025-01-01",
	token,
	useCdn: false,
});

// ---------------------------------------------------------------------------
// Imagens: as fotos do cliente, já otimizadas (WebP, até 2400px nas aberturas e
// 1600px no resto) em `sanity-seed/fotos/`. Cada `H.*` é o nome do arquivo.
// A mesma foto em várias seções é enviada ao Sanity uma vez só.

import { readFile } from "node:fs/promises";

const PASTA = new URL("./fotos/", import.meta.url);
const enviadas = new Map<string, string>();
let numeroDeUploads = 0;

async function asset(arquivo: string): Promise<string> {
	const ja = enviadas.get(arquivo);
	if (ja) return ja;
	if (DRY) return `dry-${arquivo}`;
	const buffer = await readFile(new URL(`${arquivo}.webp`, PASTA));
	const enviado = await client.assets.upload("image", buffer, {
		filename: `${arquivo}.webp`,
		contentType: "image/webp",
	});
	enviadas.set(arquivo, enviado._id);
	numeroDeUploads++;
	process.stdout.write(`\r  imagens enviadas: ${numeroDeUploads}`);
	return enviado._id;
}

type Imagem = {
	_type: "image";
	asset: { _type: "reference"; _ref: string };
	alt: string;
};

async function foto(arquivo: string, alt: string): Promise<Imagem> {
	return {
		_type: "image",
		asset: { _type: "reference", _ref: await asset(arquivo) },
		alt,
	};
}

const H = {
	heroHome: "hero-home",
	casal: "casal-home",
	assessoria: "assessoria",
	buffet: "buffet",
	som: "som",
	decoracao: "decoracao",
	estrutura: "estrutura",
	studios: "studios",
	camarim: "camarim",
	represa: "represa",
	cerimonia: "cerimonia",
	protecao: "protecao",
	salao: "salao",
	discoteca: "discoteca",
	noivosCta: "noivos-cta",
	depGleici: "dep-gleici",
	depGustavo: "dep-gustavo",
	depThayna1: "dep-thayna",
	depLaura: "dep-laura",
	depThayna2: "dep-thayna",
	formFoto: "form-home",
	heroQuem: "hero-quem",
	casalQuem: "casal-quem",
	noivosQuem: "noivos-quem",
	heroServ: "hero-servicos",
	servSom: "serv-som",
	servBuffet: "serv-buffet",
	servAssessoria: "serv-assessoria",
	servDecoracao: "serv-decoracao",
	servEstrutura: "serv-estrutura",
	heroDif: "hero-diferenciais",
	heroGal: "hero-galeria",
	heroContato: "hero-contato",
	formContato: "form-contato",
	formTrabalhe: "form-trabalhe",
};

// ---------------------------------------------------------------------------
// Ajudantes de conteúdo.

let chave = 0;
const k = () => `k${(++chave).toString(36)}`;

const span = (text: string, marks: string[] = []) => ({ _type: "span", _key: k(), text, marks });

/** Parágrafo com `**negrito**`. `estilo`: normal | h3 | h4. */
function pt(texto: string, estilo = "normal") {
	const filhos = texto
		.split(/(\*\*[^*]+\*\*)/)
		.filter(Boolean)
		.map((trecho) =>
			trecho.startsWith("**") ? span(trecho.slice(2, -2), ["strong"]) : span(trecho),
		);
	return { _type: "block", _key: k(), style: estilo, markDefs: [], children: filhos };
}

const ref = (id: string) => ({ _type: "reference", _ref: id });

type Destino = "home" | "quem-somos" | "nossos-servicos" | "diferenciais" | "galeria" | "contato" | "trabalhe-conosco";
const idDe = (d: Destino) => (d === "home" ? "home" : `page-${d}`);

const linkInterno = (label: string, destino: Destino) => ({
	_type: "link",
	_key: k(),
	label,
	linkType: "internal",
	internal: ref(idDe(destino)),
});
const linkAncora = (label: string, ancora: string) => ({
	_type: "link",
	_key: k(),
	label,
	linkType: "anchor",
	anchor: ancora,
});

const secao = <T extends object>(tipo: string, campos: T, touch = "default", spacing = "md") => ({
	_type: tipo,
	_key: k(),
	touch,
	spacing,
	...campos,
});

// ---------------------------------------------------------------------------
// Conteúdo.

const NOME = "Recanto Lírio dos Vales";

async function montar() {
	const docs: Array<Record<string, unknown> & { _id: string; _type: string }> = [];

	// ----- Formulários -----------------------------------------------------
	const basicos = (obrigatorios: boolean) => [
		{ _type: "formField", _key: k(), tipo: "nome", label: "Nome", placeholder: "Seu nome completo", type: "text", required: obrigatorios },
		{ _type: "formField", _key: k(), tipo: "email", label: "E-mail", placeholder: "seu@email.com", type: "email", required: obrigatorios },
		{ _type: "formField", _key: k(), tipo: "telefone", label: "Celular", placeholder: "(11) 99999-9999", type: "tel", required: obrigatorios },
	];

	docs.push({
		_id: "form-contato",
		_type: "form",
		title: "Contato",
		description:
			"Estamos prontos para conhecer sua história e transformá-la em um evento épico. Preencha seus dados para entrar em contato.",
		fields: [
			...basicos(true),
			{
				_type: "formField",
				_key: k(),
				tipo: "custom",
				label: "Como nos conheceu?",
				placeholder: "Nos conte como nos conheceu...",
				type: "text",
				ghlFieldKey: "como_nos_conheceu",
				required: false,
			},
		],
		successMessage: "Recebemos seu contato. Retornaremos em breve.",
		submitLabel: "Quero meu casamento dos sonhos!",
	});

	docs.push({
		_id: "form-trabalhe-conosco",
		_type: "form",
		title: "Trabalhe conosco",
		description:
			"Se você acredita que a excelência está na dedicação, no sorriso no rosto e na vontade de superar expectativas, preencha o formulário abaixo!",
		fields: [
			...basicos(false),
			{
				_type: "formField",
				_key: k(),
				tipo: "custom",
				label: "Vaga de interesse",
				placeholder: "Selecione a área",
				type: "select",
				options: ["Eventos", "Cozinha", "Administrativo", "Limpeza"],
				ghlFieldKey: "vaga_de_interesse",
				required: false,
			},
			{
				_type: "formField",
				_key: k(),
				tipo: "custom",
				label: "Link do LinkedIn ou portfólio",
				placeholder: "https://...",
				type: "text",
				ghlFieldKey: "link_curriculo",
				required: false,
			},
			{
				_type: "formField",
				_key: k(),
				tipo: "custom",
				label: "Mensagem",
				placeholder: "Digite aqui...",
				type: "textarea",
				ghlFieldKey: "mensagem",
				required: false,
			},
		],
		successMessage: "Recebemos seu currículo. Entraremos em contato se houver uma vaga para o seu perfil.",
		submitLabel: "Enviar currículo",
	});

	// ----- Configurações, cabeçalho, rodapé --------------------------------
	docs.push({
		_id: "settings",
		_type: "settings",
		siteName: NOME,
		logo: await foto("logo", "Logo do Recanto Lírio dos Vales"),
		phone: "(11) 99874-7925",
		email: "contato@recantoliriodosvales.com",
		whatsapp: "5511998747925",
		address: "Estrada Nova Ipê, 1028, Eldorado, Diadema (SP)",
		socialLinks: [
			{ _key: k(), network: "instagram", url: "https://www.instagram.com/recantoliriodosvales_/" },
			{ _key: k(), network: "facebook", url: "https://www.facebook.com/liriodosvalesrecanto/" },
			{
				_key: k(),
				network: "linkedin",
				url: "https://www.linkedin.com/company/recanto-l%C3%ADrio-dos-vales-abc-sp/",
			},
		],
		seo: { title: NOME, description: "O cenário perfeito para o seu casamento." },
		notFoundTitle: "Página não encontrada",
		notFoundText: "O endereço pode ter mudado ou não existir mais.",
	});

	docs.push({
		_id: "header",
		_type: "header",
		navigation: [
			linkInterno("Home", "home"),
			linkInterno("Quem Somos", "quem-somos"),
			linkInterno("Serviços", "nossos-servicos"),
			linkInterno("Diferenciais", "diferenciais"),
			linkInterno("Galeria", "galeria"),
			linkInterno("Orçamento", "contato"),
		],
		cta: linkInterno("Fazer reserva", "contato"),
	});

	docs.push({
		_id: "footer",
		_type: "footer",
		text: "O cenário perfeito para o casamento dos seus sonhos, unindo a natureza com gestão de excelência.",
		navigation: [
			linkInterno("Trabalhe Conosco", "trabalhe-conosco"),
			linkInterno("Contato", "contato"),
			linkInterno("Galeria de Fotos", "galeria"),
		],
		copyright: "© 2026 Recanto Lírio dos Vales. Todos os direitos reservados.",
		credit: "by M2Z Creative Tech",
	});

	// ----- Home --------------------------------------------------------------
	const servicos = [
		[H.assessoria, "Assessoria completa", "Do planejamento inicial à execução final, cuidamos de cada detalhe para sua tranquilidade. Oferecemos suporte personalizado e plataforma exclusiva para gestão de convidados e relatórios semanais. Já no grande dia, coordenamos o cerimonial e recepcionamos os convidados."],
		[H.buffet, "Buffet exclusivo", "Proporcionamos uma experiência sensorial sofisticada que exalta o melhor da culinária brasileira. Nosso serviço conta com menus personalizados e ilhas gastronômicas montadas com atenção rigorosa à temperatura e apresentação."],
		[H.som, "Sonorização técnica", "Utilizamos tecnologia de última geração para garantir clareza sonora na cerimônia e energia máxima na pista. Nosso sistema de áudio é projetado para cada ambiente, enquanto o DJ experiente cria uma trilha sonora totalmente personalizada."],
		[H.decoracao, "Decoração autoral", "Projetamos cenários elegantes no estilo rústico chique para valorizar a beleza natural do espaço. Utilizamos mobiliário de madeira nobre e flores selecionadas para criar um ambiente acolhedor, moderno e exclusivo."],
		[H.estrutura, "Estrutura completa", "Oferecemos ambientes amplos, áreas externas encantadoras e infraestrutura 100% preparada para receber os noivos, padrinhos e demais convidados com elegância, segurança e máximo conforto"],
		[H.studios, "Studios Dia da Noiva e do Noivo", "Espaços exclusivos para que os noivos vivam os momentos que antecedem a celebração com tranquilidade e conforto. Os ambientes são preparados para o making of, relaxamento e preparação final, proporcionando uma experiência única antes do encontro no altar."],
	] as const;

	const espacos = [
		[H.camarim, "Camarim privativo", "Espaço privativo e confortável para que os noivos possam se preparar com tranquilidade e viver momentos especiais antes e depois da cerimônia."],
		[H.represa, "Cenário da represa", "Um cenário natural deslumbrante, onde o som relaxante da água e a serenidade da paisagem criam o ambiente perfeito para belas fotos."],
		[H.cerimonia, "Cerimônia impactante", "A cerimônia ganha a autenticidade do estilo rústico com bancos de madeira nobre e um pergolado decorado com capacidade para até 200 pessoas."],
		[H.protecao, "Proteção inteligente", "Nosso pergolado de madeira possui teto retrátil e oferece total segurança contra a chuva, mantendo a beleza do evento e o conforto dos convidados."],
		[H.salao, "Salão Lírio Dourado", "Nosso salão principal para recepções inesquecíveis, com elegância, amplitude e iluminação encantadora para celebrar cada momento especial."],
		[H.discoteca, "Discoteca Ritmo do Vale", "O lugar onde a festa acontece. A Discoteca Ritmo do Vale reúne pista iluminada, som envolvente e o ambiente perfeito para celebrar e dançar sem parar."],
	] as const;

	const cartoes = async (lista: readonly (readonly [string, string, string])[]) =>
		Promise.all(
			lista.map(async ([hash, titulo, texto]) => ({
				_type: "card",
				_key: k(),
				image: await foto(hash, titulo),
				title: titulo,
				text: texto,
			})),
		);

	const depoimentos = [
		[H.depGleici, "Gleici e Wadeson", "Meu casamento foi perfeito. Gostaria de agradecer tudo o que fizeram por mim, e principalmente a gerência pelo desempenho e competência. Tudo perfeito e maravilhoso."],
		[H.depGustavo, "Gustavo e Poleana", "Não há como não dizer que o espaço é maravilhoso. Desde o primeiro dia que pisamos lá já nos encantamos. Cada dia que passava, ansiávamos pelo grande dia. Contamos com a ajuda da assessoria e de toda a equipe para que nosso dia fosse memorável. A decoração, a comida, o ambiente, a música, o salão, tudo estava perfeito... Somos gratos a todos por terem tornado o dia mais importante de nossas vidas, inesquecível"],
		[H.depThayna1, "Thayna", "Não poderíamos ter escolhido lugar melhor para realizar o nosso casamento. Desde a primeira visita fomos acolhidos com muito carinho e profissionalismo por toda a equipe do Recanto Lírio dos Vales. O Sr. Sidney sempre muito atencioso nas negociações, a Edi transformando cada detalhe da decoração em algo ainda mais bonito do que imaginávamos e toda a equipe trabalhando com dedicação e alegria. A cerimônia foi emocionante, a festa incrível e o buffet simplesmente maravilhoso. Foi um dia perfeito, que ficará para sempre em nossos corações."],
		[H.depLaura, "Laura", "Foi um sonho meu casamento no Recanto Lírio dos Vales, não poderia ter sido mais perfeito. Se querem um lugar mágico para se casar, este é o local! Todos foram muito solícitos do dia da visita até o pós-cerimônia. A comida agradou todos os convidados e foram só elogios sobre tudo"],
		[H.depThayna2, "Thayná", "Queremos parabenizar e agradecer imensamente ao buffet e salão que tornaram o nosso casamento inesquecível. Desde o primeiro atendimento até o último minuto da festa, fomos acolhidos com profissionalismo, carinho e uma atenção aos detalhes que fez toda a diferença. O salão estava deslumbrante, exatamente como imaginamos. E o buffet foi simplesmente impecável! Foi uma experiência completa, que superou nossas expectativas e nos proporcionou momentos que vamos guardar para sempre com muito carinho"],
	] as const;

	docs.push({
		_id: "home",
		_type: "home",
		title: "Home",
		seo: { title: NOME, description: "O cenário perfeito para o seu casamento." },
		sections: [
			secao("hero", {
				eyebrow: NOME,
				heading: "O cenário perfeito para o casamento dos seus sonhos",
				text: "Viva o momento mais importante da sua vida em um espaço único, onde a natureza e a sofisticação se encontram. Com vista panorâmica e um pôr-do-sol encantador, o Recanto Lírio dos Vales é o ambiente perfeito para eternizar o seu sim.",
				image: await foto(H.heroHome, "Cerimônia de casamento no Recanto Lírio dos Vales"),
				cta: linkInterno("FAÇA SUA RESERVA!", "contato"),
			}),
			secao("textImage", {
				eyebrow: "NOSSA ESSÊNCIA",
				heading: "Um espaço que encanta em cada detalhe",
				body: [
					pt("O casamento não é apenas um evento, mas a celebração de uma nova história. A missão do Recanto Lírio dos Vales nasce do desejo de arquitetar experiências memoráveis que exaltam o amor, a união e a importância dos laços familiares."),
					pt("Nosso propósito é criar o cenário ideal para instantes únicos. Para isso, projetamos um ambiente onde a beleza orgânica da natureza conversa harmoniosamente com a elegância e a sofisticação que uma celebração de alto nível exige."),
					pt("Como cada história de amor é única, a personalização é o pilar do nosso trabalho. Nosso compromisso é garantir que cada escolha, da cerimônia à festa, seja o reflexo fiel do seu sonho."),
				],
				image: await foto(H.casal, "Casal de noivos"),
				variant: "arco",
				imagePosition: "left",
				cta: linkInterno("ETERNIZE SUA HISTÓRIA CONOSCO!", "contato"),
			}),
			secao("cardGrid", {
				eyebrow: "TUDO O QUE VOCÊ PRECISA PARA APENAS VIVER O MOMENTO",
				heading: "NOSSOS SERVIÇOS",
				items: await cartoes(servicos),
			}),
			secao(
				"featureGrid",
				{
					eyebrow: "NOSSOS DIFERENCIAIS",
					heading: "POR QUE ESCOLHER O LÍRIO DOS VALES?",
					items: [
						["sol", "Cenário paradisíaco", "A orientação privilegiada do nosso espaço garante que o reflexo dourado da represa seja a moldura natural da sua cerimônia."],
						["tablet", "Gestão inteligente", "Oferecemos um site exclusivo para cadastro de convidados, confirmações automáticas via WhatsApp e relatórios semanais."],
						["chef", "Sabor inesquecível", "Nosso diferencial é a comida com alma. Mantemos fogareiros ativos e atenção rigorosa à temperatura."],
						["escudo", "Estrutura segura", "Localização privilegiada em condomínio fechado e uma estrutura com área coberta para dias de chuva."],
						["coracao", "Inclusão real", "Recepção preparada com acessibilidade total e desembarque planejado para convidados com mobilidade reduzida."],
						["cafe", "Recepção calorosa", "Damos as boas-vindas aos seus convidados com uma mesa de cortesia completa (café, biscoitos e refrescos)."],
					].map(([icon, title, text]) => ({ _type: "feature", _key: k(), icon, title, text })),
				},
				"surface",
			),
			secao("cardGrid", {
				eyebrow: "INFRAESTRUTURA QUE SUPERA AS EXPECTATIVAS",
				heading: "ESPAÇOS EXCLUSIVOS",
				items: await cartoes(espacos),
			}),
			secao("cta", {
				heading: "DIGA “SIM” PARA O SEU SONHO!",
				image: await foto(H.noivosCta, "Casal de noivos"),
				buttons: [linkInterno("AGENDAR UMA VISITA", "contato")],
			}),
			secao(
				"testimonials",
				{
					heading: "DEPOIMENTOS",
					items: await Promise.all(
						depoimentos.map(async ([hash, autor, texto]) => ({
							_type: "testimonial",
							_key: k(),
							quote: texto,
							author: autor.toUpperCase(),
							image: await foto(hash, autor),
						})),
					),
				},
				"surface",
			),
			secao("formSection", {
				heading: "O PRÓXIMO PASSO",
				form: ref("form-contato"),
				image: await foto(H.formFoto, "Noiva com o buquê no alto da escadaria de vidro"),
				imageHeading: "O PRÓXIMO PASSO",
				imageText: "Pronto para começar a escrever um novo capítulo da sua vida?",
			}),
			secao("contactInfo", { heading: "Contato", showMap: true, mapLabel: "Abrir no Google Maps" }, "surface"),
		],
	});

	// ----- Quem somos --------------------------------------------------------
	const premios = [
		["selo-2017", "Casamentos Awards 2017"],
		["selo-2018", "Casamentos Awards 2018"],
		["selo-2019", "Casamentos Awards 2019"],
		["selo-2020", "Casamentos Awards 2020"],
		["selo-2021", "Casamentos Awards 2021"],
		["selo-2022", "Casamentos Awards 2022"],
		["selo-2023", "Casamentos Awards 2023"],
		["selo-2024", "Casamentos Awards 2024"],
		["selo-2025", "Casamentos Awards 2025"],
		["selo-2026", "Casamentos Awards 2026"],
	];

	docs.push({
		_id: "page-quem-somos",
		_type: "page",
		title: "Quem Somos",
		slug: { _type: "slug", current: "quem-somos" },
		seo: { title: "Quem Somos", description: "Um espaço que encanta em cada detalhe." },
		sections: [
			secao("hero", {
				eyebrow: "QUEM SOMOS",
				heading: "Um espaço que encanta em cada detalhe",
				text: "O Recanto Lírio dos Vales não nasceu apenas para ser um espaço de eventos, mas para transformar o sonho do casamento em um momento sublime. Localizado em um refúgio privilegiado em Diadema, nosso espaço foi idealizado para casais que buscam fugir do óbvio, sem abrir mão da sofisticação e do conforto.",
				image: await foto(H.heroQuem, "Recanto Lírio dos Vales"),
				cta: linkAncora("CONHEÇA NOSSA ESSÊNCIA", "#essencia"),
			}),
			{
				...secao("textImage", {
					eyebrow: "NOSSA ESSÊNCIA",
					heading: "Estética de acolhimento e curadoria de experiências",
					body: [
						pt("No Recanto, cada detalhe foi projetado para exaltar o amor e a união, respeitando a força dos laços familiares."),
						pt("Curadoria de experiências", "h4"),
						pt("O casamento não é apenas um cronograma de protocolos, é uma jornada sensorial. Do som relaxante das águas da represa ao aroma de nossa gastronomia afetiva, tudo é pensado para criar uma atmosfera encantadora."),
						pt("Estética de acolhimento", "h4"),
						pt("Nossa decoração rústica combina mobiliários em madeira nobre e elementos naturais com tecnologia de ponta. É um ambiente que abraça o convidado."),
						pt("Personalização absoluta", "h4"),
						pt("Entendemos que nenhuma história de amor é igual a outra. Nosso compromisso é garantir que cada escolha seja o reflexo fiel do seu sonho."),
					],
					image: await foto(H.casalQuem, "Casal de noivos"),
					variant: "arco",
					imagePosition: "left",
				}),
				anchorId: "essencia",
			},
			secao(
				"logoCloud",
				{
					eyebrow: "Reconhecimento",
					heading: "Reconhecimentos",
					logos: await Promise.all(
						premios.map(async ([hash, nome]) => ({
							_type: "logo",
							_key: k(),
							name: nome,
							image: await foto(hash, nome),
						})),
					),
				},
				"surface",
			),
			secao("cta", {
				heading: "Gostaria de sentir essa atmosfera pessoalmente?",
				text: "Venha tomar um café conosco e encante-se com cada detalhe do nosso espaço.",
				image: await foto(H.noivosQuem, "Casal de noivos"),
				buttons: [linkInterno("CLIQUE AQUI PARA ETERNIZAR SUA HISTÓRIA CONOSCO!", "contato")],
			}),
		],
	});

	// ----- Nossos serviços ---------------------------------------------------
	const detalhe = async (
		hash: string,
		rotulo: string,
		titulo: string,
		paragrafos: string[],
		lado: "left" | "right",
	) =>
		secao("textImage", {
			eyebrow: rotulo,
			heading: titulo,
			body: paragrafos.map((p) => pt(p)),
			image: await foto(hash, titulo),
			variant: "cartao",
			imagePosition: lado,
		});

	docs.push({
		_id: "page-nossos-servicos",
		_type: "page",
		title: "Nossos Serviços",
		slug: { _type: "slug", current: "nossos-servicos" },
		seo: { title: "Nossos Serviços", description: "A solução completa para o casamento dos seus sonhos." },
		sections: [
			secao("hero", {
				eyebrow: "NOSSOS SERVIÇOS",
				heading: "A solução completa para o casamento dos seus sonhos",
				text: "No Recanto Lírio dos Vales, você tem a tranquilidade de saber que cada detalhe do seu evento é gerido por especialistas. Unimos tecnologia, gastronomia e design para que você seja convidado da sua própria festa.",
				image: await foto(H.heroServ, "Recanto Lírio dos Vales"),
			}),
			await detalhe(H.servSom, "EXPERIÊNCIA SONORA", "Sonorização técnica", [
				"A música é a alma do evento, e a clareza do áudio é o que garante a emoção. Nossa infraestrutura é planejada para que nenhum detalhe se perca.",
				"**Cerimônia:** Cuidamos minuciosamente da preparação do som e microfonia. Cada palavra dos votos será ouvida com perfeição.",
				"**Jantar/almoço:** No salão principal, criamos uma atmosfera envolvente que acompanha a refeição de forma sutil.",
				"**Pista de dança:** Nosso DJ experiente cria uma playlist totalmente personalizada.",
			], "right"),
			await detalhe(H.servBuffet, "GASTRONOMIA", "Buffet exclusivo", [
				"Proporcionamos uma experiência sensorial sofisticada que exalta o melhor da culinária brasileira, unindo sabor artesanal e apresentação rigorosa.",
				"**Serviço franco-americano:** Nossos garçons servem as entradas nas mesas, enquanto o prato principal ganha destaque em uma ilha gastronômica moderna.",
				"**Temperatura ideal:** Mantemos atenção rigorosa aos fogareiros, garantindo comida quentinha.",
				"**Infraestrutura de mesa:** Utensílios de alto padrão, como pratos de vidro, talheres inox e taças de cristal.",
			], "left"),
			await detalhe(H.servAssessoria, "TRANQUILIDADE", "Assessoria Completa", [
				"Do planejamento inicial à execução final, eliminamos o estresse para que você foque na emoção. Oferecemos um suporte que une o toque humano à eficiência tecnológica.",
				"**Antes do casamento:** Acesso direto ao Assessor Chefe, plataforma digital exclusiva (RSVP via WhatsApp), planejamento detalhado 30 dias antes e relatórios semanais com contagem regressiva.",
				"**No dia:** Check-in digital na recepção, mesa de cortesia para boas-vindas e coordenação total do cerimonial.",
			], "right"),
			await detalhe(H.servDecoracao, "DESIGN", "Decoração autoral", [
				"Projetamos cenários elegantes que valorizam a beleza natural de nossa represa, criando um ambiente perfeito para suas fotografias.",
				"**Filosofia nostálgica:** Mistura de elementos do passado e presente, revestimentos que remetem a fazendas charmosas.",
				"**Elementos de design:** Mobiliário em madeira nobre e flores do campo.",
				"**Cenário Perfeito:** Passarela e pergolado integrados à natureza e salão decorado com requinte.",
			], "left"),
			await detalhe(H.servEstrutura, "INFRAESTRUTURA", "Estrutura e acessibilidade", [
				"Sua festa em um ambiente seguro e equipado.",
				"**Logística de acessibilidade:** Orientação dedicada para o desembarque em local apropriado para convidados com mobilidade reduzida ou cadeirantes.",
				"**Espaço equipado:** Amplo salão com iluminação cênica e infraestrutura de suporte (incluindo a limpeza constante de todos os ambientes durante o evento).",
			], "right"),
		],
	});

	// ----- Diferenciais ------------------------------------------------------
	docs.push({
		_id: "page-diferenciais",
		_type: "page",
		title: "Diferenciais",
		slug: { _type: "slug", current: "diferenciais" },
		seo: { title: "Diferenciais", description: "Por que escolher o Recanto Lírio dos Vales?" },
		sections: [
			secao("hero", {
				eyebrow: "NOSSOS DIFERENCIAIS",
				heading: "Por que escolher o Recanto Lírio dos Vales?",
				text: "No Recanto Lírio dos Vales, unimos o encanto da natureza com uma gestão de excelência para garantir que sua única preocupação seja viver o momento.",
				image: await foto(H.heroDif, "Recanto Lírio dos Vales"),
			}),
			secao(
				"featureGrid",
				{
					eyebrow: "Detalhes que fazem a diferença",
					heading: "Gestão e Encanto",
					items: [
						["sol", "Cenário paradisíaco", "Orientação privilegiada ao sol, garantindo reflexo dourado da represa na cerimônia."],
						["tablet", "Gestão inteligente", "Site exclusivo, confirmações automáticas via WhatsApp e relatórios semanais."],
						["chef", "Gastronomia com alma", "Fogareiros ativos e vigilância rigorosa na temperatura de cada prato."],
						["guarda-chuva", "Proteção inteligente", "Estrutura de madeira com teto retrátil, garantindo conforto em qualquer clima."],
						["coracao", "Inclusão real", "Logística desenhada para convidados com mobilidade reduzida com dignidade."],
						["cafe", "Recepção calorosa", "Mesa de cortesia com café e biscoitos para acolher convidados antes da cerimônia."],
						["escudo", "Estrutura segura", "Localizado dentro de um condomínio fechado com segurança e privacidade total."],
						["estrelas", "Comemoração personalizada", "Do cardápio à decoração, cada detalhe moldado para refletir os noivos."],
					].map(([icon, title, text]) => ({ _type: "feature", _key: k(), icon, title, text })),
				},
				"surface",
				"lg",
			),
		],
	});

	// ----- Galeria -----------------------------------------------------------
	const ALTS_GALERIA = [
	"Casal de noivos na varanda com vista para a represa",
	"Noivos saindo da cerimônia na passarela de vidro, com chuva de pétalas",
	"Noivos brindando diante da mesa decorada com flores",
	"Debutante em frente ao letreiro 15 anos ao entardecer",
	"Casal de noivos abraçado no deck de madeira",
	"Casal entrando para a cerimônia sob a iluminação do pergolado",
	"Bolo de 15 anos decorado com flores azuis",
	"Noiva no alto da escadaria de vidro com o buquê",
	"Noivo abraçando a mãe, em preto e branco",
	"Debutante de vestido azul na escadaria de pedra",
	"Noivos na passarela de vidro com os convidados ao fundo",
	"Noivo emocionado durante a cerimônia",
	"Debutante de vestido azul sentada na escadaria iluminada",
	"Debutante entrando no salão com fagulhas de luz",
	"Convidados conversando durante a festa",
	"Brinde ao bolo decorado com flores na festa de 15 anos",
	"Bancos de madeira e pergolado da cerimônia",
	"Noivos e convidados na passarela de vidro iluminada",
	"Cantora com violão em frente à represa",
	"Casal de noivos à beira da represa",
];
const arquivosGaleria = Array.from({ length: 20 }, (_, i) => `galeria-${String(i + 1).padStart(2, "0")}`);
	docs.push({
		_id: "page-galeria",
		_type: "page",
		title: "Galeria de Fotos",
		slug: { _type: "slug", current: "galeria" },
		seo: { title: "Galeria de Fotos", description: "Pequenos instantes, grandes memórias." },
		sections: [
			secao("hero", {
				eyebrow: "GALERIA DE FOTOS",
				heading: "Pequenos instantes, grandes memórias",
				text: "Mais que fotos, fragmentos de felicidade. Reviva a emoção de casais que escolheram o Recanto para o primeiro capítulo de suas novas vidas.",
				image: await foto(H.heroGal, "Recanto Lírio dos Vales"),
			}),
			secao("gallery", {
				images: await Promise.all(
					arquivosGaleria.map(async (arquivo, i) => ({
						...(await foto(arquivo, ALTS_GALERIA[i])),
						_key: k(),
					})),
				),
				initialCount: 6,
				moreLabel: "Ver mais",
			}),
		],
	});

	// ----- Contato -----------------------------------------------------------
	docs.push({
		_id: "page-contato",
		_type: "page",
		title: "Contato",
		slug: { _type: "slug", current: "contato" },
		seo: { title: "Contato", description: "Vamos planejar o seu grande dia?" },
		sections: [
			secao("hero", {
				eyebrow: "CONTATO",
				heading: "Vamos planejar o seu grande dia?",
				text: "O próximo passo é sentir a energia do Recanto pessoalmente. Agende uma visita e deixe-nos mostrar como transformaremos seu sonho em um evento inesquecível.",
				image: await foto(H.heroContato, "Recanto Lírio dos Vales"),
			}),
			secao("formSection", {
				heading: "O PRÓXIMO PASSO",
				form: ref("form-contato"),
				image: await foto(H.formContato, "Primeira dança dos noivos no Salão Lírio Dourado"),
				imageHeading: "O PRÓXIMO PASSO",
				imageText: "Pronto para começar a escrever um novo capítulo da sua vida?",
			}),
			secao("contactInfo", { heading: "Visite-nos", showMap: true, mapLabel: "Abrir no Google Maps" }, "surface"),
		],
	});

	// ----- Trabalhe conosco --------------------------------------------------
	docs.push({
		_id: "page-trabalhe-conosco",
		_type: "page",
		title: "Trabalhe Conosco",
		slug: { _type: "slug", current: "trabalhe-conosco" },
		seo: { title: "Trabalhe Conosco", description: "Faça parte da arte de realizar sonhos." },
		sections: [
			secao("formSection", {
				heading: "TRABALHE CONOSCO",
				form: ref("form-trabalhe-conosco"),
				image: await foto(H.formTrabalhe, "Cerimônia no pergolado do Recanto Lírio dos Vales"),
				imageHeading: "Faça parte da arte de realizar sonhos",
				imageText:
					"No Recanto Lírio dos Vales, não buscamos apenas colaboradores, buscamos talentos apaixonados pela hospitalidade e pelo cuidado.",
			}),
		],
	});

	return docs;
}

// ---------------------------------------------------------------------------

async function principal() {
	console.log(`${DRY ? "[simulação] " : ""}Dataset ${projectId}/${dataset}`);

	if (!DRY && !FORCE) {
		const existentes = await client.fetch<number>(
			`count(*[_type in ["home", "page", "form"]])`,
		);
		if (existentes > 0) {
			console.error(
				`O dataset já tem ${existentes} documento(s) de home/página/formulário. Nada foi gravado.\nUse --force para sobrescrever os ids do seed.`,
			);
			process.exit(1);
		}
	}

	const docs = await montar();
	console.log(`\n${docs.length} documentos montados:`);
	for (const d of docs) console.log(`  ${d._type.padEnd(9)} ${d._id}`);

	if (DRY) return console.log("\nSimulação: nada foi enviado.");

	const tx = client.transaction();
	for (const d of docs) tx.createOrReplace(d);
	await tx.commit();
	console.log(`\nPronto: ${docs.length} documentos e ${numeroDeUploads} imagens gravados.`);
}

principal().catch((e) => {
	console.error("\nFalhou:", e instanceof Error ? e.message : e);
	process.exit(1);
});
