// npm run build -> docs/ (plain static files; GitHub Pages can serve that folder as is)
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('docs', { recursive: true, force: true }); mkdirSync('docs/fonts', { recursive: true });
cpSync('static', 'docs', { recursive: true });
for (const f of ['index.html', 'style.css']) cpSync('src/' + f, 'docs/' + f);
for (const [pkg, w, name] of [['barlow-condensed', 600, 'condensed'], ['barlow', 400, 'barlow'], ['barlow', 600, 'barlow'], ['bagel-fat-one', 400, 'bagel'], ['space-mono', 400, 'mono']])
  cpSync(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`, `docs/fonts/${name}-${w}.woff2`);
await build({ entryPoints: ['src/app.js'], outdir: 'docs', bundle: true, splitting: true, format: 'esm', minify: true, target: ['safari17.5', 'chrome123'], legalComments: 'none', logLevel: 'warning' });
writeFileSync('docs/.nojekyll', '');
const files = readdirSync('docs', { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name !== '.nojekyll')
  .map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').replace(/^docs\//, '')).sort();
const hash = createHash('sha256'); for (const f of files) hash.update(f).update(readFileSync('docs/' + f));
writeFileSync('docs/sw.js', readFileSync('src/sw.js', 'utf8').replace('__HASH__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...files])));
console.log(files.length, 'files built');
