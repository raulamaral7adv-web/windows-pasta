import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['src/app.jsx'],
  bundle: true,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  target: ['es2020'],
  charset: 'utf8',
  legalComments: 'inline',
  write: false,
});
const [template, css] = await Promise.all([
  readFile('src/index.html', 'utf8'),
  readFile('src/style.css', 'utf8'),
]);
const script = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = template.replace('/* INLINE_CSS */', () => css).replace('/* INLINE_JS */', () => script);
await writeFile('index.html', page);
await writeFile('.nojekyll', '');
