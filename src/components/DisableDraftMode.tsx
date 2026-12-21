import { useIsPresentationTool } from "@sanity/visual-editing/react"

/** Sai do rascunho quando a página foi aberta fora do iframe do Presentation. */
export function DisableDraftMode() {
  const isPresentationTool = useIsPresentationTool()
  if (isPresentationTool !== false) return null

  return (
    <a
      href="/api/draft-mode/disable"
      className="fixed right-4 bottom-4 z-50 rounded-full bg-neutral-900 px-4 py-2 text-sm text-white"
    >
      Sair da pré-visualização
    </a>
  )
}
