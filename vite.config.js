import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// default  dist/          the site server/index.js hosts, with online rooms
// pages    index.html     the finished one-file game at the top of the repo, which GitHub Pages publishes
// single   dist-single/   one self-contained page for previews (no headset option)
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
// The page lives in web/, the code beside it in src/: let the dev server find it.
const srcBeside = { name: 'src-beside-web', configureServer: (s) => { s.middlewares.use((req, res, next) => { if (req.url.startsWith('/src/')) req.url = '/@fs' + at('.').replace(/\/$/, '') + req.url; next(); }); } };
export default defineConfig(({ mode }) => {
  const one = mode === 'single' || mode === 'pages';
  return {
    root: at('web'), base: './', publicDir: false,
    plugins: [srcBeside, ...(one ? [viteSingleFile()] : [])],
    build: { outDir: at(mode === 'pages' ? '.' : mode === 'single' ? 'dist-single' : 'dist'), emptyOutDir: mode !== 'pages', assetsInlineLimit: one ? 1e8 : 4096, chunkSizeWarningLimit: 2000 },
    server: { host: true, fs: { allow: [at('.')] }, proxy: { '/ws': { target: 'ws://localhost:8080', ws: true } } },
  };
});
