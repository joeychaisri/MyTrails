import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "fs";
// https://vitejs.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  // Previews can be served from a sub-path (VITE_BASE=/some-path/); default is the site root.
  base: process.env.VITE_BASE || "/",
  server: {
    host: "::",
    port: 8080,
    https: command === "serve" && !isPreview ? {
      key: fs.readFileSync(path.resolve(__dirname, "key.pem")),
      cert: fs.readFileSync(path.resolve(__dirname, "cert.pem")),
    } : undefined,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
