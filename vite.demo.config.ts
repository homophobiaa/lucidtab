/** The page as a website anybody can try: npm run demo. Published by .github/workflows/demo.yml. */
import { defineConfig } from 'vite';
import base from './vite.config';

export default defineConfig({
  root: 'demo',
  base: './',
  publicDir: '../public',
  oxc: base.oxc,
  build: { target: 'es2023', outDir: '../.tmp/demo', emptyOutDir: true, assetsInlineLimit: 0 },
});
