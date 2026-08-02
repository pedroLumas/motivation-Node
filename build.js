#!/usr/bin/env node
/**
 * Liquidstand - script de construccion.
 *
 * Toma los fuentes modulares de src/ y los inlina en un unico archivo HTML
 * autocontenido en dist/. Sin dependencias: solo Node.
 *
 * Por que un solo archivo: el producto se demuestra y se entrega desde un USB,
 * en una nave sin wifi. Un HTML suelto se abre con doble clic. Ademas, los
 * modulos ES (`type="module"`) estan bloqueados por CORS bajo file://, asi que
 * el bundle se emite como un unico script clasico.
 *
 *   node build.js            construye una vez
 *   node build.js --watch    reconstruye al guardar
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

/** Hojas de estilo del editor, en orden de cascada. */
const CSS_FILES = [
  'css/tokens.css',
  'css/glass.css',
  'css/app.css',
];

/**
 * Assets del catalogo generado. No son parte del editor: se embeben como
 * cadenas para que render.js pueda escupirlos dentro del sitio exportado.
 */
const EMBEDDED = {
  catalogCss: 'catalog/catalog.css',
  catalogJs: 'catalog/catalog.js',
};

/** Modulos del editor. El orden importa: no hay resolucion de dependencias. */
const JS_FILES = [
  'js/sha256.js',
  'js/i18n.js',
  'js/model.js',
  'js/csv.js',
  'js/media.js',
  'js/store.js',
  'js/theme.js',
  'js/license.js',
  'js/zip.js',
  'js/seo.js',
  'js/render.js',
  'js/exporter.js',
  'js/ui/components.js',
  'js/ui/tienda.js',
  'js/ui/productos.js',
  'js/ui/disenio.js',
  'js/ui/seo-panel.js',
  'js/ui/exportar.js',
  'js/ui/shell.js',
  'js/app.js',
];

/** Paginas sueltas que se copian tal cual a dist/. */
const STANDALONE = [
  ['sales/venta.html', 'venta.html'],
  ['tools/licencias.html', 'licencias.html'],
];

function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8');
}

function banner(rel) {
  return `\n/* ===== ${rel} ===== */\n`;
}

/**
 * El catalogo generado necesita SHA-256 por su cuenta: el codigo profesional que
 * descifra los precios se comprueba dentro del sitio exportado, que puede acabar
 * en un hosting sin https (donde crypto.subtle no existe). En vez de duplicar el
 * algoritmo a mano, se inyecta el mismo fuente que usa el editor.
 */
function resolveInjections(src) {
  return src
    .replace(/\/\*@inject:sha256\*\//g, () => {
      const sha = read('js/sha256.js');
      // sha256.js se autoinstala en window; dentro del catalogo se necesita como
      // variable local, de ahi el envoltorio.
      return 'var LSHash = (function () { var window = {};\n' + sha + '\nreturn window.LSHash; })();';
    })
    // El generador de claves comparte el MISMO license.js que el editor. Si
    // duplicase el algoritmo o el secreto, acabarian divergiendo y emitiria
    // claves que la aplicacion rechaza.
    .replace(/\/\*@inject:license\*\//g, () => {
      return read('js/sha256.js') + '\n' +
        'window.LS = window.LS || {};\n' +
        read('js/license.js');
    });
}

function buildEmbedModule() {
  const entries = Object.entries(EMBEDDED)
    .map(([key, rel]) => `    ${key}: ${JSON.stringify(resolveInjections(read(rel)))}`)
    .join(',\n');
  return `(function () {\n  'use strict';\n  var LS = window.LS || (window.LS = {});\n  LS.EMBED = {\n${entries}\n  };\n})();\n`;
}

function build() {
  const started = Date.now();

  const css = CSS_FILES.map((rel) => `/* ===== ${rel} ===== */\n` + read(rel)).join('\n');
  const js =
    banner('js/__embed.js') +
    buildEmbedModule() +
    JS_FILES.map((rel) => banner(rel) + read(rel)).join('\n');

  const shell = read('index.html');
  if (!shell.includes('<!--@css-->') || !shell.includes('<!--@js-->')) {
    throw new Error('src/index.html debe contener los marcadores <!--@css--> y <!--@js-->');
  }

  // Un "</script>" dentro del JS cerraria la etiqueta contenedora antes de tiempo.
  const safeJs = js.replace(/<\/script>/gi, '<\\/script>');

  const out = shell
    .replace('<!--@css-->', () => `<style>\n${css}\n</style>`)
    .replace('<!--@js-->', () => `<script>\n${safeJs}\n</script>`);

  fs.mkdirSync(DIST, { recursive: true });
  fs.writeFileSync(path.join(DIST, 'liquidstand.html'), out);

  for (const [from, to] of STANDALONE) {
    fs.writeFileSync(path.join(DIST, to), resolveInjections(read(from)));
  }

  const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
  console.log(`dist/liquidstand.html  ${kb} kB  (${Date.now() - started} ms)`);
  for (const [, to] of STANDALONE) console.log(`dist/${to}`);
}

function watch() {
  const dirs = new Set([SRC]);
  for (const rel of [...CSS_FILES, ...JS_FILES, ...Object.values(EMBEDDED), ...STANDALONE.map((s) => s[0])]) {
    dirs.add(path.dirname(path.join(SRC, rel)));
  }
  let timer = null;
  for (const dir of dirs) {
    fs.watch(dir, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          build();
        } catch (err) {
          console.error('Error de construccion:', err.message);
        }
      }, 60);
    });
  }
  console.log('Vigilando src/ ...');
}

build();
if (process.argv.includes('--watch')) watch();
