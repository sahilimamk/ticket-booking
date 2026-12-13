import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    proxy: { "/api": `http://localhost:${process.env.BACKEND_PORT ?? 3000}` },
  },
});
