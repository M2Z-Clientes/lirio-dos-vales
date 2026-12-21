import { useState } from "react"
import { montarContainer, resolverIds, serializarContainer, type IdsCliente } from "@/lib/tracking/gtm-container"

const CAMPOS: { chave: keyof IdsCliente; rotulo: string; exemplo: string }[] = [
  { chave: "ga4", rotulo: "GA4 ID", exemplo: "G-AB12CD34" },
  { chave: "adsId", rotulo: "Google Ads ID", exemplo: "123456789" },
  { chave: "adsLabel", rotulo: "Google Ads Label", exemplo: "AbCDefGhIjK" },
  { chave: "pixel", rotulo: "Meta Pixel ID", exemplo: "123456789012345" },
]

/** Baixa o container de importação. Os nomes dos botões não entram neste arquivo. */
export function GtmTool() {
  const [ids, setIds] = useState<IdsCliente>({})
  const [erros, setErros] = useState<string[]>([])

  function baixar() {
    const { erros: achados } = resolverIds(ids)
    setErros(achados)
    if (achados.length) return

    const blob = new Blob([serializarContainer(montarContainer(ids))], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "gtm-container.json"
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        baixar()
      }}
      style={{ display: "grid", gap: "1rem", maxWidth: 420, margin: "2rem auto" }}
    >
      <p style={{ margin: 0 }}>
        Gera o container padrão do site. Um campo em branco sai como PREENCHER: a tag falha no Preview em vez de
        enviar o dado para outra conta. O nome de cada botão fica no campo do link, não aqui.
      </p>
      {CAMPOS.map((campo) => (
        <label key={campo.chave} style={{ display: "grid", gap: "0.25rem" }}>
          {campo.rotulo}
          <input
            value={ids[campo.chave] ?? ""}
            placeholder={campo.exemplo}
            autoComplete="off"
            onChange={(event) => setIds((atual) => ({ ...atual, [campo.chave]: event.target.value }))}
            style={{ padding: "0.5rem" }}
          />
        </label>
      ))}
      {erros.length > 0 && (
        <ul style={{ margin: 0, color: "#b42318" }}>
          {erros.map((erro) => (
            <li key={erro}>{erro}</li>
          ))}
        </ul>
      )}
      <button type="submit" style={{ padding: "0.6rem 1rem" }}>
        Baixar container
      </button>
    </form>
  )
}
