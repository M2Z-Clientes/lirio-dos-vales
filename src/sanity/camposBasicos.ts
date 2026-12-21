/**
 * Os campos básicos de todo formulário, e o tipo que diz para onde cada um vai.
 *
 * Nome, E-mail, Telefone e Empresa são os únicos que **não** pedem key de campo
 * personalizado: eles caem em campos NATIVOS do contato do GoHighLevel. O
 * editor escolhe o tipo no Studio e a key some da tela.
 *
 *   nome     -> `firstName` (+ `name` do contato)
 *   email    -> `email`
 *   telefone -> `phone`
 *   empresa  -> `companyName`, e cria a empresa em `POST /businesses/`
 *
 * O tipo é a fonte: o servidor (`tracking/mapear-lead.ts`) decide o destino por
 * ele, não pelo rótulo. Renomear o campo para “Seu nome” ou “Celular” continua
 * funcionando.
 *
 * Formulários publicados antes de existir o `tipo` continuam valendo: o
 * servidor usa `isBusinessName` e os tipos de input (`email`/`tel`) como
 * fallback — ver `paraGhl`.
 *
 * Não importe `@sanity/*` aqui: `src/lib/formulario.ts` usa este módulo, e ele
 * é carregado no servidor sem o runtime do Studio.
 */

/** Tipos que viram campo nativo. Nunca pedem key. */
export type TipoBasico = "nome" | "email" | "telefone" | "empresa";

export const TIPOS_BASICOS: TipoBasico[] = [
	"nome",
	"email",
	"telefone",
	"empresa",
];

/** Rótulos padrão de cada tipo. O editor pode trocar; o tipo permanece. */
export const ROTULO_DO_TIPO: Record<TipoBasico, string> = {
	nome: "Nome",
	email: "E-mail",
	telefone: "WhatsApp",
	empresa: "Empresa",
};

/** Tipos que o HTML do `<input>` conhece, por tipo de campo. */
export const INPUT_DO_TIPO: Record<TipoBasico, "text" | "email" | "tel"> = {
	nome: "text",
	email: "email",
	telefone: "tel",
	empresa: "text",
};

export function ehTipoBasico(
	tipo: string | null | undefined,
): tipo is TipoBasico {
	return TIPOS_BASICOS.includes(tipo as TipoBasico);
}

export type CampoBasico = {
	label: string;
	/** Tipo básico: escolhe o campo nativo e dispensa a key. */
	tipo: TipoBasico;
	/** Meia largura: Nome e Empresa dividem uma linha; E-mail e Telefone, outra. */
	halfWidth: boolean;
};

/**
 * Os campos que todo formulário novo já traz, e a ordem das linhas na tela:
 *
 *   [ Nome ]      [ WhatsApp ]
 *   [ E-mail ]
 *
 * E-mail e WhatsApp ficam lado a lado porque são os dois que identificam o
 * contato no GoHighLevel — sem um deles o upsert não sabe de quem se trata.
 *
 * **Empresa não entra.** Ela é opcional e só faz sentido no CRM de quem trabalha
 * com outras empresas: sem ela, o contato e a oportunidade são criados iguais,
 * apenas sem o registro em `POST /businesses/`. O editor adiciona no Studio
 * quando quiser, pelo tipo `empresa`.
 */
export const CAMPOS_BASICOS: CampoBasico[] = [
	{ label: ROTULO_DO_TIPO.nome, tipo: "nome", halfWidth: true },
	{ label: ROTULO_DO_TIPO.telefone, tipo: "telefone", halfWidth: true },
	{ label: ROTULO_DO_TIPO.email, tipo: "email", halfWidth: true },
];
