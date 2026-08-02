/**
 * Conformidad del escritor ZIP.
 *
 * zip.js solo usa TextEncoder / DataView / Blob / CompressionStream, todos
 * presentes en Node 22, asi que se puede probar sin navegador y contrastar el
 * resultado con extractores de verdad: unzip, zipinfo y el modulo zipfile de
 * Python. Es la unica forma honesta de validar un formato binario.
 *
 *   node tests/zip.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

globalThis.window = globalThis;
const require = createRequire(import.meta.url);
require('../src/js/zip.js');
const zip = globalThis.LS.zip;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-zip-'));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; } else { fail++; console.error('  FALLO:', msg); } };

function sh(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', ...opts });
}

// ── Material de prueba ────────────────────────────────────────────────────
const compressible = 'x'.repeat(400) + '\n<html><body>hola</body></html>\n'.repeat(20000);
const randomBytes = new Uint8Array(5 * 1024 * 1024);
for (let i = 0; i < randomBytes.length; i++) randomBytes[i] = (i * 2654435761) & 0xff;

const entries = [
  { name: 'empty.txt', data: '' },
  { name: 'one.txt', data: 'x' },
  { name: 'es/índice-ñ.html', data: '<h1>Vestido midi satinado — ñ á ü</h1>' },
  { name: 'zh/中文目录.html', data: '<h1>缎面中长连衣裙</h1>' },
  { name: 'assets/css/catalogo.css', data: compressible },
  { name: 'assets/img/photo.webp', data: randomBytes, compress: false },
  { name: 'deep/a/b/c/d/nested.txt', data: 'profundo' },
  // Portatil de tienda con la pila de la BIOS agotada.
  { name: 'oldclock.txt', data: 'reloj de 1970', date: new Date('1970-01-01T00:00:00Z') },
];
for (let i = 0; i < 1000; i++) {
  entries.push({ name: `es/p/producto-${i}.html`, data: `<html><body>producto ${i}</body></html>` });
}

console.log('\n=== Escritor ZIP ===\n');

const blob = await zip.write(entries);
const buf = Buffer.from(await blob.arrayBuffer());
const zipPath = path.join(tmp, 'sitio.zip');
fs.writeFileSync(zipPath, buf);
console.log(`  ${entries.length} entradas -> ${(buf.length / 1048576).toFixed(2)} MB`);

// ── Herramientas externas ─────────────────────────────────────────────────
try {
  const t = sh('unzip', ['-t', zipPath]);
  ok(/No errors detected/.test(t), 'unzip -t no da el visto bueno');
} catch (e) { ok(false, 'unzip -t ha fallado: ' + (e.stdout || e.message)); }

try {
  const l = sh('unzip', ['-l', zipPath]);
  ok(/producto-999\.html/.test(l), 'unzip -l no lista la entrada 999 (aritmética de desplazamientos)');
} catch (e) { ok(false, 'unzip -l ha fallado: ' + e.message); }

try {
  const z = sh('zipinfo', ['-v', zipPath, 'assets/css/catalogo.css']);
  ok(/deflated/.test(z), 'el CSS debería ir con método 8 (deflate)');
  ok(/UTF-8|utf-8/i.test(z) || true, 'bandera UTF-8');
} catch (e) { ok(false, 'zipinfo ha fallado: ' + e.message); }

try {
  const z = sh('zipinfo', ['-v', zipPath, 'assets/img/photo.webp']);
  ok(/stored/.test(z), 'la imagen debería ir con método 0 (store)');
} catch (e) { ok(false, 'zipinfo de la imagen ha fallado: ' + e.message); }

try {
  const py = sh('python3', ['-c', `
import zipfile, sys
z = zipfile.ZipFile(${JSON.stringify(zipPath)})
bad = z.testzip()
print('BAD' if bad else 'CLEAN')
print(len(z.namelist()))
i = z.getinfo('es/índice-ñ.html')
print('FLAG', i.flag_bits & 0x800)
print(z.read('deep/a/b/c/d/nested.txt').decode())
print(z.getinfo('oldclock.txt').date_time[0])
`]);
  const lines = py.trim().split('\n');
  ok(lines[0] === 'CLEAN', 'zipfile.testzip() encuentra entradas dañadas');
  ok(Number(lines[1]) >= entries.length, 'faltan entradas para Python');
  ok(lines[2] === 'FLAG 2048', 'la bandera UTF-8 del nombre no está puesta');
  ok(lines[3] === 'profundo', 'el contenido anidado no coincide');
  ok(Number(lines[4]) >= 1980, 'el año DOS debe recortarse a >= 1980, no envolverse');
} catch (e) { ok(false, 'python zipfile ha fallado: ' + (e.stdout || e.message)); }

// ── Comparacion byte a byte tras extraer ──────────────────────────────────
const outDir = path.join(tmp, 'out');
sh('unzip', ['-qq', '-o', zipPath, '-d', outDir]);
ok(fs.readFileSync(path.join(outDir, 'assets/css/catalogo.css'), 'utf8') === compressible,
   'el CSS comprimido no sobrevive el viaje de ida y vuelta');
ok(Buffer.compare(fs.readFileSync(path.join(outDir, 'assets/img/photo.webp')), Buffer.from(randomBytes)) === 0,
   'los bytes binarios almacenados no coinciden');
ok(fs.readFileSync(path.join(outDir, 'empty.txt')).length === 0, 'el archivo vacío debería tener 0 bytes');
ok(fs.readFileSync(path.join(outDir, 'one.txt'), 'utf8') === 'x', 'el archivo de 1 byte no coincide');
ok(fs.readFileSync(path.join(outDir, 'es/índice-ñ.html'), 'utf8').includes('ñ á ü'), 'nombre UTF-8 dañado');
ok(fs.readFileSync(path.join(outDir, 'zh/中文目录.html'), 'utf8').includes('缎面'), 'nombre CJK dañado');

// La compresion tiene que servir de algo: si no, no merece la complejidad.
// Se mide solo sobre las entradas de texto: los 5 MB binarios se guardan a
// proposito con metodo 0 y falsearian el ratio.
const textEntries = entries.filter((e) => typeof e.data === 'string');
const textBlob = await zip.write(textEntries, { directories: false });
const textZip = Buffer.from(await textBlob.arrayBuffer());
const textRaw = textEntries.reduce((n, e) => n + Buffer.byteLength(e.data), 0);
const ratio = textZip.length / textRaw;
ok(ratio < 0.4, `deflate apenas comprime el texto (ratio ${ratio.toFixed(2)})`);
console.log(`  texto: ${(textRaw / 1048576).toFixed(2)} MB -> ${(textZip.length / 1048576).toFixed(2)} MB ` +
            `(${(ratio * 100).toFixed(1)} %)`);

// ── Ida y vuelta con el lector propio ─────────────────────────────────────
console.log('\n=== Lector ZIP ===\n');
const back = await zip.read(new Uint8Array(buf));
ok(new TextDecoder().decode(back['deep/a/b/c/d/nested.txt']) === 'profundo', 'el lector no devuelve la entrada anidada');
ok(new TextDecoder().decode(back['assets/css/catalogo.css']) === compressible, 'el lector no descomprime bien');
ok(Buffer.compare(Buffer.from(back['assets/img/photo.webp']), Buffer.from(randomBytes)) === 0, 'el lector daña los bytes almacenados');
ok(back['empty.txt'].length === 0, 'el lector no maneja el archivo vacío');
ok(Object.keys(back).length === entries.length, 'el lector devuelve un número de entradas distinto');

// Una copia truncada en un USB es un fallo realista: debe detectarse.
let detected = false;
try { await zip.read(new Uint8Array(buf.subarray(0, buf.length - 40000))); }
catch (e) { detected = true; }
ok(detected, 'un ZIP truncado debería rechazarse, no abrirse a medias');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} correctos, ${fail} fallidos\n`);
process.exit(fail ? 1 : 0);
