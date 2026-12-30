import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { ROUTE_META, applyRouteMeta } from "./scripts/route-meta.mjs"

// Gives each public page its own HTML file with its own title, description and
// canonical address, so search engines don't treat it as a homepage duplicate.
function routeHtml(): Plugin {
  let outDir = "dist"
  return {
    name: "route-html",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const template = readFileSync(path.join(outDir, "index.html"), "utf8")
      for (const route of Object.keys(ROUTE_META)) {
        const dir = path.join(outDir, route)
        mkdirSync(dir, { recursive: true })
        writeFileSync(path.join(dir, "index.html"), applyRouteMeta(template, route))
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), routeHtml()],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
