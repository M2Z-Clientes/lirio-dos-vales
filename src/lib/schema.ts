import { z } from "zod";

/**
 * Regras de formulário do projeto.
 *
 * O formulário em si (quais campos tem, a que campo do GoHighLevel cada um vai)
 * é criado no Studio, no documento **Formulário**. Aqui ficam só as regras que
 * valem para todos: um `form` de identificação e o tamanho máximo de um texto.
 *
 * O valor enviado em `form` vai para DOIS destinos, e é o mesmo nos dois:
 *   GA4 → parâmetro `form_name`
 *   GHL → campo personalizado de formulário
 * É o que permite cruzar o relatório do GA4 com o do GoHighLevel.
 */

/** Teto de texto livre: o suficiente para uma mensagem, e não para um dump. */
const MAX_TEXTO = 2000;

/**
 * O corpo de um envio. `form` identifica o documento do Studio; todo o resto é
 * campo do formulário, validado no servidor contra a definição do Sanity
 * (`validarValores` em `formulario.ts`), porque o formulário muda sem deploy.
 */
export const leadSchema = z
	.object({
		form: z.string().min(1, "formulario ausente"),
	})
	.catchall(z.string().max(MAX_TEXTO, "texto longo demais"));

export type Lead = z.infer<typeof leadSchema>;

/** Falta de campo obrigatório, com o nome que o browser usa no corpo. */
export type ErroDeCampo = Record<string, string>;
