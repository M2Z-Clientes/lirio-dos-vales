/**
 * O formulário do Studio, só com o que é preciso para desenhar a tela.
 *
 * Nada aqui conhece o GoHighLevel: rótulo, tipo, obrigatoriedade e nome do
 * input. O id do campo no GHL fica no servidor (`tracking/handle-lead.ts`),
 * então o navegador nunca recebe id de conta — e um formulário novo no Studio
 * não muda o contrato público da API.
 */
import { ehTipoBasico, INPUT_DO_TIPO } from "@/sanity/camposBasicos";

export type CampoDoFormulario = {
	/** Nome do input no HTML e chave no corpo do POST. */
	name: string;
	label: string;
	/** Texto de exemplo dentro do campo; na lista, o convite (“Selecione…”). */
	placeholder?: string;
	type: "text" | "email" | "tel" | "textarea" | "select";
	required: boolean;
	/**
	 * Tipo básico (`nome`, `email`, `telefone`, `empresa`), quando o campo é um
	 * dos que existem nativamente no GoHighLevel. É o que manda o valor para o
	 * campo nativo do contato.
	 */
	tipoBasico?: string;
	/**
	 * Divide a linha com o campo seguinte. Dois `halfWidth` em sequência formam
	 * uma linha de duas colunas; no celular cada um volta a ocupar a linha.
	 */
	halfWidth?: boolean;
	/** Só para `select`: as opções válidas, na ordem do Studio. */
	options?: string[];
};

/** O documento `form` como chega nas props. */
export type FormularioDoSanity = {
	_id?: string;
	title?: string | null;
	successMessage?: string | null;
	submitLabel?: string | null;
	pipelineId?: string | null;
	fields?: Array<{
		_key?: string;
		label?: string | null;
		placeholder?: string | null;
		/**
		 * Tipo básico: `nome`, `email`, `telefone`, `empresa` — ou `custom` (campo
		 * personalizado, que exige key). Ausente nos formulários antigos: nesse caso
		 * o tipo de input e `isBusinessName` decidem, como antes.
		 */
		tipo?: string | null;
		/**
		 * Key do campo no GoHighLevel, com ou sem o prefixo do modelo. **Ausente nos
		 * campos básicos** (Nome, Empresa, E-mail, Telefone): eles vão para os
		 * campos nativos do contato, não para `customFields`.
		 */
		ghlFieldKey?: string | null;
		type?: string | null;
		required?: boolean | null;
		/** Campo que representa a empresa do lead (cria a empresa no GHL). */
		isBusinessName?: boolean | null;
		/** Opções do campo do tipo lista. */
		options?: Array<string | null> | null;
		/** Meia largura: divide a linha com o campo seguinte. */
		halfWidth?: boolean | null;
		tags?: Array<string | null> | null;
	} | null> | null;
};

const TIPOS = new Set(["text", "email", "tel", "textarea", "select"]);

function tipoValido(
	tipo: string | null | undefined,
): CampoDoFormulario["type"] {
	const limpo = tipo?.trim();
	return limpo && TIPOS.has(limpo)
		? (limpo as CampoDoFormulario["type"])
		: "text";
}

/**
 * Chave estável de um campo: o atalho que o GoHighLevel usa (`first_name`,
 * `email`). Sem isso, o mesmo formulário em duas páginas precisaria de duas
 * tabelas diferentes no servidor.
 */
export function nomeDoCampo(
	label: string | null | undefined,
	indice: number,
): string {
	const base = (label ?? "")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
	return base || `campo_${indice + 1}`;
}

/**
 * O que a página desenha. Campo sem rótulo não é renderizado.
 *
 * Não filtra por `ghlFieldKey`: a query da página não traz a key de propósito
 * (ela fica no servidor), e um formulário salvo sem key precisa continuar
 * aparecendo para o editor ver o que falta.
 */
export function camposVisiveis(form: FormularioDoSanity): CampoDoFormulario[] {
	return (form.fields ?? []).flatMap((campo, indice) => {
		const label = campo?.label?.trim();
		if (!campo || !label) return [];
		// Tipo básico manda no input da tela: “Telefone” é `tel`, “E-mail” é
		// `email`, mesmo que o campo `type` tenha ficado no padrão.
		const basico = ehTipoBasico(campo.tipo) ? campo.tipo : undefined;
		const tipo = basico ? INPUT_DO_TIPO[basico] : tipoValido(campo.type);
		const opcoes =
			tipo === "select"
				? (campo.options ?? [])
						.map((o) => o?.trim())
						.filter((o): o is string => !!o)
				: undefined;
		// Lista sem opções não vira `<select>` vazio: some da tela em vez de
		// travar o envio com um campo impossível de preencher.
		if (tipo === "select" && (opcoes?.length ?? 0) < 2) return [];
		return [
			{
				name: nomeDoCampo(label, indice),
				label,
				type: tipo,
				required: campo.required === true,
				...(campo.placeholder?.trim()
					? { placeholder: campo.placeholder.trim() }
					: {}),
				...(basico ? { tipoBasico: basico } : {}),
				// Texto longo nunca divide a linha: um textarea de meia largura no
				// celular fica inutilizável.
				halfWidth: campo.halfWidth === true && tipo !== "textarea",
				...(opcoes ? { options: opcoes } : {}),
			},
		];
	});
}

/** O nome que vai para `form_name` do GA4 e para o campo de formulário do GHL. */
export function chaveDoFormulario(form: FormularioDoSanity): string {
	return (form._id ?? "").replace(/^drafts\./, "");
}

/**
 * Confere um envio contra o formulário do Studio.
 *
 * Devolve o primeiro erro por campo, no formato `{ nome: mensagem }`. Campo
 * obrigatório vazio é erro; campo que não existe no formulário é descartado em
 * silêncio (o navegador de um visitante curioso não inventa campo no CRM).
 *
 * **Nenhum campo é obrigatório por natureza.** A empresa entra nesta lista como
 * qualquer outro campo: se o editor marcar “Obrigatório”, é cobrada; se não
 * marcar, o lead chega sem ela. O envio ao GoHighLevel não depende disso — sem
 * empresa, o contato e a oportunidade saem iguais, sem o registro em
 * `businesses` (ver `tracking/gohighlevel.ts`).
 *
 * O texto vai direto para a tela do visitante, então é frase inteira: o
 * `LeadForm` não completa nem traduz nada.
 */
export function validarValores(
	form: FormularioDoSanity,
	valores: Record<string, unknown>,
): Record<string, string> {
	const erros: Record<string, string> = {};
	for (const campo of camposVisiveis(form)) {
		const valor = valores[campo.name];
		const texto = typeof valor === "string" ? valor.trim() : "";
		if (campo.required && !texto) {
			erros[campo.name] = "Campo obrigatório";
			continue;
		}
		if (
			campo.type === "email" &&
			texto &&
			!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)
		) {
			erros[campo.name] = "E-mail inválido";
			continue;
		}
		// Lista só aceita uma das opções do Studio. Valor inventado no HTML
		// (DevTools) não entra no CRM como se fosse resposta do visitante.
		if (campo.type === "select" && texto && !campo.options?.includes(texto)) {
			erros[campo.name] = "Opção inválida";
		}
	}
	return erros;
}

/**
 * Nome do input do campo de empresa, se houver.
 *
 * A ordem é fiel ao que é mais novo e mais explícito: o **tipo** básico
 * `empresa`; depois o flag antigo `isBusinessName` (formulários publicados
 * antes de existir o tipo); por último o rótulo `empresa`/`company`.
 *
 * Serve para **saber qual campo é a empresa**, não para torná-lo obrigatório:
 * é ele que vira `companyName` no contato e cria o registro em `businesses`.
 *
 * Não depende de `ghlFieldKey`: o campo de empresa vira `companyName` no
 * contato, que é campo nativo, e não campo personalizado.
 */
export function campoDeEmpresa(
	form: FormularioDoSanity,
): { name: string; label: string } | undefined {
	const visiveis = camposVisiveis(form);

	const tipo = visiveis.find((c) => c.tipoBasico === "empresa");
	if (tipo) return tipo;

	const marcado = (form.fields ?? []).findIndex(
		(f) => f?.isBusinessName === true,
	);
	if (marcado >= 0) {
		const name = nomeDoCampo(form.fields?.[marcado]?.label, marcado);
		const escolhido = visiveis.find((c) => c.name === name);
		if (escolhido) return escolhido;
	}

	return visiveis.find((c) => CAMPO_EMPRESA.test(c.name));
}

/**
 * Rotulos que contam como "empresa do lead".
 *
 * Casa pelo nome do input (derivado do rotulo), entao tem de aceitar o que o
 * editor escreve de verdade: `Empresa`, `Nome da empresa`, `Razao social`,
 * `Company`. A versao anterior exigia a palavra exata e deixava passar
 * `nome_da_empresa` — o lead chegava sem empresa, em silencio.
 */
const CAMPO_EMPRESA =
	/(^|_)(empresa|company|organizacao|organization)(_|$)|razao_social|social_name|business_name/;

/**
 * Campos do formulário que vão para um campo personalizado do GHL, por nome.
 *
 * Devolve a **key** (sem o prefixo do modelo), que é o que a API aceita. Só os
 * campos que têm key: campo sem key é desenhado na tela (o editor precisa ver
 * o que falta) mas o valor não tem destino no CRM.
 */
export function destinoNoGhl(form: FormularioDoSanity): Map<string, string> {
	const destino = new Map<string, string>();
	(form.fields ?? []).forEach((campo, indice) => {
		const label = campo?.label?.trim();
		const key = keyDoCampo(campo?.ghlFieldKey);
		if (label && key) destino.set(nomeDoCampo(label, indice), key);
	});
	return destino;
}

/**
 * A key do jeito que a API quer: sem `contact.` / `opportunity.`. No painel o
 * campo aparece prefixado; na API, o prefixo faz o valor ser IGNORADO.
 */
export function keyDoCampo(key: string | null | undefined): string | undefined {
	const limpa = key?.trim().replace(/^(contact|opportunity)\./i, "");
	return limpa || undefined;
}

/**
 * Os campos preenchidos de um envio, com o rótulo que o visitante viu, na ordem
 * do formulário. Campo vazio fica de fora. É a fonte do e-mail e da mensagem do
 * WhatsApp: os dois mostram o mesmo resumo.
 */
export function resumoDoLead(
	form: FormularioDoSanity,
	valores: Record<string, unknown>,
): Array<{ label: string; valor: string }> {
	return camposVisiveis(form).flatMap((campo) => {
		const valor = String(valores[campo.name] ?? "").trim();
		return valor ? [{ label: campo.label, valor }] : [];
	});
}
