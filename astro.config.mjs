import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://work.souletter.com",
  output: "static",
  trailingSlash: "always",
  markdown: {
    shikiConfig: {
      theme: "github-dark",
      wrap: true,
    },
  },
});
