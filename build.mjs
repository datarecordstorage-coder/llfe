import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
const read = (file) => readFileSync(file, 'utf8');
const lib = (name) => 'node_modules/' + name + '/';
const credits =
  ['three', 'three-legacy', 'lucide', '@js-temporal/polyfill', 'jsbi', '@fontsource-variable/inter']
    .map((n) => n + '\n' + read(lib(n) + 'LICENSE'))
    .join('\n\n') +
  '\n' +
  read(lib('astronomy-engine') + 'esm/astronomy.js').split('*/')[0];

const portable = process.argv.includes('--portable');
const blob = (path, kind) => 'data:' + kind + ';base64,' + readFileSync(path).toString('base64');
const fontPath = lib('@fontsource-variable/inter') + 'files/inter-latin-wght-normal.woff2';
const font = portable ? blob(fontPath, 'font/woff2') : './assets/inter.woff2';
const webp = (path) => (portable ? blob(path, 'image/webp') : './' + path);
const morning = webp('data/morning.webp');
const posters = Array.from({ length: 15 }, (_, i) => {
  const file = 'data/posters/' + i + '.webp';
  if (!existsSync(file)) return '';
  const selector = i ? '#exhibit-' + i + '.no-gl' : '#clock-piece.still-clock';
  return selector + '{--' + (i ? 'plate' : 'poster') + ':url(' + webp(file) + ')}';
}).join('\n');
const css =
  read('src/style.css').replace('__FONT__', font) +
  read('src/journal.css').replace('__MORNING__', morning) +
  posters;
const legacy = read('src/classic.html').replace('__CLASSIC_THREE__', () =>
  read(lib('three-legacy') + 'build/three.min.js'),
);
const clock = (
  await build({
    entryPoints: ['src/clock-worker.mjs'],
    bundle: true,
    write: false,
    minify: true,
    target: 'es2022',
    legalComments: 'none',
  })
).outputFiles[0].text;
const clockId = createHash('sha256').update(clock).digest('hex').slice(0, 12);
const prep = (
  await build({
    entryPoints: ['src/prep-worker.mjs'],
    bundle: true,
    write: false,
    minify: true,
    target: 'es2022',
    legalComments: 'none',
  })
).outputFiles[0].text;
const prepId = createHash('sha256').update(prep).digest('hex').slice(0, 12);
const { outputFiles } = await build({
  entryPoints: ['src/main.mjs'],
  minify: true,
  bundle: true,
  write: false,
  target: 'es2022',
  legalComments: 'none',
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.glb': 'binary' },
  plugins: portable
    ? []
    : [
        {
          name: 'static-maps',
          setup(ctx) {
            ctx.onLoad({ filter: /\.(jpg|png)$/ }, (args) => ({
              contents: 'export default "./data/' + args.path.split(/[\\/]/).pop() + '"',
              loader: 'js',
            }));
          },
        },
      ],
  define: {
    PREP_CODE: portable ? JSON.stringify(prep) : 'null',
    PREP_URL: JSON.stringify('./assets/prep.js?v=' + prepId),
    CLOCK_CODE: portable ? JSON.stringify(clock) : 'null',
    CLOCK_URL: JSON.stringify('./assets/clock.js?v=' + clockId),
    CLASSIC: portable ? JSON.stringify(legacy) : 'window.__classic',
  },
});
const script = outputFiles[0].text;
let page = read('src/page.html')
  .replace('<body>', () => '<body class="reading">' + read('src/journal.html'))
  .replace('__STYLE__', () => css);
if (portable) {
  page = page.replace('__SCRIPT__', () => script.replace(/<\/script/gi, '<\\/script'));
  writeFileSync('standalone.html', page + '\n<!--\n' + credits.replaceAll('--', '—') + '\n-->\n');
  console.log('Built standalone.html');
} else {
  const revision = createHash('sha256').update(script).digest('hex').slice(0, 12);
  mkdirSync('assets', { recursive: true });
  copyFileSync(fontPath, 'assets/inter.woff2');
  writeFileSync('assets/life.js', script);
  writeFileSync('assets/clock.js', clock);
  writeFileSync('assets/prep.js', prep);
  writeFileSync('assets/classic.js', 'window.__classic=' + JSON.stringify(legacy));
  writeFileSync('assets/NOTICE.txt', credits);
  page = page.replace(
    '<script>__SCRIPT__</script>',
    `<script>
    if (location.hash==='#classic'||new URLSearchParams(location.search).has('d')) {
      document.write('<script src="./assets/classic.js"><\\/script>');
    }
    </script><script src="./assets/life.js?v=${revision}"></script>`,
  );
  writeFileSync('index.html', page);
  console.log('Built index.html and assets');
}
