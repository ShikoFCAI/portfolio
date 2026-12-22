import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  build: {
    // Three.js lives in the lazily-loaded Drive Mode chunk on purpose.
    chunkSizeWarningLimit: 800,
  },
});
