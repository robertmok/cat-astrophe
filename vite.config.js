import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the site at /<repo-name>/ — keep this in sync with
  // the repository name (or set to '/' for a <username>.github.io repo).
  base: '/cat-astrophe/',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
});
