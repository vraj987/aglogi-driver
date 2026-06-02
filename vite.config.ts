import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import path from "path";

export default defineConfig(({ mode }) => {
  // Load env variables based on mode (development/production)

  return {
    plugins: [
      TanStackRouterVite({ routesDirectory: "./src/routes" }),
      react(),
      tailwindcss(),
      tsconfigPaths(),
    ],
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
    base: "/",
    // base: "/aglogi/customerapp/",
    build: {
      outDir: "dist",
    },
  };
});