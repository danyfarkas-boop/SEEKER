import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: process.env.BASE_PATH || "/",
  define: {
    "import.meta.env.VITE_BETA_FULL_ACCESS": JSON.stringify("true"),
  },
  plugins: [react({ jsxImportSource: "@/locales" }), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
    dedupe: ["react", "react-dom"],
  },
  build: {
    outDir: "dist/public",
    emptyOutDir: true,
    sourcemap: false,
    minify: "esbuild",
  },
});
