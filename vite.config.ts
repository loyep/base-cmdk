import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = import.meta.dirname;

export default defineConfig({
  root: resolve(root, "playground"),
  plugins: [react()],
  resolve: {
    alias: {
      "base-cmdk": resolve(root, "src/index.ts"),
    },
  },
  build: {
    outDir: resolve(root, "playground-dist"),
    emptyOutDir: true,
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
});
