import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import pacote from "./package.json" with { type: "json" };

// O app é publicado na raiz de laurentinoanabia.github.io; o portfólio fica em /portfolio/.
export default defineConfig({
  base: "/",
  define: { __VERSAO__: JSON.stringify(pacote.version) },
  plugins: [react(), tailwindcss()],
  build: { outDir: "dist", sourcemap: false },
  test: { environment: "jsdom", globals: false },
});
