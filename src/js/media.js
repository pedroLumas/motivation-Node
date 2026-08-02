/* ---------------------------------------------------------------------------
   Liquidstand — pipeline de imagenes.

   Un catalogo de moda son cientos de fotos hechas con el movil. Tres cosas
   dictan el diseno de este modulo:

   1. localStorage (~5 MB) no da ni para diez fotos: los bytes van a IndexedDB.
      Comprobado en la sonda: IndexedDB SI funciona bajo file:// y da ~827 MB.
   2. Las fotos de movil vienen rotadas por EXIF. Sin
      imageOrientation:'from-image' medio catalogo sale tumbado.
   3. 200 productos x 4 fotos = 800 object URLs. Sin liberarlos, Chrome no
      devuelve la memoria y el portatil de la nave se arrastra. De ahi la cache
      LRU con contador de referencias.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  var DB_NAME = 'liquidstand';
  var DB_VER = 1;
  var STORE = 'blobs';

  var SIZES = { full: 1600, thumb: 480, lqip: 24 };
  var QUALITY = { full: 0.82, thumb: 0.78, lqip: 0.5 };
  var URL_CAP = 300;

  var db = null;
  var memory = null;        // Reserva en memoria si IndexedDB falla.
  var encodeMime = 'image/webp';
  var canvas = null;
  var urlCache = new Map(); // key -> { url, refs, at }

  // ── Almacen ─────────────────────────────────────────────────────────────

  function openDb() {
    return new Promise(function (resolve) {
      if (!window.indexedDB) return resolve(null);
      var timer = setTimeout(function () { resolve(null); }, 2500);
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { clearTimeout(timer); return resolve(null); }
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = function () { clearTimeout(timer); resolve(req.result); };
      req.onerror = function () { clearTimeout(timer); resolve(null); };
      req.onblocked = function () { clearTimeout(timer); resolve(null); };
    });
  }

  function tx(mode) {
    return db.transaction(STORE, mode).objectStore(STORE);
  }

  function idbPut(key, blob) {
    return new Promise(function (resolve, reject) {
      var r = tx('readwrite').put(blob, key);
      r.onsuccess = function () { resolve(); };
      r.onerror = function () { reject(r.error); };
    });
  }

  function idbGet(key) {
    return new Promise(function (resolve, reject) {
      var r = tx('readonly').get(key);
      r.onsuccess = function () { resolve(r.result || null); };
      r.onerror = function () { reject(r.error); };
    });
  }

  function idbDel(key) {
    return new Promise(function (resolve) {
      var r = tx('readwrite').delete(key);
      r.onsuccess = r.onerror = function () { resolve(); };
    });
  }

  function key(id, kind) { return id + ':' + (kind || 'full'); }

  var quotaHit = false;

  function put(id, kind, blob) {
    if (!db) { memory.set(key(id, kind), blob); return Promise.resolve(); }
    return idbPut(key(id, kind), blob).catch(function (err) {
      /* Quedarse sin espacio a mitad de subir 200 fotos es un fallo realista y
         hay que decirlo con algo accionable: el mensaje por defecto del
         navegador («QuotaExceededError») no le dice nada a un tendero. */
      var name = err && err.name;
      if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        quotaHit = true;
        throw new Error('SIN_ESPACIO');
      }
      throw err;
    });
  }

  function get(id, kind) {
    if (!db) return Promise.resolve(memory.get(key(id, kind)) || null);
    return idbGet(key(id, kind));
  }

  // ── Codificacion ────────────────────────────────────────────────────────

  function getCanvas(w, h) {
    if (!canvas) {
      canvas = typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(w, h)
        : document.createElement('canvas');
    }
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  function encode(cv, mime, quality) {
    if (cv.convertToBlob) return cv.convertToBlob({ type: mime, quality: quality });
    return new Promise(function (resolve) {
      cv.toBlob(function (b) { resolve(b); }, mime, quality);
    });
  }

  /** WebP se detecta una vez al arrancar. AVIF no: Chrome finge y devuelve PNG. */
  function detectWebp() {
    var c = document.createElement('canvas');
    c.width = c.height = 8;
    c.getContext('2d').fillRect(0, 0, 4, 4);
    try {
      encodeMime = c.toDataURL('image/webp').indexOf('data:image/webp') === 0 ? 'image/webp' : 'image/jpeg';
    } catch (e) {
      encodeMime = 'image/jpeg';
    }
    return encodeMime;
  }

  /**
   * Reduce por mitades sucesivas antes del paso final.
   * Un unico drawImage de 4000 px a 480 px produce dientes de sierra visibles en
   * rayas finas y en la trama del tejido, que es exactamente lo que el comprador
   * mira. Bajar de dos en dos lo evita.
   */
  function scaleTo(bitmap, maxEdge, mime, quality, wm) {
    var w = bitmap.width, h = bitmap.height;
    var scale = Math.min(1, maxEdge / Math.max(w, h));
    var tw = Math.max(1, Math.round(w * scale));
    var th = Math.max(1, Math.round(h * scale));

    var src = bitmap, cw = w, ch = h;
    var tmp = null;
    while (cw / 2 >= tw && ch / 2 >= th && cw > 2 && ch > 2) {
      cw = Math.max(tw, Math.floor(cw / 2));
      ch = Math.max(th, Math.floor(ch / 2));
      tmp = tmp || (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(cw, ch) : document.createElement('canvas'));
      tmp.width = cw; tmp.height = ch;
      var tc = tmp.getContext('2d');
      tc.imageSmoothingEnabled = true;
      tc.imageSmoothingQuality = 'high';
      tc.drawImage(src, 0, 0, cw, ch);
      src = tmp;
    }

    var cv = getCanvas(tw, th);
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, tw, th);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, tw, th);
    stamp(ctx, tw, th, wm);
    return encode(cv, mime, quality).then(function (blob) {
      return { blob: blob, w: tw, h: th };
    });
  }

  /**
   * Marca de agua sobre la foto.
   *
   * En el mayorista las fotos se copian constantemente: un competidor coge tu
   * catálogo y revende tu género con TUS fotos. Estamparlas con el nombre de la
   * tienda no lo impide, pero lo vuelve incómodo y deja rastro de quién es el
   * dueño de la imagen.
   *
   * Se aplica al EXPORTAR, nunca al guardar: quemarla en el original sería
   * destructivo e irreversible, y quien quite la marca de agua después se
   * quedaría sin fotos.
   */
  function stamp(ctx2d, w, h, wm) {
    if (!wm || !wm.enabled || !wm.text) return;
    var size = Math.max(9, Math.round(Math.min(w, h) * (wm.scale || 0.06)));
    ctx2d.save();
    ctx2d.globalAlpha = wm.opacity != null ? wm.opacity : 0.3;
    ctx2d.font = '700 ' + size + 'px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx2d.fillStyle = '#ffffff';
    ctx2d.strokeStyle = 'rgba(0,0,0,.4)';
    ctx2d.lineWidth = Math.max(1, size / 12);
    ctx2d.textBaseline = 'alphabetic';

    if (wm.position === 'tile') {
      // Repetida en diagonal: es la que de verdad estorba al que quiere recortarla.
      var m = ctx2d.measureText(wm.text);
      var stepX = m.width + size * 2.2;
      var stepY = size * 3.4;
      ctx2d.translate(w / 2, h / 2);
      ctx2d.rotate(-Math.PI / 9);
      ctx2d.translate(-w / 2, -h / 2);
      for (var y = -h; y < h * 2; y += stepY) {
        for (var x = -w; x < w * 2; x += stepX) {
          ctx2d.strokeText(wm.text, x, y);
          ctx2d.fillText(wm.text, x, y);
        }
      }
      ctx2d.restore();
      return;
    }

    var tw = ctx2d.measureText(wm.text).width;
    var pad = Math.round(size * 0.7);
    var px, py;
    if (wm.position === 'bl') { px = pad; py = h - pad; }
    else if (wm.position === 'tl') { px = pad; py = pad + size; }
    else if (wm.position === 'tr') { px = w - tw - pad; py = pad + size; }
    else if (wm.position === 'center') { px = (w - tw) / 2; py = (h + size) / 2; }
    else { px = w - tw - pad; py = h - pad; }
    ctx2d.strokeText(wm.text, px, py);
    ctx2d.fillText(wm.text, px, py);
    ctx2d.restore();
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }

  function fileBytes(file) {
    return file.arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  // ── Ingesta ─────────────────────────────────────────────────────────────

  /**
   * Procesa un blob de imagen y devuelve el descriptor del activo.
   * Deduplica por hash del contenido: en una tienda es constante subir la misma
   * foto para varios productos, y reprocesarla cuesta segundos por nada.
   */
  function ingestBlob(blob, name, assets) {
    return fileBytes(blob).then(function (bytes) {
      var hash = window.LSHash.hex(window.LSHash.digest(bytes)).slice(0, 32);
      var existing = (assets || []).filter(function (a) { return a.hash === hash; })[0];
      if (existing) return { asset: existing, duplicate: true };

      return createImageBitmap(blob, { imageOrientation: 'from-image' }).then(function (bmp) {
        var id = LS.model.uid('a');
        var meta = { id: id, kind: 'image', mime: encodeMime, hash: hash, originalName: name || '', createdAt: Date.now() };

        return scaleTo(bmp, SIZES.full, encodeMime, QUALITY.full)
          .then(function (full) {
            meta.w = full.w; meta.h = full.h; meta.bytesFull = full.blob.size;
            return put(id, 'full', full.blob);
          })
          .then(function () { return scaleTo(bmp, SIZES.thumb, encodeMime, QUALITY.thumb); })
          .then(function (thumb) {
            meta.bytesThumb = thumb.blob.size;
            return put(id, 'thumb', thumb.blob);
          })
          .then(function () { return scaleTo(bmp, SIZES.lqip, encodeMime, QUALITY.lqip); })
          .then(function (lq) { return blobToDataUrl(lq.blob); })
          .then(function (uri) {
            // El LQIP viaja dentro del JSON del proyecto: ~600 bytes que evitan
            // el salto blanco mientras carga la foto de verdad.
            meta.lqip = uri.length < 3000 ? uri : '';
            bmp.close && bmp.close();
            return { asset: meta, duplicate: false };
          });
      });
    });
  }

  var MAX_FILE = 30 * 1024 * 1024;   // 30 MB no es una foto de producto

  function isImage(file) {
    return file && /^image\//.test(file.type || '') && !/svg\+xml/.test(file.type);
  }

  /**
   * Ingesta secuencial con cesion de control entre fotos.
   * Secuencial a proposito: en paralelo, 40 decodificaciones simultaneas de
   * JPEG de 12 megapixeles agotan la memoria de un portatil modesto.
   */
  function ingestFiles(files, assets, onProgress) {
    var list = Array.prototype.slice.call(files || []);
    var skipped = list.filter(function (f) { return !isImage(f); }).length;
    list = list.filter(isImage);

    var out = [], dups = 0, failed = [];
    var chain = Promise.resolve();
    var pool = (assets || []).slice();
    quotaHit = false;

    list.forEach(function (file, i) {
      chain = chain.then(function () {
        if (quotaHit) { failed.push({ name: file.name, reason: 'SIN_ESPACIO' }); return; }
        if (onProgress) onProgress(i, list.length);
        if (file.size > MAX_FILE) {
          failed.push({ name: file.name, reason: 'DEMASIADO_GRANDE' });
          return;
        }
        return ingestBlob(file, file.name, pool).then(function (r) {
          if (r.duplicate) dups++;
          else pool.push(r.asset);
          out.push(r.asset);
          // Devolvemos el hilo al navegador para que la barra de progreso se pinte.
          return new Promise(function (res) { setTimeout(res, 0); });
        }).catch(function (err) {
          /* Una foto que falla no puede tirar el lote entero: se anota y se
             sigue. Antes solo se escribia en la consola, donde el usuario no
             mira nunca. */
          failed.push({
            name: file.name,
            reason: err && err.message === 'SIN_ESPACIO' ? 'SIN_ESPACIO' : 'ILEGIBLE',
          });
        });
      });
    });

    return chain.then(function () {
      if (onProgress) onProgress(list.length, list.length);
      return { assets: out, duplicates: dups, skipped: skipped, failed: failed, quota: quotaHit };
    });
  }

  /** Convierte un SVG en mapa de bits y lo mete por el canal normal. */
  function ingestSvg(svg, name, assets) {
    var blob = new Blob([svg], { type: 'image/svg+xml' });
    var url = URL.createObjectURL(blob);
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('svg')); };
      img.src = url;
    }).then(function (img) {
      var cv = document.createElement('canvas');
      cv.width = img.naturalWidth || 900;
      cv.height = img.naturalHeight || 1200;
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      return new Promise(function (res) { cv.toBlob(res, 'image/jpeg', 0.9); });
    }).then(function (raster) {
      return ingestBlob(raster, name, assets);
    });
  }

  // ── URLs de objeto ──────────────────────────────────────────────────────

  function evict() {
    if (urlCache.size <= URL_CAP) return;
    var free = [];
    urlCache.forEach(function (v, k) { if (v.refs <= 0) free.push([k, v.at]); });
    free.sort(function (a, b) { return a[1] - b[1]; });
    var drop = Math.min(free.length, urlCache.size - URL_CAP);
    for (var i = 0; i < drop; i++) {
      var k = free[i][0];
      URL.revokeObjectURL(urlCache.get(k).url);
      urlCache.delete(k);
    }
  }

  /** Reserva una URL para pintar. Hay que soltarla con release(). */
  function acquire(id, kind) {
    var k = key(id, kind);
    var hit = urlCache.get(k);
    if (hit) { hit.refs++; hit.at = Date.now(); return Promise.resolve(hit.url); }
    return get(id, kind).then(function (blob) {
      if (!blob) return '';
      var again = urlCache.get(k);
      if (again) { again.refs++; return again.url; }
      var url = URL.createObjectURL(blob);
      urlCache.set(k, { url: url, refs: 1, at: Date.now() });
      evict();
      return url;
    });
  }

  function release(id, kind) {
    var hit = urlCache.get(key(id, kind));
    if (hit && hit.refs > 0) { hit.refs--; hit.at = Date.now(); }
  }

  function revokeAll() {
    urlCache.forEach(function (v) { URL.revokeObjectURL(v.url); });
    urlCache.clear();
  }

  // ── API ─────────────────────────────────────────────────────────────────

  LS.media = {
    SIZES: SIZES,

    init: function () {
      detectWebp();
      return openDb().then(function (d) {
        db = d;
        if (!db) memory = new Map();
        if (navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(function () {});
        }
        window.addEventListener('beforeunload', revokeAll);
        return { persistent: !!db, mime: encodeMime };
      });
    },

    get durable() { return !!db; },
    get mime() { return encodeMime; },

    ingestFiles: ingestFiles,
    ingestBlob: ingestBlob,
    ingestSvg: ingestSvg,
    stamp: stamp,
    put: put,
    get: get,
    acquire: acquire,
    release: release,
    revokeAll: revokeAll,

    remove: function (id) {
      ['full', 'thumb'].forEach(function (kind) {
        var k = key(id, kind);
        var hit = urlCache.get(k);
        if (hit) { URL.revokeObjectURL(hit.url); urlCache.delete(k); }
        if (db) idbDel(k); else memory.delete(k);
      });
    },

    dataUrl: function (id, kind) {
      return get(id, kind).then(function (blob) {
        return blob ? blobToDataUrl(blob) : '';
      });
    },

    bytes: function (id, kind) {
      return get(id, kind).then(function (blob) {
        return blob ? blob.arrayBuffer().then(function (b) { return new Uint8Array(b); }) : null;
      });
    },

    /**
     * Recodifica desde el original guardado. Es lo que da sentido al mando de
     * calidad al exportar: el archivo unico se ajusta al presupuesto de tamano
     * sin volver a pedir las fotos.
     */
    reencode: function (id, maxEdge, quality, wm) {
      return get(id, 'full').then(function (blob) {
        if (!blob) return null;
        return createImageBitmap(blob).then(function (bmp) {
          return scaleTo(bmp, maxEdge, encodeMime, quality, wm).then(function (r) {
            bmp.close && bmp.close();
            return r.blob;
          });
        });
      });
    },

    estimate: function () {
      if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
      return navigator.storage.estimate().catch(function () { return null; });
    },

    /** Limpia bytes de activos que ya no referencia ningun producto. */
    gc: function (project) {
      var live = {};
      (project.assets || []).forEach(function (a) { live[a.id] = true; });
      var used = {};
      project.products.forEach(function (p) {
        (p.images || []).forEach(function (im) { used[im.assetId] = true; });
      });
      project.categories.forEach(function (c) { if (c.coverAssetId) used[c.coverAssetId] = true; });
      if (project.shop.logoAssetId) used[project.shop.logoAssetId] = true;
      if (project.seo.ogAssetId) used[project.seo.ogAssetId] = true;
      if (project.theme.background && project.theme.background.assetId) used[project.theme.background.assetId] = true;

      var dropped = 0;
      project.assets = (project.assets || []).filter(function (a) {
        if (used[a.id]) return true;
        LS.media.remove(a.id);
        dropped++;
        return false;
      });
      return dropped;
    },
  };
})();
