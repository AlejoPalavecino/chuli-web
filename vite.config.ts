import { defineConfig } from "vite";
// base relativa: el sitio funciona en la raíz de un dominio o en una subcarpeta.
export default defineConfig({ base: "./", build: { target: "es2022", chunkSizeWarningLimit: 700 } });
