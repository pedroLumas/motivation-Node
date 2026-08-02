/* ---------------------------------------------------------------------------
   Liquidstand — exportacion.

   Cuatro salidas:
     sitio    ZIP estatico con paginas por producto, sitemap y datos
              estructurados. Es lo que posiciona en Google.
     unico    un HTML autocontenido para mandar por WhatsApp.
     proyecto .liquidstand (un ZIP con project.json + las fotos) para seguir
              otro dia o en otro ordenador.
     datos    JSON pelado, sin fotos, para copias rapidas.

   El proyecto no se guarda como JSON con las fotos en base64: 130 MB de
   imagenes se convertirian en una cadena de 175 MB en memoria. Un ZIP pesa lo
   que pesan las fotos, se abre con cualquier descompresor y reutiliza zip.js.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  var SINGLE_BUDGET = 12 * 1024 * 1024;   // 12 MB: por encima, WhatsApp se atraganta
  var SINGLE_MAIN = 620;                  // lado mayor de las fotos de rejilla
  var SINGLE_ZOOM = 1100;                 // lado mayor para la ficha ampliada

  function bytesToB64(bytes) {
    var out = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(out);
  }

  function randomHex(n) {
    var a = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return window.LSHash.hex(a);
  }

  /**
   * Cifra los precios con una clave derivada del codigo profesional.
   * Ocultarlos con CSS es teatro: cualquiera abre el codigo fuente. Asi, sin el
   * codigo correcto, los precios sencillamente no estan en el archivo.
   */
  function encryptPrices(project) {
    var code = String(project.shop.b2b.accessCodePlain || '').trim().toUpperCase();
    var salt = randomHex(8);
    var map = {};
    project.products.forEach(function (p) {
      map[p.id] = { perPack: p.price.perPack, perUnit: LS.model.unitPrice(p), rrp: p.price.rrp };
    });
    var bytes = window.LSHash.utf8(JSON.stringify(map));
    var secret = window.LSHash.hexOf(code + '|' + salt);
    var ks = window.LSHash.keystream(secret, bytes.length);
    var out = new Uint8Array(bytes.length);
    for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ ks[i];
    return { salt: salt, blob: bytesToB64(out) };
  }

  function activeLangs(project) {
    var enabled = project.shop.langs.enabled || ['es'];
    var allowed = LS.license.allowedLangs(enabled);
    // El idioma principal siempre entra, aunque el nivel solo permita uno.
    if (allowed.indexOf(project.shop.langs.default) < 0) allowed = [project.shop.langs.default];
    return allowed;
  }

  /** Constructor de contexto de renderizado para una pagina concreta del sitio. */
  function siteCtx(project, lang, langs, depth, assetsInline) {
    var base = LS.seo.trimSlash(project.seo.baseUrl);
    var rel = new Array(depth + 1).join('../');

    function path(l, kind, slug) {
      if (kind === 'home') return rel + l + '/';
      return rel + l + '/' + kind + '/' + slug + '.html';
    }

    var ctx = {
      project: project,
      theme: LS.theme.normalize(project.theme),
      lang: lang,
      langs: langs,
      mode: 'site',
      baseUrl: base,
      rel: rel,
      watermark: LS.license.caps.watermark,
      branding: LS.license.caps.branding,
      licenceName: LS.license.name,
      asset: function (id, kind) {
        return rel + 'assets/img/' + id + (kind === 'thumb' ? '-thumb' : '') + '.webp';
      },
      absAsset: function (id, kind) {
        return base + '/assets/img/' + id + (kind === 'thumb' ? '-thumb' : '') + '.webp';
      },
      lqip: function (id) {
        var a = (project.assets || []).filter(function (x) { return x.id === id; })[0];
        return a && a.lqip ? a.lqip : '';
      },
      link: {
        home: function () { return path(lang, 'home'); },
        category: function (c) { return path(lang, 'c', c.slug); },
        product: function (p) { return path(lang, 'p', p.slug || LS.model.productSlug(p)); },
        self: function (l) { return ctx.selfFor(l); },
        homeAbs: function (l) { return base + '/' + l + '/'; },
        categoryAbs: function (l, c) { return base + '/' + l + '/c/' + c.slug + '.html'; },
        productAbs: function (l, p) { return base + '/' + l + '/p/' + (p.slug || LS.model.productSlug(p)) + '.html'; },
      },
      selfFor: function (l) { return path(l, 'home'); },
    };
    if (project.seo.ogAssetId) ctx.ogImage = ctx.absAsset(project.seo.ogAssetId, 'full');
    else if (project.shop.logoAssetId) ctx.ogImage = ctx.absAsset(project.shop.logoAssetId, 'full');

    var b = project.shop.b2b || {};
    if (b.pricesHidden && assetsInline) {
      ctx.priceSalt = assetsInline.salt;
      ctx.priceBlob = assetsInline.blob;
    }
    return ctx;
  }

  // ── Sitio ───────────────────────────────────────────────────────────────

  /* Una exportación en curso bloquea las demás: dos ZIP a la vez compiten por
     la memoria y por el mismo canvas de recodificación, y el segundo saldría
     con imágenes a medias. */
  var running = false;

  function guard(project, needProducts) {
    if (running) return LS.i18n.t('exp.busy');
    if (needProducts && !LS.model.productsOf(project).length) return LS.i18n.t('exp.empty');
    return null;
  }

  function exportSite(project, opts) {
    opts = opts || {};
    var onProgress = opts.onProgress || function () {};

    if (!LS.license.can('siteExport')) {
      return Promise.reject(new Error(LS.i18n.t('lic.needed')));
    }
    var blocked = guard(project, true);
    if (blocked) return Promise.reject(new Error(blocked));
    running = true;

    var langs = activeLangs(project);
    var products = LS.model.productsOf(project);
    var cats = project.categories.slice().sort(function (a, b) { return a.order - b.order; });
    var crypt = project.shop.b2b.pricesHidden ? encryptPrices(project) : null;
    var wantProductPages = LS.license.can('productPages');

    // Slugs al dia y sin colisiones: dos prendas distintas en la misma ruta
    // significan que una desaparece del sitio sin avisar.
    var seen = {};
    products.forEach(function (p) {
      var s = p.slug || LS.model.productSlug(p);
      if (seen[s]) s = s + '-' + LS.model.slugify(p.id).slice(-4);
      seen[s] = true;
      p.slug = s;
    });

    var entries = [];
    entries.push({ name: 'index.html', data: LS.render.rootRedirect(project, langs) });
    entries.push({ name: 'robots.txt', data: LS.seo.robots(project, project.seo.baseUrl) });
    entries.push({ name: 'sitemap.xml', data: LS.seo.sitemap(project, langs, project.seo.baseUrl) });
    entries.push({ name: 'assets/css/catalogo.css', data: LS.EMBED.catalogCss });
    entries.push({ name: 'assets/js/catalogo.js', data: LS.EMBED.catalogJs });

    langs.forEach(function (lang) {
      var homeCtx = siteCtx(project, lang, langs, 1, crypt);
      homeCtx.selfFor = function (l) { return new Array(2).join('../') + l + '/'; };
      entries.push({ name: lang + '/index.html', data: LS.render.indexPage(homeCtx) });

      cats.forEach(function (cat) {
        var c = siteCtx(project, lang, langs, 2, crypt);
        c.selfFor = function (l) { return '../../' + l + '/c/' + cat.slug + '.html'; };
        entries.push({ name: lang + '/c/' + cat.slug + '.html', data: LS.render.categoryPage(c, cat) });
      });

      if (wantProductPages) {
        products.forEach(function (prod) {
          var c = siteCtx(project, lang, langs, 2, crypt);
          c.selfFor = function (l) { return '../../' + l + '/p/' + prod.slug + '.html'; };
          entries.push({ name: lang + '/p/' + prod.slug + '.html', data: LS.render.productPage(c, prod) });
        });
      }
    });

    // Imagenes: ya vienen en WebP, se guardan sin recomprimir.
    var used = {};
    products.forEach(function (p) { (p.images || []).forEach(function (im) { used[im.assetId] = true; }); });
    cats.forEach(function (c) { if (c.coverAssetId) used[c.coverAssetId] = true; });
    if (project.shop.logoAssetId) used[project.shop.logoAssetId] = true;
    if (project.seo.ogAssetId) used[project.seo.ogAssetId] = true;
    if (project.theme.background && project.theme.background.assetId) used[project.theme.background.assetId] = true;

    var ids = Object.keys(used);
    var wm = project.watermark && project.watermark.enabled ? project.watermark : null;
    var chain = Promise.resolve();
    ids.forEach(function (id, i) {
      chain = chain.then(function () {
        onProgress(i / ids.length, 'img');
        if (!wm) {
          // Sin marca de agua se copian los bytes ya guardados: recodificar no
          // aportaria nada y cuesta segundos por foto.
          return Promise.all([LS.media.bytes(id, 'full'), LS.media.bytes(id, 'thumb')]).then(function (r) {
            if (r[0]) entries.push({ name: 'assets/img/' + id + '.webp', data: r[0], compress: false });
            if (r[1]) entries.push({ name: 'assets/img/' + id + '-thumb.webp', data: r[1], compress: false });
          });
        }
        return Promise.all([
          LS.media.reencode(id, LS.media.SIZES.full, 0.82, wm),
          LS.media.reencode(id, LS.media.SIZES.thumb, 0.78, wm),
        ]).then(function (blobs) {
          return Promise.all(blobs.map(function (b) {
            return b ? b.arrayBuffer().then(function (buf) { return new Uint8Array(buf); }) : null;
          }));
        }).then(function (r) {
          if (r[0]) entries.push({ name: 'assets/img/' + id + '.webp', data: r[0], compress: false });
          if (r[1]) entries.push({ name: 'assets/img/' + id + '-thumb.webp', data: r[1], compress: false });
        });
      });
    });

    return chain.then(function () {
      onProgress(0.9, 'zip');
      return LS.zip.write(entries);
    }).then(function (blob) {
      running = false;
      onProgress(1, 'done');
      return {
        blob: blob,
        pages: entries.filter(function (e) { return /\.html$/.test(e.name); }).length,
        images: ids.length,
        filename: (LS.model.slugify(project.shop.name) || 'catalogo') + '-web.zip',
      };
    }).catch(function (e) { running = false; throw e; });
  }

  // ── Archivo unico ───────────────────────────────────────────────────────

  function exportSingle(project, opts) {
    opts = opts || {};
    var onProgress = opts.onProgress || function () {};
    var quality = opts.quality != null ? opts.quality : 0.72;
    var budget = opts.budget != null ? opts.budget : SINGLE_BUDGET;

    var blocked = guard(project, true);
    if (blocked) return Promise.reject(new Error(blocked));
    running = true;

    var langs = activeLangs(project);
    var products = LS.model.productsOf(project);
    var crypt = project.shop.b2b.pricesHidden ? encryptPrices(project) : null;

    // Se incrusta una foto por producto en tamano rejilla; la galeria ampliada
    // solo para los destacados. Meter todas a tamano completo dispara el archivo
    // a 70 MB y deja de ser mandable por WhatsApp, que es su unica razon de ser.
    var need = [];
    products.forEach(function (p, idx) {
      var imgs = p.images || [];
      imgs.forEach(function (im, i) {
        if (i === 0) need.push({ id: im.assetId, kind: 'thumb', edge: SINGLE_MAIN });
        else if (i === 1) need.push({ id: im.assetId, kind: 'thumb', edge: SINGLE_MAIN });
        else if (p.featured) need.push({ id: im.assetId, kind: 'thumb', edge: SINGLE_MAIN });
      });
      if (p.featured && imgs[0]) need.push({ id: imgs[0].assetId, kind: 'full', edge: SINGLE_ZOOM });
    });
    if (project.shop.logoAssetId) need.push({ id: project.shop.logoAssetId, kind: 'thumb', edge: 220 });

    var map = {};
    var seenKey = {};
    var wmSingle = project.watermark && project.watermark.enabled ? project.watermark : null;
    var chain = Promise.resolve();
    need.forEach(function (n, i) {
      var k = n.id + ':' + n.kind;
      if (seenKey[k]) return;
      seenKey[k] = true;
      chain = chain.then(function () {
        onProgress(i / need.length, 'img');
        return LS.media.reencode(n.id, n.edge, quality, wmSingle).then(function (blob) {
          if (!blob) return;
          return new Promise(function (res) {
            var fr = new FileReader();
            fr.onload = function () { map[k] = fr.result; res(); };
            fr.onerror = function () { res(); };
            fr.readAsDataURL(blob);
          });
        });
      });
    });

    return chain.then(function () {
      onProgress(0.85, 'html');
      var lang = project.shop.langs.default;
      var ctx = {
        project: project,
        theme: LS.theme.normalize(project.theme),
        lang: lang,
        langs: langs,
        mode: 'single',
        baseUrl: '',
        rel: '',
        galleryKind: 'full',
        watermark: LS.license.caps.watermark,
        branding: LS.license.caps.branding,
        licenceName: LS.license.name,
        sentFrom: project.shop.name || '',
        asset: function (id, kind) {
          return map[id + ':' + kind] || map[id + ':thumb'] || '';
        },
        absAsset: function (id, kind) { return ctx.asset(id, kind); },
        lqip: function (id) {
          var a = (project.assets || []).filter(function (x) { return x.id === id; })[0];
          return a && a.lqip ? a.lqip : '';
        },
        link: {
          home: function () { return '#/'; },
          category: function () { return '#/'; },
          product: function (p) { return '#/p/' + encodeURIComponent(p.ref); },
          self: function () { return '#'; },
          homeAbs: function () { return ''; },
          categoryAbs: function () { return ''; },
          productAbs: function () { return ''; },
        },
        selfFor: function () { return '#'; },
      };
      if (crypt) { ctx.priceSalt = crypt.salt; ctx.priceBlob = crypt.blob; }

      var html = LS.render.indexPage(ctx);
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      running = false;
      onProgress(1, 'done');
      return {
        blob: blob,
        size: blob.size,
        overBudget: blob.size > budget,
        budget: budget,
        filename: (LS.model.slugify(project.shop.name) || 'catalogo') + '.html',
      };
    }).catch(function (e) { running = false; throw e; });
  }

  /** Estimacion rapida del archivo unico, sin generarlo. */
  function estimateSingle(project, quality) {
    var q = quality != null ? quality : 0.72;
    var products = LS.model.productsOf(project);
    var byId = {};
    (project.assets || []).forEach(function (a) { byId[a.id] = a; });

    var total = 60 * 1024; // HTML + CSS + JS del catalogo
    var counted = {};
    products.forEach(function (p) {
      (p.images || []).forEach(function (im, i) {
        if (i > 1 && !p.featured) return;
        var a = byId[im.assetId];
        if (!a || counted[im.assetId + i]) return;
        counted[im.assetId + i] = true;
        // El thumb guardado es de 480 px con calidad 0.78; se escala por area y
        // por calidad, y se anade el 37 % que engorda base64.
        var scale = Math.pow(SINGLE_MAIN / 480, 2) * (q / 0.78);
        total += (a.bytesThumb || 40000) * scale * 1.37;
      });
      if (p.featured && p.images[0]) {
        var a2 = byId[p.images[0].assetId];
        if (a2) total += (a2.bytesFull || 180000) * Math.pow(SINGLE_ZOOM / 1600, 2) * (q / 0.82) * 1.37;
      }
    });
    return Math.round(total);
  }

  function estimateSite(project) {
    var langs = activeLangs(project);
    var products = LS.model.productsOf(project);
    var pages = langs.length * (1 + project.categories.length + (LS.license.can('productPages') ? products.length : 0)) + 1;
    var imgBytes = 0;
    var used = {};
    products.forEach(function (p) { (p.images || []).forEach(function (im) { used[im.assetId] = true; }); });
    (project.assets || []).forEach(function (a) {
      if (used[a.id]) imgBytes += (a.bytesFull || 0) + (a.bytesThumb || 0);
    });
    // El HTML repetido comprime muchisimo: ~22 % medido en las pruebas.
    return { pages: pages, images: Object.keys(used).length, bytes: Math.round(pages * 26000 * 0.23 + imgBytes) };
  }

  // ── Proyecto ────────────────────────────────────────────────────────────

  function exportBundle(project, opts) {
    opts = opts || {};
    var onProgress = opts.onProgress || function () {};
    var clean = JSON.parse(JSON.stringify(project));
    // __art solo existe mientras se siembra la demo; no debe viajar.
    (clean.products || []).forEach(function (p) { delete p.__art; });

    var entries = [{ name: 'project.json', data: JSON.stringify(clean, null, 2) }];
    var ids = (project.assets || []).map(function (a) { return a.id; });
    var chain = Promise.resolve();

    ids.forEach(function (id, i) {
      chain = chain.then(function () {
        onProgress(i / Math.max(1, ids.length), 'img');
        return Promise.all([LS.media.bytes(id, 'full'), LS.media.bytes(id, 'thumb')]).then(function (r) {
          if (r[0]) entries.push({ name: 'assets/' + id + '-full.webp', data: r[0], compress: false });
          if (r[1]) entries.push({ name: 'assets/' + id + '-thumb.webp', data: r[1], compress: false });
        });
      });
    });

    return chain.then(function () {
      return LS.zip.write(entries);
    }).then(function (blob) {
      onProgress(1, 'done');
      return {
        blob: blob,
        filename: (LS.model.slugify(project.meta.name) || 'proyecto') + '.liquidstand',
      };
    });
  }

  function importBundle(file) {
    return LS.zip.read(file).then(function (files) {
      var raw = files['project.json'];
      if (!raw) throw new Error('El archivo no contiene ningún proyecto.');
      var project = JSON.parse(new TextDecoder().decode(raw));
      LS.model.migrate(project);

      var puts = [];
      Object.keys(files).forEach(function (name) {
        var m = /^assets\/(.+)-(full|thumb)\.webp$/.exec(name);
        if (!m) return;
        puts.push(LS.media.put(m[1], m[2], new Blob([files[name]], { type: 'image/webp' })));
      });
      return Promise.all(puts).then(function () { return project; });
    });
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Margen antes de revocar: si se revoca de inmediato, Chrome a veces
    // cancela la descarga antes de haberla escrito.
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  LS.exporter = {
    SINGLE_BUDGET: SINGLE_BUDGET,
    exportSite: exportSite,
    exportSingle: exportSingle,
    exportBundle: exportBundle,
    importBundle: importBundle,
    estimateSingle: estimateSingle,
    estimateSite: estimateSite,
    encryptPrices: encryptPrices,
    activeLangs: activeLangs,
    siteCtx: siteCtx,
    download: download,

    exportJson: function (project) {
      var clean = JSON.parse(JSON.stringify(project));
      (clean.products || []).forEach(function (p) { delete p.__art; });
      return {
        blob: new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' }),
        filename: (LS.model.slugify(project.meta.name) || 'proyecto') + '.json',
      };
    },
  };
})();
