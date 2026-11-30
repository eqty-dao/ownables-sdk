import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@\//,
        replacement: `${path.resolve(__dirname, "src")}/`,
      },
    ],
  },
  server: {
    port: 3000,
    fs: {
      allow: [
        path.resolve(__dirname),
      ],
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.letsrunit/**']
    },
    watch: {
      ignored: ["**/.letsrunit/**"],
    }
  },
  test: {
    setupFiles: ["./src/test/setup.ts"],
    environment: "jsdom",
    globals: true,
    server: {
      deps: {
        // Published Ownables packages use extensionless internal ESM imports.
        inline: [
          "@ownables/adapter-viem",
          "@ownables/builder",
          "@ownables/core",
          "@ownables/platform-browser",
        ],
      },
    },
  },
});
