// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://svgwire.com',
  trailingSlash: 'never',
  integrations: [react(), sitemap()],
  vite: {
    // Keep the development JSX runtime separate from the build optimizer.
    cacheDir: process.argv.includes('dev') ? 'node_modules/.vite-svgwire-dev' : 'node_modules/.vite',
    plugins: [tailwindcss()],
  },
});
