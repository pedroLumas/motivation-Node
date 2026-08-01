/**
 * Sonda de capacidades bajo file://
 *
 * Liquidstand se abre haciendo doble clic desde un USB, es decir, sobre un
 * origen opaco file://. Varias APIs estan restringidas ahi. Esta sonda decide
 * que camino de persistencia es el principal ANTES de escribir el codigo.
 *
 *   node tests/probe.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const html = `<!doctype html><meta charset="utf-8"><title>probe</title><body><script>
window.__probe = (async () => {
  const r = {};
  const t = async (name, fn) => { try { r[name] = await fn(); } catch (e) { r[name] = 'ERROR: ' + e.message; } };

  r.origin = location.origin;
  r.isSecureContext = window.isSecureContext;

  await t('localStorage', () => { localStorage.setItem('k','v'); return localStorage.getItem('k') === 'v'; });

  await t('indexedDB', () => new Promise((res) => {
    if (!window.indexedDB) return res('no indexedDB object');
    let done = false;
    const to = setTimeout(() => { if (!done) { done = true; res('TIMEOUT 2s'); } }, 2000);
    let req;
    try { req = indexedDB.open('probe-db', 1); } catch (e) { clearTimeout(to); return res('THROW: ' + e.message); }
    req.onupgradeneeded = () => req.result.createObjectStore('s');
    req.onerror = () => { if (!done) { done = true; clearTimeout(to); res('onerror: ' + (req.error && req.error.name)); } };
    req.onblocked = () => { if (!done) { done = true; clearTimeout(to); res('onblocked'); } };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('s', 'readwrite');
      tx.objectStore('s').put(new Blob(['hello']), 'k');
      tx.oncomplete = () => {
        const tx2 = db.transaction('s', 'readonly');
        const g = tx2.objectStore('s').get('k');
        g.onsuccess = async () => {
          if (done) return; done = true; clearTimeout(to);
          try { res('OK blob roundtrip: ' + (await g.result.text())); }
          catch (e) { res('read-back failed: ' + e.message); }
        };
      };
      tx.onerror = () => { if (!done) { done = true; clearTimeout(to); res('tx error: ' + tx.error?.name); } };
    };
  }));

  await t('storage.estimate', async () => {
    if (!navigator.storage?.estimate) return 'absent';
    const e = await navigator.storage.estimate();
    return 'quota=' + Math.round((e.quota||0)/1048576) + 'MB';
  });
  await t('storage.persist', async () => navigator.storage?.persist ? await navigator.storage.persist() : 'absent');

  await t('createObjectURL', () => URL.createObjectURL(new Blob(['x'])).slice(0, 12));
  await t('blobWorker', () => new Promise((res) => {
    try {
      const w = new Worker(URL.createObjectURL(new Blob(['self.postMessage(1)'], {type:'text/javascript'})));
      const to = setTimeout(() => res('TIMEOUT'), 800);
      w.onmessage = () => { clearTimeout(to); res(true); };
      w.onerror = (e) => { clearTimeout(to); res('onerror: ' + e.message); };
    } catch (e) { res('THROW: ' + e.message); }
  }));

  await t('crypto.subtle', async () => {
    if (!crypto.subtle) return 'absent';
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('a'));
    return 'OK ' + new Uint8Array(d)[0];
  });

  await t('CompressionStream', () => typeof CompressionStream);
  await t('OffscreenCanvas', () => typeof OffscreenCanvas);
  await t('createImageBitmap', () => typeof createImageBitmap);
  await t('backdropFilter', () => CSS.supports('backdrop-filter', 'blur(10px)'));
  await t('colorMix', () => CSS.supports('color', 'color-mix(in srgb, red, blue)'));
  await t('hasSelector', () => CSS.supports('selector(:has(a))'));

  await t('webpEncode', () => {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    c.getContext('2d').fillRect(0,0,8,8);
    return c.toDataURL('image/webp').slice(0, 22);
  });
  await t('avifEncode', () => {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    c.getContext('2d').fillRect(0,0,8,8);
    return c.toDataURL('image/avif').slice(0, 22);
  });

  await t('anchorDownload', () => 'download' in document.createElement('a'));
  await t('showSaveFilePicker', () => typeof window.showSaveFilePicker);
  await t('canvasTainted', async () => {
    // Canvas usado para reescalar: comprobamos que no se marca como contaminado
    // al dibujar un ImageBitmap creado desde un Blob local.
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    ), c => c.charCodeAt(0))], { type: 'image/png' }));
    const c = document.createElement('canvas'); c.width = c.height = 1;
    c.getContext('2d').drawImage(bmp, 0, 0);
    return c.toDataURL('image/webp').slice(0, 15);
  });

  return r;
})();
<\/script>`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-probe-'));
const file = path.join(dir, 'probe.html');
fs.writeFileSync(file, html);

const browser = await chromium.launch({ executablePath: process.env.LS_CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
const external = [];
page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) external.push(r.url()); });
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));

await page.goto('file://' + file);
const res = await page.evaluate(() => window.__probe);

console.log('\n=== Capacidades bajo file:// (Chromium sin flags) ===\n');
for (const [k, v] of Object.entries(res)) {
  console.log(String(k).padEnd(20), '=', JSON.stringify(v));
}
console.log('\npeticiones externas:', external.length ? external : 'ninguna (correcto)');
await browser.close();
fs.rmSync(dir, { recursive: true, force: true });
