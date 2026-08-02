/* ---------------------------------------------------------------------------
   Liquidstand — importación masiva desde CSV / Excel.

   Un mayorista con 200 referencias ya las tiene en un Excel. Obligarle a
   teclearlas de nuevo es la diferencia entre vender la herramienta y no
   venderla, así que este módulo tiene que tragar el archivo que ya tiene, no
   uno idealizado.

   Cuatro trampas del Excel español, todas reales:
     - Exporta con punto y coma, no con coma, porque la coma es el decimal.
     - Escribe los decimales con coma: «12,50».
     - Los miles con punto: «1.234,56».
     - Antepone un BOM UTF-8 que se cuela en el nombre de la primera columna.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  /** Delimitador por frecuencia en la cabecera, fuera de comillas. */
  function detectDelimiter(text) {
    var line = text.split(/\r?\n/)[0] || '';
    var best = ',', bestN = 0;
    [';', ',', '\t', '|'].forEach(function (d) {
      var n = 0, quoted = false;
      for (var i = 0; i < line.length; i++) {
        if (line[i] === '"') quoted = !quoted;
        else if (line[i] === d && !quoted) n++;
      }
      if (n > bestN) { bestN = n; best = d; }
    });
    return best;
  }

  /** Analizador CSV completo: comillas, comillas dobladas y saltos dentro del campo. */
  function parse(text, delimiter) {
    text = String(text || '').replace(/^﻿/, '');   // fuera el BOM de Excel
    var d = delimiter || detectDelimiter(text);
    var rows = [], row = [], field = '';
    var quoted = false, i = 0;

    while (i < text.length) {
      var ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          quoted = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"') { quoted = true; i++; continue; }
      if (ch === d) { row.push(field); field = ''; i++; continue; }
      if (ch === '\r') { i++; continue; }
      if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += ch; i++;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function norm(s) {
    return String(s || '')
      .replace(/^﻿/, '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim()
      .replace(/[\s_.-]+/g, '');
  }

  /* Alias de columna. Se aceptan nombres en español, inglés y chino porque el
     Excel de origen puede venir de cualquiera de los tres. */
  var COLUMNS = {
    ref:        ['referencia', 'ref', 'sku', 'codigo', 'code', 'reference', 'articulo', '货号', '编号'],
    nameEs:     ['nombre', 'nombrees', 'name', 'descripcion corta', 'producto', 'articulo nombre'],
    nameZh:     ['nombrezh', 'chino', 'zh', 'namezh', '名称', '品名'],
    nameEn:     ['nombreen', 'ingles', 'en', 'nameen', 'englishname'],
    descEs:     ['descripcion', 'description', 'desc', 'descripciones', 'detalle'],
    descZh:     ['descripcionzh', 'descriptionzh', '描述'],
    descEn:     ['descripcionen', 'descriptionen'],
    category:   ['categoria', 'category', 'familia', 'seccion', 'tipo', '分类'],
    material:   ['tejido', 'material', 'composicion', 'composition', 'fabric', '面料'],
    curve:      ['curva', 'curvatallas', 'tallas', 'sizecurve', 'sizes', 'escalado', '尺码'],
    packUnits:  ['unidades', 'uds', 'units', 'unidadespack', 'packunits', 'piezas'],
    pricePack:  ['preciopack', 'pack', 'precio', 'price', 'preciopaquete', 'pvpack', '价格'],
    priceUnit:  ['preciounidad', 'preciound', 'unitprice', 'unidad', 'preciounitario'],
    rrp:        ['pvp', 'rrp', 'precioventa', 'preciopublico', 'retail'],
    moq:        ['minimo', 'moq', 'minimopacks', 'pedidominimo'],
    colors:     ['colores', 'colors', 'color', '颜色'],
    badges:     ['etiquetas', 'badges', 'marcas', 'flags'],
    stock:      ['stock', 'disponibilidad', 'existencias', 'availability'],
    season:     ['temporada', 'season', 'coleccion'],
    origin:     ['origen', 'origin', 'procedencia'],
    gender:     ['publico', 'genero', 'gender', 'sexo', 'audience'],
  };

  function mapHeader(headerRow) {
    var map = {};
    headerRow.forEach(function (raw, idx) {
      var n = norm(raw);
      if (!n) return;
      Object.keys(COLUMNS).forEach(function (key) {
        if (map[key] != null) return;
        if (COLUMNS[key].some(function (alias) { return norm(alias) === n; })) map[key] = idx;
      });
    });
    return map;
  }

  /**
   * Número tolerante con el formato español.
   * «1.234,56» y «12,50» son lo que sale de un Excel en España; si se pasan a
   * Number() tal cual dan NaN y el catálogo entero se queda sin precios.
   */
  function num(v) {
    if (v == null) return null;
    var s = String(v).replace(/[^\d,.\-]/g, '').trim();
    if (!s) return null;
    var lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.');
    if (lastComma > -1 && lastDot > -1) {
      // El separador decimal es el que aparece más a la derecha.
      if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (lastComma > -1) {
      // Coma sola: decimal si deja 1-2 cifras detrás, si no es de miles.
      s = (s.length - lastComma - 1) <= 2 ? s.replace(',', '.') : s.replace(/,/g, '');
    } else if (lastDot > -1) {
      /* Punto solo: ambiguo. Con exactamente tres cifras detrás es separador de
         miles («1.234» = mil doscientos treinta y cuatro, que es como lo escribe
         un Excel español); con una o dos es decimal («19.95»). Leer «1.234»
         como 1,23 € en una tarifa de mayorista sería un desastre silencioso. */
      s = (s.length - lastDot - 1) === 3 ? s.replace(/\./g, '') : s;
    }
    var n = Number(s);
    return isNaN(n) ? null : n;
  }

  /**
   * Curva de tallas desde texto libre.
   * Acepta «S-M-L-XL x2», «S/M/L/XL ×2», «36-38-40-42», «TU x6» y
   * «S×2 M×3 L×2», que son las formas en que realmente se escribe.
   */
  function parseCurve(text) {
    var s = String(text || '').trim();
    if (!s) return null;

    // Pares talla×cantidad explícitos.
    var pairs = s.match(/([A-Za-zÀ-ÿ0-9]+)\s*[x×*]\s*(\d+)/g);
    if (pairs && pairs.length > 1) {
      var sizes = pairs.map(function (p) {
        var m = /([A-Za-zÀ-ÿ0-9]+)\s*[x×*]\s*(\d+)/.exec(p);
        return { size: m[1].toUpperCase(), qty: Number(m[2]) };
      });
      return { label: s, sizes: sizes };
    }

    // Lista de tallas con un multiplicador común al final.
    var mult = /[x×*]\s*(\d+)\s*$/.exec(s);
    var qty = mult ? Number(mult[1]) : 1;
    var list = s.replace(/[x×*]\s*\d+\s*$/, '').trim();
    /* Una talla es corta y alfanumérica: S, XL, 42, TU. Filtrar por esa forma
       evita que basura como «???» o una frase entera acabe convertida en una
       curva silenciosamente, que es peor que rechazarla y avisar. */
    var parts = list.split(/[-/,\s]+/).filter(function (x) {
      return /^[A-Za-zÀ-ÿ0-9]{1,6}$/.test(x);
    });
    if (!parts.length) return null;
    return {
      label: s,
      sizes: parts.map(function (p) { return { size: p.toUpperCase(), qty: qty }; }),
    };
  }

  function splitList(v) {
    return String(v || '').split(/[,;/|]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  var STOCK_ALIASES = {
    in: ['disponible', 'in', 'si', 'yes', 'stock', 'enstock', 'available', '有货'],
    low: ['ultimas', 'low', 'poco', 'pocas', 'ultimasunidades', '库存不多'],
    out: ['agotado', 'out', 'no', 'sinstock', 'soldout', '售罄'],
    preorder: ['pedido', 'preorder', 'bajopedido', 'encargo', '预订'],
  };

  var BADGE_ALIASES = {
    new: ['novedad', 'new', 'nuevo', 'nueva', '新款'],
    sale: ['oferta', 'sale', 'rebaja', 'descuento', '特价'],
    top: ['top', 'masvendido', 'bestseller', 'destacado', '热销'],
  };

  function matchAlias(value, table, fallback) {
    var n = norm(value);
    if (!n) return fallback;
    var found = fallback;
    Object.keys(table).forEach(function (key) {
      if (found !== fallback) return;
      if (table[key].some(function (a) { return norm(a) === n; })) found = key;
    });
    return found;
  }

  /**
   * Convierte filas en productos, creando por el camino las categorías, curvas
   * y colores que falten. Devuelve un resumen para poder enseñar al usuario qué
   * va a pasar ANTES de tocar el proyecto.
   */
  function toProducts(rows, project, opts) {
    opts = opts || {};
    var result = {
      products: [], errors: [], warnings: [],
      newCategories: [], newCurves: [], newColors: [],
      updated: 0, created: 0,
    };
    if (!rows.length) {
      result.errors.push({ row: 0, msg: 'El archivo está vacío.' });
      return result;
    }

    var map = mapHeader(rows[0]);
    if (map.ref == null && map.nameEs == null) {
      result.errors.push({
        row: 1,
        msg: 'No se reconoce ninguna columna. Hace falta al menos «Referencia» o «Nombre». Descarga la plantilla para ver el formato.',
      });
      return result;
    }

    // Índices de trabajo sobre copias: nada se toca hasta que el usuario confirma.
    var cats = project.categories.slice();
    var curves = project.sizeCurves.slice();
    var colors = project.colors.slice();
    var byRef = {};
    project.products.forEach(function (p) { if (p.ref) byRef[norm(p.ref)] = p; });

    var seenRefs = {};

    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      var get = function (key) {
        return map[key] != null && row[map[key]] != null ? String(row[map[key]]).trim() : '';
      };

      var ref = get('ref');
      var nameEs = get('nameEs');
      if (!ref && !nameEs) continue;

      if (ref && seenRefs[norm(ref)]) {
        result.warnings.push({ row: r + 1, msg: 'Referencia repetida en el archivo: ' + ref });
      }
      if (ref) seenRefs[norm(ref)] = true;

      var existing = ref ? byRef[norm(ref)] : null;
      var prod = existing
        ? JSON.parse(JSON.stringify(existing))
        : LS.model.newProduct({ ref: ref || '', order: project.products.length + result.products.length });

      if (ref) prod.ref = ref;
      if (nameEs) prod.name.es = nameEs;
      if (get('nameZh')) prod.name.zh = get('nameZh');
      if (get('nameEn')) prod.name.en = get('nameEn');
      if (get('descEs')) prod.description.es = get('descEs');
      if (get('descZh')) prod.description.zh = get('descZh');
      if (get('descEn')) prod.description.en = get('descEn');
      if (get('material')) prod.material.es = get('material');
      if (get('season')) prod.season = get('season');
      if (get('origin')) prod.origin = get('origin');
      if (get('gender')) {
        prod.gender = matchAlias(get('gender'), {
          women: ['mujer', 'women', 'w', 'femenino', 'señora', '女装'],
          men: ['hombre', 'men', 'm', 'masculino', 'caballero', '男装'],
          unisex: ['unisex', '中性'],
          kids: ['nino', 'niño', 'kids', 'infantil', '童装'],
        }, prod.gender);
      }
      if (get('stock')) prod.stock = matchAlias(get('stock'), STOCK_ALIASES, 'in');

      var badges = splitList(get('badges'))
        .map(function (b) { return matchAlias(b, BADGE_ALIASES, null); })
        .filter(Boolean);
      if (badges.length) prod.badges = badges;

      // Categoría: se crea si no existe, que es lo que hace útil la importación.
      var catName = get('category');
      if (catName) {
        var cat = cats.filter(function (c) { return norm(LS.model.L(c.name, 'es')) === norm(catName); })[0];
        if (!cat) {
          cat = LS.model.newCategory({
            order: cats.length,
            name: LS.model.ml(catName, '', ''),
            slug: LS.model.slugify(catName) || 'cat-' + cats.length,
          });
          cats.push(cat);
          result.newCategories.push(cat);
        }
        prod.categoryIds = [cat.id];
      }

      // Curva de tallas.
      var curveText = get('curve');
      if (curveText) {
        var parsed = parseCurve(curveText);
        if (parsed) {
          var total = parsed.sizes.reduce(function (n, s) { return n + s.qty; }, 0);
          var found = curves.filter(function (c) { return norm(c.label) === norm(parsed.label); })[0];
          if (!found) {
            found = LS.model.newCurve({ label: parsed.label, sizes: parsed.sizes, totalUnits: total });
            curves.push(found);
            result.newCurves.push(found);
          }
          prod.sizeCurveId = found.id;
          prod.packUnits = found.totalUnits;
        } else {
          result.warnings.push({ row: r + 1, msg: 'No se entiende la curva «' + curveText + '»' });
        }
      }

      var units = num(get('packUnits'));
      if (units) prod.packUnits = units;

      // Colores: se crean en gris y el usuario les pone el tono luego.
      var colorNames = splitList(get('colors'));
      if (colorNames.length) {
        prod.colorIds = colorNames.map(function (cn) {
          var col = colors.filter(function (c) { return norm(LS.model.L(c.name, 'es')) === norm(cn); })[0];
          if (!col) {
            col = { id: LS.model.uid('co'), name: LS.model.ml(cn, '', ''), hex: '#9aa0ac' };
            colors.push(col);
            result.newColors.push(col);
          }
          return col.id;
        });
      }

      var pp = num(get('pricePack'));
      var pu = num(get('priceUnit'));
      var rrp = num(get('rrp'));
      if (pp != null) prod.price.perPack = pp;
      if (pu != null) prod.price.perUnit = pu;
      if (rrp != null) prod.price.rrp = rrp;
      var moq = num(get('moq'));
      if (moq != null) prod.moq.packs = moq;

      if (!prod.ref) {
        prod.ref = 'REF-' + String(1001 + project.products.length + result.products.length);
        result.warnings.push({ row: r + 1, msg: 'Sin referencia, se ha asignado ' + prod.ref });
      }
      prod.slug = '';
      prod.updatedAt = Date.now();

      if (existing) { prod.__replaces = existing.id; result.updated++; }
      else result.created++;
      result.products.push(prod);
    }

    result.categories = cats;
    result.curves = curves;
    result.colors = colors;
    return result;
  }

  /** Aplica el resultado al proyecto. Se llama solo tras confirmar. */
  function apply(project, result) {
    project.categories = result.categories;
    project.sizeCurves = result.curves;
    project.colors = result.colors;

    result.products.forEach(function (prod) {
      if (prod.__replaces) {
        var idx = project.products.findIndex(function (x) { return x.id === prod.__replaces; });
        delete prod.__replaces;
        if (idx >= 0) {
          // Las fotos ya cargadas no se pierden al reimportar el Excel.
          prod.images = project.products[idx].images;
          prod.id = project.products[idx].id;
          prod.order = project.products[idx].order;
          project.products[idx] = prod;
          return;
        }
      }
      delete prod.__replaces;
      prod.order = project.products.length;
      project.products.push(prod);
    });
  }

  /** Plantilla descargable, con una fila de ejemplo ya rellena. */
  function template() {
    var head = ['Referencia', 'Nombre', 'Nombre ZH', 'Nombre EN', 'Categoria', 'Descripcion',
                'Tejido', 'Curva', 'Precio pack', 'Precio unidad', 'PVP', 'Colores',
                'Etiquetas', 'Stock', 'Temporada', 'Origen', 'Publico'];
    var rows = [
      ['VF-1042', 'Vestido midi satinado', '缎面中长连衣裙', 'Satin midi dress', 'Vestidos',
       'Vestido midi de tejido satinado con tirante fino.', '95% poliester, 5% elastano',
       'S-M-L-XL x2', '44,00', '5,50', '19,95', 'Negro; Rosa empolvado', 'Novedad',
       'Disponible', 'PV26', 'España', 'Mujer'],
      ['DN-3310', 'Vaquero wide leg', '阔腿牛仔裤', 'Wide-leg jeans', 'Denim',
       'Vaquero de tiro alto y pernera ancha.', '100% algodon',
       '36-38-40-42 x1', '31,60', '7,90', '29,95', 'Azul denim', 'Mas vendido',
       'Disponible', 'PV26', 'España', 'Mujer'],
    ];
    // Punto y coma: es lo que abre Excel en España sin pedir nada.
    var esc = function (v) { return /[";\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v; };
    return '﻿' + [head].concat(rows).map(function (r) {
      return r.map(esc).join(';');
    }).join('\r\n') + '\r\n';
  }

  LS.csv = {
    parse: parse,
    detectDelimiter: detectDelimiter,
    mapHeader: mapHeader,
    num: num,
    parseCurve: parseCurve,
    toProducts: toProducts,
    apply: apply,
    template: template,
    COLUMNS: COLUMNS,
  };
})();
