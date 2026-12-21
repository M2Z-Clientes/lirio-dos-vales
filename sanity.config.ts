import { visionTool } from "@sanity/vision"
import { defineConfig } from "sanity"
import { GtmTool } from "./src/sanity/GtmTool"
import { presentationTool } from "sanity/presentation"
import { structureTool } from "sanity/structure"
import { apiVersion, dataset, projectId } from "./src/sanity/env"
import { resolve } from "./src/sanity/presentation"
import { SINGLETONS, schemaTypes } from "./src/sanity/schemaTypes"
import { structure } from "./src/sanity/structure"

/** Únicas ações num documento único: sem duplicar nem apagar. */
const ACOES_SINGLETON = new Set(["publish", "discardChanges", "restore"])

export default defineConfig({
  basePath: "/studio",
  projectId,
  dataset,
  title: "Conteúdo do site",
  schema: {
    types: schemaTypes,
    templates: (templates) => templates.filter(({ schemaType }) => !SINGLETONS.has(schemaType)),
  },
  document: {
    actions: (actions, { schemaType }) =>
      SINGLETONS.has(schemaType) ? actions.filter(({ action }) => action && ACOES_SINGLETON.has(action)) : actions,
  },
  tools: (prev) => [...prev, { name: "gtm", title: "Container GTM", component: GtmTool }],
  plugins: [
    structureTool({ structure }),
    presentationTool({
      title: "Pré-visualização",
      resolve,
      previewUrl: { previewMode: { enable: "/api/draft-mode/enable", disable: "/api/draft-mode/disable" } },
    }),
    visionTool({ defaultApiVersion: apiVersion }),
  ],
})
