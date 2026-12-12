import { defineConfig } from "vite";
import logseqPlugin from "vite-plugin-logseq";

export default defineConfig({
  plugins: [logseqPlugin()],
  base: "./",
  build: { outDir: "dist", emptyOutDir: true, target: "es2020" },
  server: {
    host: "127.0.0.1",
    // 8080 is the default of five sibling plugins and 8090 is OutlineCanvas; vite falls back silently when a port is
    // taken, which loads a different plugin into Logseq. strictPort makes a collision fail loudly.
    port: 8092,
    strictPort: true,
    cors: true,
  },
});
