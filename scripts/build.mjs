import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
await cp('index.html', 'dist/index.html');
await build({
  entryPoints: { app: 'src/main.tsx' }, outdir: 'dist', bundle: true, format: 'esm',
  jsx: 'automatic', minify: true, target: 'es2022',
  external: ['*.ttf', '*.woff2'], // fonts are copied from public/ and resolved next to app.css
  define: { 'process.env.NODE_ENV': '"production"' },
});
const need = ['Vazirmatn-Regular.woff2', 'Vazirmatn-Bold.woff2', 'Vazirmatn-ExtraBold.woff2', 'Cinzel-Variable.woff2', 'Manrope-Variable.woff2'];
const missing = need.filter(f => !existsSync(`public/fonts/${f}`));
if (missing.length) console.warn('WARNING: font files not bundled (add them to public/fonts, see README):', missing.join(', '));
console.log('built -> dist/');
