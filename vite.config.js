import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `npm run build` makes the site the server hosts. `vite build --mode single` makes one self-contained page.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', assetsInlineLimit: mode === 'single' ? 1e8 : 4096, chunkSizeWarningLimit: 2000 },
  server: { host: true, proxy: { '/ws': { target: 'ws://localhost:8080', ws: true } } },
}));
