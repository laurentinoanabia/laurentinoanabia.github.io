import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import pacote from "./package.json" with { type: "json" };

// O app é publicado na raiz de laurentinoanabia.github.io; o portfólio fica em /portfolio/.
export default defineConfig(({ command }) => ({
  base: "/",
  define: {
    __VERSAO__: JSON.stringify(pacote.version),
    // Prévia sem banco: só no servidor de desenvolvimento. Substituído por `false` no build, que então
    // descarta todo o código da prévia.
    __PREVIA__: JSON.stringify(command === "serve" && process.env.VITE_PREVIA === "1"),
  },
  plugins: [react(), tailwindcss()],
  build: { outDir: "dist", sourcemap: false },
  test: { environment: "jsdom", globals: false },
}));
