import type { StructureBuilder, StructureResolver } from "sanity/structure";
import { IconeDeIntegracoes } from "./IconeDeIntegracoes";
import { PaginaDeIntegracoes } from "./PaginaDeIntegracoes";

function singleton(S: StructureBuilder, type: string, title: string) {
	return S.listItem()
		.title(title)
		.id(type)
		.schemaType(type)
		.child(S.document().schemaType(type).documentId(type).title(title));
}

/**
 * Item do menu lateral que mostra o estado das integrações externas.
 *
 * Não é documento: não tem schema nem vai para o dataset. É só uma página no
 * pane do Studio, buscando o estado em `/api/integracoes` (o bundle do Studio
 * não vê segredo nem o `PUBLIC_GTM_ID` do build).
 *
 * O **aviso** mora no ícone do item (`IconeDeIntegracoes`): o `structure` roda no
 * build e não conhece o estado, mas o ícone é montado no navegador e consulta o
 * endpoint. Assim o editor vê que há algo desligado sem abrir a página — e a
 * página não muda.
 */
function integracoes(S: StructureBuilder) {
	return S.listItem()
		.title("Integrações")
		.id("integracoes")
		.icon(IconeDeIntegracoes)
		// Sem `showIcon` o Sanity **não monta** o ícone (`showIcons ?? false` na
		// lista): o componente nunca rodava, e por isso nenhuma cor aplicava.
		.showIcon(true)
		.child(S.component(PaginaDeIntegracoes).id("integracoes-pagina").title("Integrações"));
}

/** Menu lateral do Studio: o editor vê o site na ordem em que ele pensa nele. */
export const structure: StructureResolver = (S) =>
	S.list()
		.title("Conteúdo")
		.items([
			singleton(S, "settings", "Configurações do site"),
			singleton(S, "header", "Cabeçalho"),
			singleton(S, "footer", "Rodapé"),
			S.divider(),
			singleton(S, "home", "Home"),
			S.documentTypeListItem("page").title("Páginas"),
			S.documentTypeListItem("lp").title("Landing pages"),
			S.divider(),
			// O formulário é documento: os campos (e as colunas) se editam aqui, não
			// no bloco da página. O bloco só escolhe qual formulário usar.
			S.documentTypeListItem("form").title("Formulários"),
			S.divider(),
			// Estado das integrações (CRM e medição): só leitura, direto do servidor.
			integracoes(S),
		]);
