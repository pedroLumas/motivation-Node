/**
 * Humo: abre el editor construido desde file:// y comprueba que arranca.
 * Es la prueba que se ejecuta despues de cada cambio: barata y detecta el 90 %
 * de los destrozos.
 */
import { chromium } from 'playwright';
import path from 'node:path';

const FILE = 'file://' + path.resolve('dist/liquidstand.html');
const CHROME = process.env.LS_CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

const errors = [];
const external = [];
page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) external.push(r.url()); });

await page.goto(FILE);
try {
  await page.waitForFunction(() => window.__lsReady, { timeout: 30000 });
  // La vista previa se pinta despues de resolver las URLs de las fotos, asi que
  // hay que esperarla: comprobarla justo tras __lsReady da siempre vacio.
  await page.waitForFunction(
    () => (document.getElementById('previewFrame').srcdoc || '').length > 1000,
    { timeout: 20000 }
  );
  await page.waitForTimeout(900);
} catch (e) {
  errors.push('TIMEOUT: ' + e.message.split('\n')[0]);
}

const state = await page.evaluate(() => {
  if (!window.LS || !window.LS.store || !window.LS.store.project) return { ready: false };
  const p = window.LS.store.project;
  return {
    ready: window.__lsReady,
    products: p.products.length,
    withImages: p.products.filter((x) => x.images && x.images.length).length,
    categories: p.categories.length,
    assets: (p.assets || []).length,
    curves: p.sizeCurves.length,
    colors: p.colors.length,
    seoScore: window.LS.seo.audit(p).score,
    navItems: document.querySelectorAll('.ls-nav-item').length,
    previewHasContent: (document.getElementById('previewFrame').srcdoc || '').length,
    licence: window.LS.license.tier,
  };
});

console.log('\n=== Humo ===\n');
console.log(state);
console.log('\npeticiones externas:', external.length ? external : 'ninguna (correcto)');
if (errors.length) {
  console.log('\nERRORES:');
  errors.forEach((e) => console.log('  ' + e));
}

await page.screenshot({ path: 'tests/shots/editor.png', fullPage: false });
console.log('\ncaptura -> tests/shots/editor.png');

await browser.close();
process.exit(errors.length || !state.ready ? 1 : 0);
