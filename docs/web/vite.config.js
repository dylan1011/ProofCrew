import fs from 'node:fs';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// The facts of the site (version, package, docs pages) come from docs/build/website.ts in one JSON file.
const facts = () => ({
  name: 'site-facts',
  resolveId: (id) => (id === 'virtual:site' ? '\0site' : null),
  load(id) {
    if (id !== '\0site') return null;
    const file = process.env.SITE_FACTS;
    if (!file) throw new Error('Run "npm run website" in the main folder. It gives the facts to this build.');
    this.addWatchFile(file);
    return `export default ${fs.readFileSync(file, 'utf8')}`;
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), facts()],
  build: {
    outDir: process.env.SITE_OUT ?? 'dist', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, modulePreload: false,
    rollupOptions: { output: { entryFileNames: 'app.js', chunkFileNames: '[name].js', assetFileNames: (a) => (a.names?.[0]?.endsWith('.css') ? 'app.css' : '[name][extname]') } },
  },
});
