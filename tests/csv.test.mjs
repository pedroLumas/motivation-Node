/**
 * Importación CSV: es lógica pura, así que se prueba en Node sin navegador.
 * Los casos son los que salen de un Excel español de verdad, no de uno ideal.
 *
 *   node tests/csv.test.mjs
 */
import { createRequire } from 'node:module';

globalThis.window = globalThis;
const require = createRequire(import.meta.url);
require('../src/js/theme.js');
require('../src/js/model.js');
require('../src/js/csv.js');
const { csv, model } = globalThis.LS;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  FALLO:', m); } };
const eq = (a, b, m) => ok(a === b, `${m} — esperado ${JSON.stringify(b)}, obtenido ${JSON.stringify(a)}`);

console.log('\n=== Números al estilo español ===\n');
eq(csv.num('12,50'), 12.5, 'decimal con coma');
eq(csv.num('1.234,56'), 1234.56, 'miles con punto y decimal con coma');
eq(csv.num('1,234.56'), 1234.56, 'formato inglés');
eq(csv.num('44'), 44, 'entero');
eq(csv.num('44,00 €'), 44, 'con símbolo de moneda');
eq(csv.num('  7,90  '), 7.9, 'con espacios');
eq(csv.num('1.234'), 1234, 'punto de miles sin decimales');
eq(csv.num(''), null, 'vacío');
eq(csv.num('abc'), null, 'no numérico');
eq(csv.num('-5,5'), -5.5, 'negativo');

console.log('\n=== Delimitadores ===\n');
eq(csv.detectDelimiter('a;b;c\n1;2;3'), ';', 'punto y coma (Excel español)');
eq(csv.detectDelimiter('a,b,c\n1,2,3'), ',', 'coma');
eq(csv.detectDelimiter('a\tb\tc'), '\t', 'tabulador');
// La coma dentro de comillas no debe contar como separador.
eq(csv.detectDelimiter('"Vestido, midi";precio;ref'), ';', 'coma entrecomillada no confunde');

console.log('\n=== Análisis ===\n');
let rows = csv.parse('a;b\n1;2\n3;4');
eq(rows.length, 3, 'número de filas');
eq(rows[1][0], '1', 'celda');

rows = csv.parse('ref;nombre\nVF-1;"Vestido ""midi"", satinado"');
eq(rows[1][1], 'Vestido "midi", satinado', 'comillas dobladas y coma interna');

rows = csv.parse('ref;desc\nVF-1;"Linea 1\nLinea 2"');
eq(rows.length, 2, 'salto de línea dentro de campo entrecomillado');
eq(rows[1][1], 'Linea 1\nLinea 2', 'contenido multilínea');

rows = csv.parse('﻿Referencia;Nombre\nVF-1;Vestido');
eq(rows[0][0], 'Referencia', 'BOM eliminado de la cabecera');

console.log('\n=== Curvas de tallas ===\n');
let c = csv.parseCurve('S-M-L-XL x2');
eq(c.sizes.length, 4, 'cuatro tallas');
eq(c.sizes[0].qty, 2, 'multiplicador común');
eq(csv.parseCurve('S/M/L ×2').sizes.length, 3, 'separador barra y × tipográfica');
eq(csv.parseCurve('36-38-40-42').sizes[0].qty, 1, 'sin multiplicador');
eq(csv.parseCurve('TU x6').sizes[0].size, 'TU', 'talla única');
c = csv.parseCurve('S×2 M×3 L×2');
eq(c.sizes.length, 3, 'pares explícitos');
eq(c.sizes[1].qty, 3, 'cantidad por talla');
eq(csv.parseCurve(''), null, 'curva vacía');

console.log('\n=== Importación completa ===\n');
const project = model.defaults();
project.shop.langs.enabled = ['es', 'zh', 'en'];

const file = csv.template();
let res = csv.toProducts(csv.parse(file), project);
eq(res.errors.length, 0, 'la plantilla propia no debería dar errores');
eq(res.products.length, 2, 'productos importados');
eq(res.created, 2, 'ambos son nuevos');
eq(res.newCategories.length, 2, 'categorías creadas');
eq(res.newCurves.length, 2, 'curvas creadas');
eq(res.products[0].price.perPack, 44, 'precio por pack con coma decimal');
eq(res.products[0].price.rrp, 19.95, 'PVP');
eq(res.products[0].name.zh, '缎面中长连衣裙', 'nombre en chino');
eq(res.products[0].packUnits, 8, 'unidades derivadas de la curva');
eq(res.products[0].badges[0], 'new', 'etiqueta «Novedad» reconocida');
eq(res.products[1].badges[0], 'top', 'etiqueta «Mas vendido» reconocida');
eq(res.products[0].colorIds.length, 2, 'dos colores');
eq(res.products[0].gender, 'women', 'público reconocido');

csv.apply(project, res);
eq(project.products.length, 2, 'aplicado al proyecto');
eq(project.categories.length, 2, 'categorías en el proyecto');

// Reimportar el mismo archivo debe ACTUALIZAR, no duplicar.
res = csv.toProducts(csv.parse(file), project);
eq(res.updated, 2, 'segunda importación actualiza');
eq(res.created, 0, 'no crea duplicados');
eq(res.newCategories.length, 0, 'no duplica categorías');
csv.apply(project, res);
eq(project.products.length, 2, 'sigue habiendo dos productos');

// Las fotos ya cargadas tienen que sobrevivir a una reimportación: es el caso
// real de «actualizo precios en el Excel y vuelvo a subirlo».
project.products[0].images = [{ assetId: 'a_test', alt: model.ml(), isPrimary: true, colorId: null }];
res = csv.toProducts(csv.parse(file), project);
csv.apply(project, res);
eq(project.products[0].images.length, 1, 'las fotos sobreviven a la reimportación');

console.log('\n=== Cabeceras alternativas ===\n');
const alt = 'SKU,Producto,Familia,Precio,Tallas\nAB-1,Camisa lino,Camisas,"12,50",S-M-L x2';
res = csv.toProducts(csv.parse(alt), model.defaults());
eq(res.errors.length, 0, 'cabeceras en inglés/alias reconocidas');
eq(res.products[0].ref, 'AB-1', 'SKU como referencia');
eq(res.products[0].price.perPack, 12.5, 'precio con coma dentro de comillas');
eq(res.products[0].packUnits, 6, 'curva S-M-L x2 = 6 uds');

console.log('\n=== Errores ===\n');
res = csv.toProducts(csv.parse('columna1;columna2\na;b'), model.defaults());
ok(res.errors.length > 0, 'debería avisar si no reconoce ninguna columna');
res = csv.toProducts([], model.defaults());
ok(res.errors.length > 0, 'debería avisar con archivo vacío');

res = csv.toProducts(csv.parse('Referencia;Nombre\nVF-1;Uno\nVF-1;Dos'), model.defaults());
ok(res.warnings.some((w) => /repetida/i.test(w.msg)), 'debería avisar de referencias repetidas');

res = csv.toProducts(csv.parse('Referencia;Nombre;Curva\nVF-9;Nueve;???'), model.defaults());
ok(res.warnings.some((w) => /curva/i.test(w.msg)), 'debería avisar de una curva ilegible');

res = csv.toProducts(csv.parse('Nombre\nSin referencia'), model.defaults());
eq(res.products.length, 1, 'importa aunque falte la referencia');
ok(/^REF-/.test(res.products[0].ref), 'asigna referencia automática');

console.log(`\n${pass} correctos, ${fail} fallidos\n`);
process.exit(fail ? 1 : 0);
