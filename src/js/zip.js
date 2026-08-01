/* ---------------------------------------------------------------------------
   Liquidstand — escritor y lector ZIP sin dependencias.

   Se escribe a mano en vez de tirar de JSZip porque el editor tiene que
   funcionar sin red: no hay CDN que valga en una nave de Cobo Calleja.

   Politica de compresion:
     - HTML/CSS/JS/XML/TXT/JSON -> metodo 8 (deflate-raw). Un sitio de 200
       productos son ~630 paginas casi identicas; deflate las deja en la quinta
       parte.
     - WebP/JPEG/PNG -> metodo 0 (store). Ya vienen comprimidas; volver a
       comprimirlas cuesta segundos y ahorra menos del 1 %.

   Sin ZIP64: un catalogo no se acerca ni de lejos a los 4 GB. Se comprueba y se
   lanza un error claro en vez de emitir un archivo silenciosamente corrupto.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  var LOCAL_SIG = 0x04034b50;
  var CENTRAL_SIG = 0x02014b50;
  var EOCD_SIG = 0x06054b50;
  var UTF8_FLAG = 0x0800;
  var MAX_U32 = 0xffffffff;
  var MAX_ENTRIES = 0xffff;

  var crcTable = null;

  function table() {
    if (crcTable) return crcTable;
    crcTable = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[i] = c >>> 0;
    }
    return crcTable;
  }

  /** CRC32 SIEMPRE sobre los bytes SIN comprimir, tambien con metodo 8. */
  function crc32(bytes) {
    var t = table();
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function utf8(str) { return new TextEncoder().encode(str); }

  /**
   * Fecha y hora en formato MS-DOS.
   * El ano se recorta a [1980, 2107]: un portatil de tienda con la pila de la
   * BIOS gastada declara 1970 y produciria un campo negativo, es decir, un ZIP
   * que ningun extractor abre.
   */
  function dosDateTime(date) {
    var d = date instanceof Date && !isNaN(date) ? date : new Date();
    var y = Math.min(2107, Math.max(1980, d.getFullYear()));
    return {
      date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
      time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    };
  }

  function deflateRaw(bytes) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
    try {
      var cs = new CompressionStream('deflate-raw');
      var stream = new Blob([bytes]).stream().pipeThrough(cs);
      return new Response(stream).arrayBuffer().then(function (buf) {
        return new Uint8Array(buf);
      }).catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function inflateRaw(bytes) {
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  var TEXTY = /\.(html?|css|js|mjs|json|xml|txt|svg|webmanifest|md)$/i;

  function sanitize(name) {
    return String(name)
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/\/{2,}/g, '/')
      .split('/')
      .filter(function (part) { return part && part !== '.' && part !== '..'; })
      .join('/');
  }

  /** Entradas de directorio explicitas: algunos extractores de Windows las piden. */
  function directoriesFor(names) {
    var dirs = {};
    names.forEach(function (n) {
      var parts = n.split('/');
      parts.pop();
      var acc = '';
      parts.forEach(function (p) {
        acc += p + '/';
        dirs[acc] = true;
      });
    });
    return Object.keys(dirs).sort();
  }

  /**
   * @param {Array} entries [{ name, data: Uint8Array|string, compress?, date? }]
   * @returns {Promise<Blob>}
   */
  function write(entries, opts) {
    opts = opts || {};
    var now = new Date();

    var files = entries.map(function (e) {
      var name = sanitize(e.name);
      var data = typeof e.data === 'string' ? utf8(e.data) : (e.data || new Uint8Array(0));
      var compress = e.compress != null ? e.compress : TEXTY.test(name);
      return { name: name, data: data, compress: compress, date: e.date || now, dir: false };
    });

    if (opts.directories !== false) {
      var dirEntries = directoriesFor(files.map(function (f) { return f.name; })).map(function (d) {
        return { name: d, data: new Uint8Array(0), compress: false, date: now, dir: true };
      });
      files = dirEntries.concat(files);
    }

    if (files.length > MAX_ENTRIES) {
      return Promise.reject(new Error('El ZIP supera las ' + MAX_ENTRIES + ' entradas (ZIP64 no implementado).'));
    }

    // Comprime primero, para conocer csize antes de escribir la cabecera local.
    // Asi no hace falta el descriptor de datos (bit 0x08), que es la fuente
    // clasica de archivos corruptos al mezclarlo con tamanos ya escritos.
    var prepared = files.reduce(function (chain, f) {
      return chain.then(function (acc) {
        f.crc = crc32(f.data);
        f.usize = f.data.length;
        if (!f.compress || f.usize === 0) {
          f.method = 0;
          f.out = f.data;
          acc.push(f);
          return acc;
        }
        return deflateRaw(f.data).then(function (z) {
          // Si deflate no ayuda (o no existe), se guarda tal cual.
          if (z && z.length < f.usize) { f.method = 8; f.out = z; }
          else { f.method = 0; f.out = f.data; }
          acc.push(f);
          return acc;
        });
      });
    }, Promise.resolve([]));

    return prepared.then(function (list) {
      var chunks = [];
      var central = [];
      var offset = 0;

      list.forEach(function (f) {
        var nameBytes = utf8(f.name);
        var dt = dosDateTime(f.date);
        var localOffset = offset;

        var head = new Uint8Array(30 + nameBytes.length);
        var hv = new DataView(head.buffer);
        hv.setUint32(0, LOCAL_SIG, true);
        hv.setUint16(4, 20, true);
        hv.setUint16(6, UTF8_FLAG, true);
        hv.setUint16(8, f.method, true);
        hv.setUint16(10, dt.time, true);
        hv.setUint16(12, dt.date, true);
        hv.setUint32(14, f.crc, true);
        hv.setUint32(18, f.out.length, true);
        hv.setUint32(22, f.usize, true);
        hv.setUint16(26, nameBytes.length, true);
        hv.setUint16(28, 0, true);
        head.set(nameBytes, 30);

        chunks.push(head);
        if (f.out.length) chunks.push(f.out);
        offset += head.length + f.out.length;

        var cd = new Uint8Array(46 + nameBytes.length);
        var cv = new DataView(cd.buffer);
        cv.setUint32(0, CENTRAL_SIG, true);
        cv.setUint16(4, 0x031e, true);            // hecho por: UNIX, spec 3.0
        cv.setUint16(6, 20, true);
        cv.setUint16(8, UTF8_FLAG, true);
        cv.setUint16(10, f.method, true);
        cv.setUint16(12, dt.time, true);
        cv.setUint16(14, dt.date, true);
        cv.setUint32(16, f.crc, true);
        cv.setUint32(20, f.out.length, true);
        cv.setUint32(24, f.usize, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);                // extra
        cv.setUint16(32, 0, true);                // comentario
        cv.setUint16(34, 0, true);                // disco
        cv.setUint16(36, 0, true);                // atributos internos
        // Permisos UNIX en los 16 bits altos; el bit 0x10 marca directorio.
        cv.setUint32(38, f.dir ? ((0x41ed << 16) >>> 0) | 0x10 : (0x81a4 << 16) >>> 0, true);
        cv.setUint32(42, localOffset, true);
        cd.set(nameBytes, 46);
        central.push(cd);
      });

      var cdOffset = offset;
      var cdSize = central.reduce(function (n, c) { return n + c.length; }, 0);

      if (cdOffset > MAX_U32 || cdSize > MAX_U32) {
        throw new Error('El ZIP supera los 4 GB (ZIP64 no implementado).');
      }

      var eocd = new Uint8Array(22);
      var ev = new DataView(eocd.buffer);
      ev.setUint32(0, EOCD_SIG, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, list.length, true);
      ev.setUint16(10, list.length, true);
      ev.setUint32(12, cdSize, true);
      ev.setUint32(16, cdOffset, true);
      ev.setUint16(20, 0, true);

      // Blob a partir de trozos: evita reservar 40 MB contiguos en un portatil justo.
      return new Blob(chunks.concat(central, [eocd]), { type: 'application/zip' });
    });
  }

  /**
   * Lee un ZIP. Necesario para abrir los .liquidstand.
   * Verifica el CRC de cada entrada: una copia truncada en un USB es un fallo
   * perfectamente realista aqui, y es mejor decirlo que abrir medio catalogo.
   */
  function read(source) {
    var toBytes = source instanceof Blob
      ? source.arrayBuffer().then(function (b) { return new Uint8Array(b); })
      : Promise.resolve(source);

    return toBytes.then(function (buf) {
      var dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

      // El EOCD esta al final, pero puede llevar comentario: se busca hacia atras.
      var eocd = -1;
      var from = Math.max(0, buf.length - 66000);
      for (var i = buf.length - 22; i >= from; i--) {
        if (dv.getUint32(i, true) === EOCD_SIG) { eocd = i; break; }
      }
      if (eocd < 0) throw new Error('No parece un archivo ZIP.');

      var count = dv.getUint16(eocd + 10, true);
      var cdOffset = dv.getUint32(eocd + 16, true);

      var out = {};
      var chain = Promise.resolve();
      var p = cdOffset;

      for (var n = 0; n < count; n++) {
        if (dv.getUint32(p, true) !== CENTRAL_SIG) throw new Error('Directorio central dañado.');
        var method = dv.getUint16(p + 10, true);
        var crc = dv.getUint32(p + 16, true);
        var csize = dv.getUint32(p + 20, true);
        var usize = dv.getUint32(p + 24, true);
        var nameLen = dv.getUint16(p + 28, true);
        var extraLen = dv.getUint16(p + 30, true);
        var cmtLen = dv.getUint16(p + 32, true);
        var lho = dv.getUint32(p + 42, true);
        var name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
        p += 46 + nameLen + extraLen + cmtLen;

        if (/\/$/.test(name)) continue;

        (function (name, lho, method, csize, usize, crc) {
          chain = chain.then(function () {
            if (dv.getUint32(lho, true) !== LOCAL_SIG) throw new Error('Cabecera local dañada: ' + name);
            var lNameLen = dv.getUint16(lho + 26, true);
            var lExtraLen = dv.getUint16(lho + 28, true);
            var start = lho + 30 + lNameLen + lExtraLen;
            var raw = buf.subarray(start, start + csize);
            var data = method === 8 ? inflateRaw(raw) : Promise.resolve(raw);
            return data.then(function (bytes) {
              if (bytes.length !== usize || crc32(bytes) !== crc) {
                throw new Error('El archivo está dañado o incompleto: ' + name);
              }
              out[name] = bytes;
            });
          });
        })(name, lho, method, csize, usize, crc);
      }

      return chain.then(function () { return out; });
    });
  }

  LS.zip = {
    write: write,
    read: read,
    crc32: crc32,
    dosDateTime: dosDateTime,
    get deflateAvailable() { return typeof CompressionStream !== 'undefined'; },
  };
})();
