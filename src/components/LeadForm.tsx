import { useState } from "react";
import type { CampoDoFormulario } from "@/lib/formulario";
import { trackFormSubmit, userDataDe } from "@/lib/tracking/datalayer";

/**
 * Agrupa campos em linhas.
 *
 * Dois `halfWidth` seguidos formam uma linha de dois; um `halfWidth` sozinho
 * (seguido de um campo inteiro, ou no fim) fica sozinho e ocupa a linha toda —
 * meio campo sozinho deixa um buraco ao lado. Texto longo nunca entra em
 * grupo, mesmo que a flag venha ligada.
 */
export function linhasDeCampos(
	campos: CampoDoFormulario[],
): CampoDoFormulario[][] {
	const linhas: CampoDoFormulario[][] = [];
	for (let i = 0; i < campos.length; i += 1) {
		const atual = campos[i];
		const proximo = campos[i + 1];
		if (atual?.halfWidth && proximo?.halfWidth) {
			linhas.push([atual, proximo]);
			i += 1;
			continue;
		}
		if (atual) linhas.push([atual]);
	}
	return linhas;
}

type State = "idle" | "enviando" | "ok" | "erro";

const SUCESSO_PADRAO = "Recebemos seu contato. Retornaremos em breve.";

/**
 * O que a ilha recebe: só o que desenha a tela.
 *
 * Nada de `ghlFieldKey` aqui — a key do campo no GoHighLevel é resolvida no
 * servidor. Se viajasse nas props, iria no HTML para qualquer visitante.
 */
type Props = {
	/** `_id` do documento `form`: vira o `form_name` do GA4 e o campo do GHL. */
	form: string;
	campos: CampoDoFormulario[];
	/** Texto de apoio acima dos campos, quando o bloco não tem título próprio. */
	description?: string | null;
	successMessage?: string | null;
	submitLabel?: string | null;
	className?: string;
};

/** Campo de e-mail/telefone que alimenta o `user_data` do GA4/Meta. */
function emailETelefone(
	campos: CampoDoFormulario[],
	dados: Record<string, string>,
) {
	const email = campos.find((c) => c.type === "email");
	const tel = campos.find((c) => c.type === "tel");
	return userDataDe(
		email ? dados[email.name] : undefined,
		tel ? dados[tel.name] : undefined,
	);
}

/**
 * O formulário como aparece no site: a descrição do documento `form` em cima
 * e os campos abaixo.
 *
 * A descrição fica fora da ilha de propósito: é texto do servidor, e assim
 * continua visível mesmo enquanto o JavaScript do formulário carrega. Ela some
 * junto com o formulário — na tela de sucesso não há o que convidar a preencher.
 */
export function LeadForm({ description, ...props }: Props) {
	return (
		<>
			{description && (
				<p className="-mt-6 mb-8 text-sm leading-relaxed text-muted-foreground">
					{description}
				</p>
			)}
			<LeadFormCorpo {...props} />
		</>
	);
}

function LeadFormCorpo({
	form,
	campos,
	successMessage,
	submitLabel,
	className,
}: Omit<Props, "description">) {
	const [state, setState] = useState<State>("idle");
	const [erros, setErros] = useState<Record<string, string>>({});
	const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

	async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const dados = Object.fromEntries(new FormData(e.currentTarget)) as Record<
			string,
			string
		>;

		// Checagem local básica (obrigatório e formato de e-mail). A regra de
		// verdade é a do servidor, contra a definição publicada no Sanity.
		const problemas: Record<string, string> = {};
		for (const campo of campos) {
			const valor = dados[campo.name]?.trim() ?? "";
			if (campo.required && !valor) problemas[campo.name] = "Campo obrigatório";
			else if (
				campo.type === "email" &&
				valor &&
				!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)
			)
				problemas[campo.name] = "E-mail inválido";
			else if (
				campo.type === "select" &&
				valor &&
				!campo.options?.includes(valor)
			)
				problemas[campo.name] = "Opção inválida";
		}
		if (Object.keys(problemas).length > 0) {
			setErros(problemas);
			return;
		}

		setErros({});
		setState("enviando");
		const res = await fetch("/api/lead", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ ...dados, form }),
		}).catch(() => null);

		if (res?.status === 400) {
			const corpo = (await res.json().catch(() => null)) as {
				campos?: Record<string, string>;
			} | null;
			if (corpo?.campos) setErros(corpo.campos);
			return setState("erro");
		}
		if (!res?.ok) return setState("erro");

		const { eventId, whatsappUrl: urlDoZap } = (await res.json()) as {
			eventId: string;
			whatsappUrl?: string | null;
		};

		// Só aqui: envio confirmado. O eventId é o Event ID do Pixel e o ID da
		// transação do Google Ads. Mesmo `form` do GHL = GA4 e GoHighLevel cruzam.
		trackFormSubmit(form, eventId, emailETelefone(campos, dados));
		setState("ok");

		// O envio também abre o WhatsApp com os campos na mensagem. Depois do
		// `await` o navegador pode bloquear a janela: o botão da tela de sucesso
		// é o caminho garantido.
		if (urlDoZap) {
			setWhatsappUrl(urlDoZap);
			window.open(urlDoZap, "_blank", "noopener,noreferrer");
		}
	}

	/** Um campo com rótulo, input e mensagem de erro. */
	function renderCampo(campo: CampoDoFormulario) {
		const id = `campo-${campo.name}`;
		const erro = erros[campo.name];
		const classe =
			"w-full rounded-card border border-border bg-surface px-5 py-4 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-accent";

		return (
			<label key={campo.name} htmlFor={id} className="mb-4 block">
				<span className="mb-2 block text-xs font-semibold tracking-[0.08em] uppercase">
					{campo.label}
					{campo.required && (
						<span aria-hidden="true" className="text-accent">
							{" "}
							*
						</span>
					)}
				</span>
				{campo.type === "textarea" ? (
					<textarea
						id={id}
						name={campo.name}
						required={campo.required}
						placeholder={campo.placeholder}
						rows={4}
						aria-invalid={!!erro}
						aria-describedby={erro ? `erro-${campo.name}` : undefined}
						className={classe}
					/>
				) : campo.type === "select" ? (
					/*
					 * A primeira opção é o convite ("Selecione"), com `value=""` e
					 * `disabled`: aparece na lista, mas não é escolhida. `required` no
					 * `<select>` já bloqueia o envio com o valor vazio.
					 */
					<select
						id={id}
						name={campo.name}
						required={campo.required}
						defaultValue=""
						aria-invalid={!!erro}
						aria-describedby={erro ? `erro-${campo.name}` : undefined}
						className={classe}
					>
						<option value="" disabled>
							{campo.placeholder || "Selecione"}
						</option>
						{campo.options?.map((opcao) => (
							<option key={opcao} value={opcao}>
								{opcao}
							</option>
						))}
					</select>
				) : (
					<input
						id={id}
						name={campo.name}
						type={campo.type}
						required={campo.required}
						placeholder={campo.placeholder}
						autoComplete={
							campo.type === "email"
								? "email"
								: campo.type === "tel"
									? "tel"
									: campo.name === "nome"
										? "name"
										: undefined
						}
						aria-invalid={!!erro}
						aria-describedby={erro ? `erro-${campo.name}` : undefined}
						className={classe}
					/>
				)}
				{erro && (
					<span
						id={`erro-${campo.name}`}
						role="alert"
						className="mt-1 block text-sm text-red-600"
					>
						{erro}
					</span>
				)}
			</label>
		);
	}

	if (state === "ok")
		return (
			<div className={className}>
				<p>{successMessage || SUCESSO_PADRAO}</p>
				{whatsappUrl && (
					<a
						href={whatsappUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="mt-5 inline-flex items-center justify-center rounded-card bg-whatsapp px-6 py-4 text-xs font-semibold tracking-[0.1em] text-white uppercase shadow-md transition hover:opacity-90"
					>
						Continuar no WhatsApp
					</a>
				)}
			</div>
		);

	if (campos.length === 0)
		return (
			<p className={className}>
				Este formulário ainda não tem campos publicados. Configure em{" "}
				<a href="/studio" className="underline">
					/studio
				</a>
				.
			</p>
		);

	return (
		<form onSubmit={onSubmit} className={className} noValidate>
			{linhasDeCampos(campos).map((linha, indice) =>
				linha.length > 1 ? (
					// Dois campos de meia largura seguidos viram uma linha de duas colunas.
					<div key={`linha-${linha[0]?.name ?? indice}`} className="grid gap-x-4 sm:grid-cols-2">
						{linha.map((campo) => renderCampo(campo))}
					</div>
				) : (
					linha.map((campo) => renderCampo(campo))
				),
			)}

			<button
				type="submit"
				disabled={state === "enviando"}
				className="w-full rounded-card bg-primary px-6 py-4 text-xs font-semibold tracking-[0.1em] text-primary-foreground uppercase shadow-md transition hover:opacity-90 disabled:opacity-50"
			>
				{state === "enviando" ? "Enviando..." : submitLabel || "Enviar"}
			</button>

			{state === "erro" && (
				<p role="alert" className="mt-2 text-sm text-red-600">
					Nao conseguimos enviar. Tente novamente.
				</p>
			)}
		</form>
	);
}
