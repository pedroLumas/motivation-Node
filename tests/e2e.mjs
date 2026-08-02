/**
 * Extremo a extremo: activar licencia, exportar el sitio y el archivo unico, y
 * validar lo que sale con herramientas de verdad (unzip, xmllint) en vez de
 * fiarnos de lo que dice la propia aplicacion.
 *
 *   node tests/e2e.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const FILE = 'file://' + path.resolve('dist/liquidstand.html');
const CHROME = process.env.LS_CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const SHOTS = path.resolve('tests/shots');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-e2e-'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  FALLO:', m); } };
const sh = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', ...o });

fs.mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();

const errors = [];
const external = [];
page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) external.push(r.url()); });

await page.goto(FILE);
await page.waitForFunction(() => window.__lsReady, { timeout: 30000 });

// ── Contraste de los temas ────────────────────────────────────────────────
/* Cada preset tiene que ser legible en los DOS esquemas. El interruptor claro/
   oscuro esta en la cabecera de todos los catalogos y mucha gente lleva el
   movil en oscuro, asi que un preset claro acabara viendose en oscuro si o si.
   Se compone el cristal sobre el fondo y se mide el contraste real del texto. */
console.log('\n=== Contraste de los temas ===\n');

const contrast = await page.evaluate(() => {
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s.trim());
    if (m) {
      const p = m[1].split(',').map((x) => parseFloat(x));
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    const h = s.trim().replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const over = (fg, bg) => ({
    r: fg.a * fg.r + (1 - fg.a) * bg.r,
    g: fg.a * fg.g + (1 - fg.a) * bg.g,
    b: fg.a * fg.b + (1 - fg.a) * bg.b, a: 1,
  });
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const style = document.createElement('style');
  document.head.appendChild(style);
  const out = [];

  Object.keys(window.LS.theme.PRESETS).forEach((id) => {
    ['light', 'dark'].forEach((scheme) => {
      const theme = window.LS.theme.preset(id);
      style.textContent = window.LS.theme.themeToCss(theme);
      document.documentElement.setAttribute('data-theme', scheme);
      const cs = getComputedStyle(document.documentElement);
      const fg = parse(cs.getPropertyValue('--c-fg'));
      const bg = parse(cs.getPropertyValue('--c-bg'));
      const glass = parse(cs.getPropertyValue('--c-glass'));
      const acc = parse(cs.getPropertyValue('--c-accent'));
      const accInk = parse(cs.getPropertyValue('--c-accent-ink'));
      const surface = over(glass, bg);
      out.push({
        id, scheme,
        onCard: +ratio(fg, surface).toFixed(2),
        onPage: +ratio(fg, bg).toFixed(2),
        onAccent: +ratio(accInk, acc).toFixed(2),
      });
    });
  });

  document.documentElement.removeAttribute('data-theme');
  style.remove();
  return out;
});

contrast.forEach((r) => {
  const bad = r.onCard < 4.5 || r.onPage < 4.5 || r.onAccent < 4.5;
  if (bad) console.log(`  ${r.id}/${r.scheme}: tarjeta ${r.onCard} página ${r.onPage} acento ${r.onAccent}`);
  ok(r.onCard >= 4.5, `texto ilegible sobre la tarjeta en ${r.id}/${r.scheme} (${r.onCard}:1)`);
  ok(r.onPage >= 4.5, `texto ilegible sobre el fondo en ${r.id}/${r.scheme} (${r.onPage}:1)`);
  ok(r.onAccent >= 4.5, `texto ilegible sobre el color de acento en ${r.id}/${r.scheme} (${r.onAccent}:1)`);
});
console.log(`  ${contrast.length} combinaciones preset × esquema comprobadas`);

console.log('\n=== Licencia ===\n');

// La demo no debe poder exportar el sitio: es la funcion de pago.
const demoBlocked = await page.evaluate(() => window.LS.license.can('siteExport'));
ok(demoBlocked === false, 'la demo NO debería poder exportar el sitio web');
await page.evaluate(async () => {
  try {
    await window.LS.exporter.exportSite(window.LS.store.project, {});
    window.__siteRejected = false;
  } catch (e) { window.__siteRejected = true; }
});
ok(await page.evaluate(() => window.__siteRejected), 'exportSite debería rechazar en modo demo');

/* Los topes de la demo tienen que dejar sitio POR ENCIMA del catálogo de
   ejemplo. Si no, el cliente no puede meter ni una prenda suya sin borrar antes
   las de muestra, que es exactamente lo que se hace en la visita comercial. */
const demoRoom = await page.evaluate(() => {
  const caps = window.LS.license.caps;
  const p = window.LS.store.project;
  return {
    products: p.products.length, maxProducts: caps.maxProducts,
    cats: p.categories.length, maxCats: caps.maxCategories,
    blockedNow: window.LS.license.limitReason(p),
  };
});
ok(demoRoom.maxProducts > demoRoom.products,
   `la demo debe permitir añadir sobre el catálogo de ejemplo (${demoRoom.products}/${demoRoom.maxProducts})`);
ok(demoRoom.maxCats > demoRoom.cats,
   `la demo debe permitir añadir categorías (${demoRoom.cats}/${demoRoom.maxCats})`);
ok(demoRoom.blockedNow === null, 'la demo no debería estar bloqueada nada más arrancar');
// ...pero sí tiene que topar en algún momento, o no hay motivo para comprar.
const demoCaps = await page.evaluate(() => {
  const p = window.LS.store.project;
  const before = p.products.length;
  while (p.products.length < 40) p.products.push(window.LS.model.newProduct({}));
  const blocked = window.LS.license.limitReason(p);
  p.products.length = before;
  return blocked;
});
ok(typeof demoCaps === 'string' && demoCaps.length > 0, 'la demo debería topar al pasarse del límite');

// La demo exporta el archivo único, pero con marca de agua: es el mecanismo de venta.
const demoMark = await page.evaluate(async () => {
  const r = await window.LS.exporter.exportSingle(window.LS.store.project, { quality: 0.4 });
  return (await r.blob.text()).includes('c-demo');
});
ok(demoMark, 'el archivo único de la demo debería llevar marca de agua');

const licence = await page.evaluate(() => {
  const name = 'Textiles Lin Hermanos S.L.';
  const key = window.LS.license.generate(name, 'pro');
  const wrongName = window.LS.license.verify('Otra Empresa S.L.', key);
  const good = window.LS.license.activate(name, key);
  window.LS.ui.refreshLicenceUi();
  return { key, wrongNameRejected: wrongName === null, tier: good && good.tier };
});
ok(licence.wrongNameRejected, 'una clave usada con otro nombre debería rechazarse');
ok(licence.tier === 'pro', 'la clave Pro no ha activado el nivel Pro');
ok(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/.test(licence.key),
   'la clave debería ser base32 de Crockford en 4 grupos: ' + licence.key);
console.log('  clave generada:', licence.key);

const canNow = await page.evaluate(() => window.LS.license.can('siteExport'));
ok(canNow === true, 'tras activar Pro debería poder exportar el sitio');

// ── Exportar sitio ────────────────────────────────────────────────────────
console.log('\n=== Exportar sitio web ===\n');

const zipPath = path.join(tmp, 'sitio.zip');
const dl = page.waitForEvent('download', { timeout: 120000 });
await page.evaluate(async () => {
  const r = await window.LS.exporter.exportSite(window.LS.store.project, {});
  window.__siteInfo = { pages: r.pages, images: r.images, size: r.blob.size };
  window.LS.exporter.download(r.blob, r.filename);
});
await (await dl).saveAs(zipPath);
const siteInfo = await page.evaluate(() => window.__siteInfo);
console.log(`  ${siteInfo.pages} páginas, ${siteInfo.images} imágenes, ${(siteInfo.size / 1048576).toFixed(2)} MB`);

const out = path.join(tmp, 'site');
sh('unzip', ['-qq', '-o', zipPath, '-d', out]);
ok(/No errors detected/.test(sh('unzip', ['-t', zipPath])), 'unzip -t rechaza el ZIP del sitio');

const has = (p) => fs.existsSync(path.join(out, p));
ok(has('index.html'), 'falta index.html en la raíz');
ok(has('robots.txt'), 'falta robots.txt');
ok(has('sitemap.xml'), 'falta sitemap.xml');
ok(has('assets/css/catalogo.css'), 'falta la hoja de estilo');
ok(has('assets/js/catalogo.js'), 'falta el script del catálogo');
ok(has('es/index.html') && has('zh/index.html') && has('en/index.html'), 'faltan las portadas por idioma');
ok(has('es/c/vestidos.html'), 'falta la página de categoría');
ok(has('es/p/vestido-midi-satinado-vf-1042.html'), 'falta la página de producto con su slug');
ok(has('zh/p/vestido-midi-satinado-vf-1042.html'), 'el slug del producto debe ser el mismo en los tres idiomas');

// sitemap
ok(/^\s*$/.test(sh('xmllint', ['--noout', path.join(out, 'sitemap.xml')])), 'sitemap.xml no está bien formado');
const sitemap = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
console.log(`  sitemap: ${locs.length} URLs`);
ok(locs.length > 40, 'el sitemap tiene sospechosamente pocas URLs');
const missing = locs.filter((u) => {
  const rel = u.replace(/^https?:\/\/[^/]+\//, '');
  return !has(rel.endsWith('/') ? rel + 'index.html' : rel);
});
ok(missing.length === 0, 'el sitemap apunta a archivos que no existen: ' + missing.slice(0, 3));
ok(/Sitemap:\s*https?:\/\/.+\/sitemap\.xml/.test(fs.readFileSync(path.join(out, 'robots.txt'), 'utf8')),
   'robots.txt debería declarar el sitemap');

// ── Validar el sitio en el navegador ──────────────────────────────────────
console.log('\n=== Sitio generado ===\n');

const sitePage = await ctx.newPage();
const siteExternal = [];
const siteErrors = [];
sitePage.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) siteExternal.push(r.url()); });
sitePage.on('pageerror', (e) => siteErrors.push(e.message));

await sitePage.goto('file://' + path.join(out, 'es/index.html'));
await sitePage.waitForTimeout(600);

const home = await sitePage.evaluate(() => {
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => {
    try { return JSON.parse(s.textContent); } catch (e) { return { PARSE_ERROR: e.message }; }
  });
  const alts = [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => l.hreflang);
  return {
    title: document.title,
    ldTypes: ld.map((x) => x['@type'] || 'PARSE_ERROR'),
    shop: ld.find((x) => x['@type'] === 'ClothingStore'),
    cards: document.querySelectorAll('.c-card').length,
    imgsWithAlt: [...document.querySelectorAll('.c-card img[alt]')].filter((i) => i.alt.trim()).length,
    totalImgs: document.querySelectorAll('.c-card .c-shot img:not(.c-alt)').length,
    canonical: document.querySelector('link[rel=canonical]')?.href,
    alts,
    og: document.querySelector('meta[property="og:title"]')?.content,
    lockedPrices: document.querySelectorAll('.c-locked').length,
  };
});

ok(!home.ldTypes.includes('PARSE_ERROR'), 'algún bloque JSON-LD no se puede parsear');
ok(home.ldTypes.includes('ClothingStore'), 'falta el JSON-LD de ClothingStore');
ok(home.ldTypes.includes('ItemList'), 'falta el JSON-LD de ItemList');
ok(home.shop?.address?.postalCode === '28947', 'la dirección del JSON-LD está incompleta');
ok(home.shop?.geo?.latitude, 'faltan las coordenadas en el JSON-LD');
ok(home.shop?.openingHoursSpecification?.length > 0, 'el horario no se ha convertido a openingHoursSpecification');
ok(home.cards === 14, 'la portada debería mostrar los 14 productos, muestra ' + home.cards);
ok(home.imgsWithAlt === home.totalImgs && home.totalImgs > 0, 'hay imágenes sin texto alternativo');
ok(['es', 'zh-Hans', 'en', 'x-default'].every((l) => home.alts.includes(l)), 'faltan hreflang: ' + home.alts);
ok(/^https:\/\/modalin\.example\/es\/$/.test(home.canonical || ''), 'canonical incorrecta: ' + home.canonical);
ok(home.og, 'falta og:title');
// La tienda de demo oculta los precios: no deben aparecer en ningun sitio.
ok(home.lockedPrices === 14, 'los precios deberían estar bloqueados en las 14 tarjetas');

/* Con los precios ocultos, ningun importe de PRODUCTO puede estar en el
   archivo, ni siquiera mirando el codigo fuente: es justo lo que falla al
   ocultarlos con CSS. Se comprueba contra los valores reales del proyecto, no
   con una expresion generica: "44" aparece en el color de acento (#d4467d) y en
   los slugs (tc-4402), y el minimo de pedido SI es publico a proposito, porque
   es una condicion comercial que la tienda quiere anunciar. */
const rawHome = fs.readFileSync(path.join(out, 'es/index.html'), 'utf8');
const secret = await page.evaluate(() => {
  const p = window.LS.store.project;
  const vals = [];
  p.products.forEach((x) => {
    [x.price.perPack, window.LS.model.unitPrice(x), x.price.rrp].forEach((v) => {
      if (v != null) vals.push(Number(v));
    });
  });
  return { vals: [...new Set(vals)], minOrder: p.shop.b2b.minOrderTotal };
});
const leaked = secret.vals.filter((v) => rawHome.includes(v.toFixed(2).replace('.', ',')));
ok(leaked.length === 0, 'PRECIO FILTRADO: importes de producto visibles en el HTML: ' + leaked.slice(0, 3));
ok(!/"perPack"\s*:\s*[\d.]/.test(rawHome), 'PRECIO FILTRADO: hay precios en claro dentro del payload');
ok(!/"(perUnit|rrp)"\s*:\s*[\d.]/.test(rawHome), 'PRECIO FILTRADO: precio unitario o PVP en claro');
ok(rawHome.includes(Number(secret.minOrder).toFixed(2).replace('.', ',')),
   'el pedido mínimo sí debería aparecer en el catálogo');
ok(/"priceBlob"\s*:\s*"[A-Za-z0-9+/=]{40,}"/.test(rawHome), 'los precios cifrados no viajan en el payload');

// La puerta de precios tiene que abrirse con el codigo correcto y solo con ese.
const gate = await sitePage.evaluate(() => {
  const D = window.LSDATA;
  const before = document.querySelectorAll('.c-locked').length;
  document.querySelector('[data-gate]')?.click();
  return { hasBlob: !!D.priceBlob, before };
});
ok(gate.hasBlob, 'el catálogo debería llevar los precios cifrados');

const unlock = await sitePage.evaluate(() => {
  const input = document.getElementById('cGateInput');
  const form = document.getElementById('cGateForm');
  input.value = 'INCORRECTO';
  form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  const wrongMsg = document.getElementById('cGateErr').textContent;
  input.value = 'MAYORISTA';
  form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  return { wrongMsg, unlocked: !!sessionStorage.getItem('ls.gate.' + window.LSDATA.id) };
});
ok(unlock.wrongMsg.length > 0, 'un código incorrecto debería mostrar un error');
ok(unlock.unlocked, 'el código correcto debería descifrar los precios');

/* Al acertar el código, el catálogo recarga la página para repintar con los
   precios ya visibles. Hay que dejar que esa recarga termine: si se navega
   encima, Chromium aborta la petición (ERR_ABORTED) y la prueba falla de
   forma intermitente. */
await sitePage.waitForLoadState('load');
await sitePage.waitForTimeout(300);

// Ficha de producto
await sitePage.goto('file://' + path.join(out, 'es/p/vestido-midi-satinado-vf-1042.html'));
await sitePage.waitForTimeout(400);
const prod = await sitePage.evaluate(() => {
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
  const p = ld.find((x) => x['@type'] === 'Product');
  const bc = ld.find((x) => x['@type'] === 'BreadcrumbList');
  return {
    title: document.title,
    sku: p?.sku,
    hasOffer: !!p?.offers,
    sizes: p?.size,
    crumbs: bc?.itemListElement?.length,
    h1: document.querySelector('h1')?.textContent,
    gallery: document.querySelectorAll('.c-gallery-main img').length,
    canonical: document.querySelector('link[rel=canonical]')?.href,
  };
});
ok(prod.sku === 'VF-1042', 'el SKU del JSON-LD no coincide');
ok(prod.hasOffer === false, 'con los precios ocultos, el JSON-LD NO debe publicar la oferta');
ok(Array.isArray(prod.sizes) && prod.sizes.length === 4, 'las tallas de la curva deberían ir en el JSON-LD');
ok(prod.crumbs === 3, 'las migas de pan deberían tener 3 niveles, tienen ' + prod.crumbs);
ok(prod.h1 === 'Vestido midi satinado', 'el H1 no coincide: ' + prod.h1);
ok(/\/es\/p\/vestido-midi-satinado-vf-1042\.html$/.test(prod.canonical || ''), 'canonical del producto incorrecta');

// hreflang reciproco: la version china debe apuntar de vuelta a la espanola.
await sitePage.goto('file://' + path.join(out, 'zh/p/vestido-midi-satinado-vf-1042.html'));
const zh = await sitePage.evaluate(() => ({
  lang: document.documentElement.lang,
  h1: document.querySelector('h1')?.textContent,
  backToEs: !!document.querySelector('link[rel=alternate][hreflang=es]'),
}));
ok(zh.lang === 'zh-Hans', 'el atributo lang de la página china debería ser zh-Hans');
ok(zh.h1 === '缎面中长连衣裙', 'el H1 chino no está traducido: ' + zh.h1);
ok(zh.backToEs, 'hreflang no es recíproco desde el chino');

ok(siteExternal.length === 0, 'el sitio generado pide recursos externos: ' + siteExternal.slice(0, 3));
ok(siteErrors.length === 0, 'errores de JS en el sitio generado: ' + siteErrors.slice(0, 2));

// Capturas
for (const [name, file, theme] of [
  ['sitio-es-claro', 'es/index.html', 'light'],
  ['sitio-es-oscuro', 'es/index.html', 'dark'],
  ['sitio-zh', 'zh/index.html', 'light'],
  ['sitio-producto', 'es/p/vestido-midi-satinado-vf-1042.html', 'light'],
]) {
  await sitePage.goto('file://' + path.join(out, file));
  await sitePage.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  await sitePage.waitForTimeout(700);
  await sitePage.screenshot({ path: path.join(SHOTS, name + '.png') });
}
await sitePage.setViewportSize({ width: 390, height: 844 });
await sitePage.goto('file://' + path.join(out, 'es/index.html'));
await sitePage.waitForTimeout(700);
await sitePage.screenshot({ path: path.join(SHOTS, 'sitio-movil.png') });
await sitePage.close();

// ── Archivo unico ─────────────────────────────────────────────────────────
console.log('\n=== Archivo único ===\n');

const singlePath = path.join(tmp, 'catalogo.html');
const dl2 = page.waitForEvent('download', { timeout: 120000 });
await page.evaluate(async () => {
  const r = await window.LS.exporter.exportSingle(window.LS.store.project, {});
  window.__singleInfo = { size: r.blob.size, over: r.overBudget };
  window.LS.exporter.download(r.blob, r.filename);
});
await (await dl2).saveAs(singlePath);
const singleInfo = await page.evaluate(() => window.__singleInfo);
console.log(`  ${(singleInfo.size / 1048576).toFixed(2)} MB (presupuesto 12 MB)`);
ok(!singleInfo.over, 'el archivo único se pasa del presupuesto con solo 14 productos');
ok(fs.statSync(singlePath).size === singleInfo.size, 'el archivo descargado no coincide en tamaño');

const singlePage = await ctx.newPage();
const singleExternal = [];
const singleErrors = [];
singlePage.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) singleExternal.push(r.url()); });
singlePage.on('pageerror', (e) => singleErrors.push(e.message));
await singlePage.goto('file://' + singlePath);
await singlePage.waitForTimeout(900);

const single = await singlePage.evaluate(() => ({
  cards: document.querySelectorAll('.c-card').length,
  loadedImgs: [...document.querySelectorAll('.c-card img')].filter((i) => i.naturalWidth > 0).length,
  hasWatermark: !!document.querySelector('.c-demo'),
  langs: document.querySelectorAll('[data-lang-btn]').length,
}));
ok(single.cards === 14, 'el archivo único debería tener 14 tarjetas, tiene ' + single.cards);
ok(single.loadedImgs > 0, 'las imágenes incrustadas no cargan');
ok(!single.hasWatermark, 'con licencia Pro no debería haber marca de agua');
ok(single.langs === 3, 'deberían estar los 3 selectores de idioma');

// Filtro, buscador y cambio de idioma
const interact = await singlePage.evaluate(async () => {
  const wait = () => new Promise((r) => setTimeout(r, 120));
  document.querySelector('[data-cat]:not([data-cat=""])').click();
  await wait();
  const filtered = document.querySelectorAll('.c-card').length;

  document.querySelector('[data-cat=""]').click();
  await wait();
  const search = document.getElementById('cSearch');
  search.value = 'denim';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await wait();
  const searched = document.querySelectorAll('.c-card').length;

  search.value = '';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await wait();

  document.querySelector('[data-lang-btn="zh"]').click();
  await wait();
  const zhName = document.querySelector('.c-name a')?.textContent;

  document.querySelector('[data-lang-btn="es"]').click();
  await wait();

  document.querySelector('[data-add]').click();
  await wait();
  const badge = document.getElementById('cCount').textContent;

  location.hash = '#/p/VF-1042';
  await wait();
  const detail = !!document.querySelector('.c-detail');
  location.hash = '#/';
  await wait();

  return { filtered, searched, zhName, badge, detail, total: document.querySelectorAll('.c-card').length };
});
ok(interact.filtered > 0 && interact.filtered < 14, 'el filtro por categoría no reduce la lista: ' + interact.filtered);
ok(interact.searched > 0 && interact.searched < 14, 'la búsqueda no filtra: ' + interact.searched);
ok(/连衣裙|牛仔|针织|衬衫|外套|上衣/.test(interact.zhName || ''), 'el cambio a chino no traduce: ' + interact.zhName);
ok(interact.badge === '1', 'el contador del pedido debería marcar 1, marca ' + interact.badge);
ok(interact.detail, 'la ruta #/p/REF no abre la ficha del producto');
ok(interact.total === 14, 'al limpiar los filtros deberían volver las 14 tarjetas');

ok(singleExternal.length === 0, 'el archivo único pide recursos externos: ' + singleExternal.slice(0, 3));
ok(singleErrors.length === 0, 'errores de JS en el archivo único: ' + singleErrors.slice(0, 2));

await singlePage.screenshot({ path: path.join(SHOTS, 'unico.png') });
await singlePage.close();

// ── Copia del proyecto: ida y vuelta ──────────────────────────────────────
console.log('\n=== Copia del proyecto ===\n');

const bundlePath = path.join(tmp, 'proyecto.liquidstand');
const dl3 = page.waitForEvent('download', { timeout: 120000 });
await page.evaluate(async () => {
  const r = await window.LS.exporter.exportBundle(window.LS.store.project, {});
  window.LS.exporter.download(r.blob, r.filename);
});
await (await dl3).saveAs(bundlePath);
ok(/No errors detected/.test(sh('unzip', ['-t', bundlePath])), 'la copia del proyecto no es un ZIP válido');

const bundled = sh('unzip', ['-l', bundlePath]);
ok(/project\.json/.test(bundled), 'la copia no contiene project.json');
ok(/assets\/.*-full\.webp/.test(bundled), 'la copia no contiene las fotos');

const roundTrip = await page.evaluate(async (bytes) => {
  const blob = new Blob([new Uint8Array(bytes)]);
  const prj = await window.LS.exporter.importBundle(blob);
  return { products: prj.products.length, name: prj.meta.name, assets: prj.assets.length };
}, Array.from(fs.readFileSync(bundlePath)));
ok(roundTrip.products === 14, 'al reabrir la copia faltan productos');
ok(roundTrip.assets === 14, 'al reabrir la copia faltan fotos');

// ── Traducciones completas ────────────────────────────────────────────────
/* Una clave que falta en chino no rompe nada: cae al español y pasa
   desapercibida hasta que un cliente chino se encuentra media interfaz en un
   idioma que no lee. Es justo el diferencial del producto, así que se comprueba. */
console.log('\n=== Traducciones ===\n');

const i18n = await page.evaluate(() => {
  const D = window.LS.i18n.dict;
  const keys = Object.keys(D.es);
  const out = { total: keys.length, missing: {}, empty: {} };
  ['zh', 'en'].forEach((l) => {
    out.missing[l] = keys.filter((k) => !(k in D[l]));
    out.empty[l] = keys.filter((k) => D[l][k] === '');
  });
  // El catálogo generado tiene su propio diccionario, aparte del editor.
  const S = window.LS.render.STR;
  const ck = Object.keys(S.es);
  out.catalog = { zh: ck.filter((k) => !(k in S.zh)), en: ck.filter((k) => !(k in S.en)) };
  return out;
});
console.log(`  ${i18n.total} claves de editor · ${Object.keys(i18n.catalog).length} idiomas de catálogo`);
ok(i18n.missing.zh.length === 0, 'faltan claves en chino: ' + i18n.missing.zh.slice(0, 5));
ok(i18n.missing.en.length === 0, 'faltan claves en inglés: ' + i18n.missing.en.slice(0, 5));
ok(i18n.empty.zh.length === 0, 'claves vacías en chino: ' + i18n.empty.zh.slice(0, 5));
ok(i18n.catalog.zh.length === 0, 'faltan textos del catálogo en chino: ' + i18n.catalog.zh);
ok(i18n.catalog.en.length === 0, 'faltan textos del catálogo en inglés: ' + i18n.catalog.en);

// ── Cristal líquido ───────────────────────────────────────────────────────
console.log('\n=== Cristal ===\n');

const glass = await page.evaluate(() => {
  const th = window.LS.theme.preset('cristal-nocturno');
  const css = window.LS.theme.themeToCss(th);
  const flat = window.LS.theme.themeToCss(
    Object.assign({}, th, { glass: Object.assign({}, th.glass, { sheen: false }) }));
  return {
    hasLens: /--c-lens:/.test(css),
    hasLensW: /--c-lens-w:/.test(css),
    hasSpecular: /--c-specular:/.test(css),
    sheenOn: /cSheen/.test(css),
    sheenOff: !/cSheen/.test(flat),
    // El barrido no debe activarse en táctil: el hover se queda pegado.
    sheenGated: /hover:hover/.test(css),
    catalogHasProperty: /@property\s+--mx/.test(window.LS.EMBED.catalogCss),
    catalogHasLens: /mask-composite/.test(window.LS.EMBED.catalogCss),
    tracksPointer: /pointermove/.test(window.LS.EMBED.catalogJs),
  };
});
ok(glass.hasLens && glass.hasLensW, 'faltan las variables del canto refractante');
ok(glass.hasSpecular, 'falta la variable del reflejo');
ok(glass.sheenOn, 'el barrido debería emitirse cuando el tema lo pide');
ok(glass.sheenOff, 'el barrido NO debería emitirse cuando está desactivado');
ok(glass.sheenGated, 'el barrido debería limitarse a punteros finos');
ok(glass.catalogHasProperty, 'el catálogo necesita @property para animar el reflejo');
ok(glass.catalogHasLens, 'falta el canto refractante en el CSS del catálogo');
ok(glass.tracksPointer, 'el catálogo debería seguir el puntero');

// ── Estilos de tarjeta ────────────────────────────────────────────────────
const cardStyles = await page.evaluate(async () => {
  const out = {};
  const p = window.LS.store.project;
  const original = p.theme.layout.cardStyle;
  for (const style of ['below', 'overlay', 'minimal']) {
    p.theme.layout.cardStyle = style;
    const r = await window.LS.exporter.exportSingle(p, { quality: 0.4 });
    const html = await r.blob.text();
    out[style] = html.includes('data-style="' + style + '"');
  }
  p.theme.layout.cardStyle = original;
  return out;
});
ok(cardStyles.below && cardStyles.overlay && cardStyles.minimal,
   'el estilo de tarjeta no llega a la salida: ' + JSON.stringify(cardStyles));

// ── Marca de agua ─────────────────────────────────────────────────────────
console.log('\n=== Marca de agua ===\n');

const wm = await page.evaluate(async () => {
  const p = window.LS.store.project;
  const id = p.assets[0].id;

  const toPixels = async (blob) => {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    return c.getContext('2d').getImageData(0, 0, bmp.width, bmp.height).data;
  };

  const plain = await window.LS.media.reencode(id, 400, 0.8, null);
  const stamped = await window.LS.media.reencode(id, 400, 0.8, {
    enabled: true, text: 'MODA LIN', opacity: 0.85, position: 'tile', scale: 0.08,
  });
  const a = await toPixels(plain), b = await toPixels(stamped);

  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) > 12) diff++;
  }

  // El original guardado NO debe cambiar: la marca es solo de exportación.
  const storedAgain = await window.LS.media.reencode(id, 400, 0.8, null);
  const c = await toPixels(storedAgain);
  let drift = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== c[i]) drift++;

  return { diffPixels: diff, total: a.length / 4, drift };
});
const wmPct = (wm.diffPixels / wm.total) * 100;
console.log(`  la marca cambia el ${wmPct.toFixed(1)} % de los píxeles`);
ok(wmPct > 2, 'la marca de agua no se aprecia en la foto exportada');
ok(wm.drift === 0, 'la foto ORIGINAL ha cambiado: la marca debe aplicarse solo al exportar');

// ── Guardas de exportación ────────────────────────────────────────────────
console.log('\n=== Guardas ===\n');

const guards = await page.evaluate(async () => {
  const out = {};
  const empty = window.LS.model.defaults();
  try { await window.LS.exporter.exportSingle(empty, {}); out.empty = false; }
  catch (e) { out.empty = /prenda|garment|商品/i.test(e.message); }

  // Dos exportaciones a la vez compiten por el mismo canvas de recodificación.
  const p = window.LS.store.project;
  const first = window.LS.exporter.exportSingle(p, { quality: 0.4 });
  let second = 'no-bloqueada';
  try { await window.LS.exporter.exportSingle(p, { quality: 0.4 }); }
  catch (e) { second = 'bloqueada'; }
  await first;
  out.concurrent = second;

  // Tras terminar, se puede volver a exportar.
  try { await window.LS.exporter.exportSingle(p, { quality: 0.4 }); out.recovers = true; }
  catch (e) { out.recovers = false; }
  return out;
});
ok(guards.empty, 'exportar un catálogo vacío debería avisar');
ok(guards.concurrent === 'bloqueada', 'dos exportaciones a la vez deberían bloquearse');
ok(guards.recovers, 'tras una exportación debería poder volver a exportarse');

// ── Referencias repetidas ─────────────────────────────────────────────────
const dupes = await page.evaluate(() => {
  const p = window.LS.store.project;
  const before = window.LS.seo.audit(p).items.some((i) => /repetida/i.test(i.text) && i.level === 'err');
  const original = p.products[1].ref;
  p.products[1].ref = p.products[0].ref;
  const after = window.LS.seo.audit(p).items.some((i) => /repetida/i.test(i.text) && i.level === 'err');
  p.products[1].ref = original;
  return { before, after };
});
ok(!dupes.before, 'no debería avisar de duplicados si no los hay');
ok(dupes.after, 'debería detectar dos prendas con la misma referencia');

// ── Recuperación desde copia ──────────────────────────────────────────────
const recovery = await page.evaluate(() => {
  const good = localStorage.getItem('ls.project');
  localStorage.setItem('ls.project.bak', good);
  localStorage.setItem('ls.project', '{roto');       // escritura cortada a medias
  const r = window.LS.store.restore();
  localStorage.setItem('ls.project', good);
  return { recovered: !!r, flagged: !!(r && r.__recovered), products: r ? r.products.length : 0 };
});
ok(recovery.recovered, 'un proyecto corrupto debería recuperarse desde la copia');
ok(recovery.flagged, 'la recuperación debería marcarse');
ok(recovery.products === 14, 'la copia recuperada debería traer las 14 prendas');

// ── Importación y lotes por dentro ────────────────────────────────────────
console.log('\n=== Importar y lotes ===\n');

const bulk = await page.evaluate(() => {
  const p = window.LS.store.project;
  const before = p.products.length;

  /* La plantilla usa a propósito las mismas referencias que el catálogo de
     ejemplo (VF-1042, DN-3310), así que sobre la demo debe ACTUALIZAR y no
     duplicar. Es el caso real: «cambio precios en el Excel y lo vuelvo a
     subir». */
  const tpl = window.LS.csv.toProducts(window.LS.csv.parse(window.LS.csv.template()), p);
  const updatedExisting = tpl.updated === 2 && tpl.created === 0;

  // Con referencias nuevas sí tiene que crear.
  const fresh = 'Referencia;Nombre;Categoria;Precio pack;Curva\n' +
                'ZZ-9001;Falda plisada;Faldas;28,50;S-M-L x2\n' +
                'ZZ-9002;Chaleco punto;Punto;33,00;S-M-L-XL x2\n';
  const res = window.LS.csv.toProducts(window.LS.csv.parse(fresh), p);
  window.LS.csv.apply(p, res);
  const afterImport = p.products.length;

  // Subida de precios en lote sobre las dos importadas.
  const targets = p.products.slice(-2);
  const prev = targets.map((x) => x.price.perPack);
  targets.forEach((x) => {
    ['perPack', 'perUnit', 'rrp'].forEach((k) => {
      if (x.price[k] != null) x.price[k] = Math.round(Number(x.price[k]) * 1.1 * 100) / 100;
    });
  });
  const raised = targets.map((x, i) => Math.abs(x.price.perPack - prev[i] * 1.1) < 0.02);

  // Reparto de fotos por nombre de archivo.
  const grouped = window.LS.model.groupFilesByRef([
    { name: 'VF-1042_1.jpg' }, { name: 'VF-1042_2.jpg' }, { name: 'DN-3310.png' }, { name: 'foto suelta.jpg' },
  ]);

  p.products.length = before;
  return {
    imported: afterImport - before,
    updatedExisting: updatedExisting,
    newCat: res.newCategories.length,
    raised: raised.every(Boolean),
    groups: Object.keys(grouped.groups).sort(),
    groupSizes: Object.keys(grouped.groups).map((k) => grouped.groups[k].length),
    loose: grouped.loose.length,
    firstOrdered: grouped.groups['VF1042'][0].name,
  };
});
ok(bulk.imported === 2, 'la importación debería crear 2 prendas, ha creado ' + bulk.imported);
ok(bulk.updatedExisting, 'reimportar la plantilla sobre la demo debe actualizar, no duplicar');
ok(bulk.newCat === 2, 'debería crear las categorías que faltan (Faldas, Punto)');
ok(bulk.raised, 'la subida de precios en lote no aplica el porcentaje');
ok(bulk.groups.join(',') === 'DN3310,VF1042', 'agrupación por referencia incorrecta: ' + bulk.groups);
ok(bulk.loose === 1, 'la foto sin referencia debería quedar aparte');
ok(bulk.firstOrdered === 'VF-1042_1.jpg', 'las fotos deberían ordenarse por el sufijo del nombre');

// ── El editor en pantalla de móvil ────────────────────────────────────────
/* No es la herramienta principal (montar un catálogo se hace en portátil), pero
   tiene que ser alcanzable: con los cuatro botones en texto, «Guardar» y
   «Exportar» se salían de la pantalla y quedaban fuera de alcance justo las dos
   acciones que cierran el trabajo. */
console.log('\n=== Editor en móvil ===\n');

const phone = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
});
const phonePage = await phone.newPage();
const phoneErrors = [];
phonePage.on('pageerror', (e) => phoneErrors.push(e.message));
await phonePage.goto(FILE);
await phonePage.waitForFunction(() => window.__lsReady, { timeout: 30000 });
await phonePage.waitForTimeout(1200);

const mobile = await phonePage.evaluate(() => {
  const vis = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right <= window.innerWidth + 1 && r.left >= -1;
  };
  return {
    pageScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    barScroll: document.querySelector('.ls-top').scrollWidth > document.querySelector('.ls-top').clientWidth,
    save: vis(document.getElementById('btnSave')),
    exportBtn: vis(document.getElementById('btnExportTop')),
    open: vis(document.getElementById('btnOpen')),
    nuevo: vis(document.getElementById('btnNew')),
    langSwitch: vis(document.querySelector('.ls-top .ls-seg')),
    nav: document.querySelectorAll('.ls-nav-item').length,
  };
});

ok(!mobile.pageScroll, 'la página no debería tener scroll horizontal en móvil');
ok(!mobile.barScroll, 'la barra superior se desborda en móvil');
ok(mobile.save, '«Guardar» queda fuera de la pantalla en móvil');
ok(mobile.exportBtn, '«Exportar» queda fuera de la pantalla en móvil');
ok(mobile.open && mobile.nuevo, '«Abrir» o «Nuevo» quedan fuera de la pantalla en móvil');
// Un tendero chino tiene que poder poner el editor en su idioma desde el móvil.
ok(mobile.langSwitch, 'el selector de idioma de la interfaz debe seguir accesible en móvil');
ok(mobile.nav === 6, 'faltan secciones en la navegación móvil');
ok(phoneErrors.length === 0, 'errores de JS en móvil: ' + phoneErrors.slice(0, 2));

await phonePage.screenshot({ path: path.join(SHOTS, 'editor-movil.png') });
await phone.close();

// ── Generador de claves ───────────────────────────────────────────────────
/* El generador y el editor comparten el mismo license.js por inyección del
   build. Se comprueba con el artefacto ya construido, porque lo que puede
   romperse es justamente la inyección, no el algoritmo. */
console.log('\n=== Generador de claves ===\n');

const keygen = await ctx.newPage();
const keygenErrors = [];
keygen.on('pageerror', (e) => keygenErrors.push(e.message));
await keygen.goto('file://' + path.resolve('dist/licencias.html'));
await keygen.waitForTimeout(300);

const generated = await keygen.evaluate(() => {
  const out = {};
  const name = document.getElementById('name');
  const tier = document.getElementById('tier');
  name.value = 'Textiles Lin Hermanos S.L.';
  name.dispatchEvent(new Event('input', { bubbles: true }));
  ['basic', 'pro', 'brand'].forEach((t) => {
    tier.value = t;
    tier.dispatchEvent(new Event('change', { bubbles: true }));
    out[t] = document.getElementById('key').textContent;
  });
  out.receipt = document.getElementById('receipt').textContent;
  return out;
});
ok(keygenErrors.length === 0, 'el generador de claves da errores: ' + keygenErrors.slice(0, 2));
ok(generated.basic !== generated.pro && generated.pro !== generated.brand,
   'cada nivel debería producir una clave distinta');
ok(/Clave:\s+[0-9A-HJKMNP-TV-Z-]{19}/.test(generated.receipt), 'el recibo no incluye la clave');

const crossCheck = await page.evaluate((keys) => {
  const name = 'Textiles Lin Hermanos S.L.';
  const out = {};
  ['basic', 'pro', 'brand'].forEach((t) => {
    const v = window.LS.license.verify(name, keys[t]);
    out[t] = v && v.tier;
  });
  // Tolerancia al dictado por teléfono: se lee de una factura en voz alta.
  out.spaced = !!window.LS.license.verify(name, keys.pro.replace(/-/g, ' ').toLowerCase());
  return out;
}, generated);
ok(crossCheck.basic === 'basic' && crossCheck.pro === 'pro' && crossCheck.brand === 'brand',
   'el editor no acepta las claves del generador: ' + JSON.stringify(crossCheck));
ok(crossCheck.spaced, 'la clave debería aceptarse con espacios y en minúsculas');
await keygen.close();

// ── Resumen ───────────────────────────────────────────────────────────────
ok(external.length === 0, 'el editor pide recursos externos: ' + external.slice(0, 3));
ok(errors.length === 0, 'errores de JS en el editor: ' + errors.slice(0, 3));

await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`\n${pass} correctos, ${fail} fallidos`);
console.log('capturas en tests/shots/\n');
process.exit(fail ? 1 : 0);
