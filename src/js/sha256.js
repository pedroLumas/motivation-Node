/* ---------------------------------------------------------------------------
   Liquidstand — SHA-256 y HMAC escritos a mano.

   Por que no crypto.subtle: SubtleCrypto solo existe en contextos seguros.
   file:// lo es y https:// tambien, pero un http:// pelado NO. Muchas tiendas
   suben el catalogo a un hosting barato sin certificado, y ahi crypto.subtle
   es undefined: se caeria el codigo profesional que destapa los precios.
   Esta version es sincrona, no depende del contexto y sirve igual al editor,
   al validador de licencias y al catalogo generado.
   --------------------------------------------------------------------------- */
(function (root) {
  'use strict';

  var K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function digest(bytes) {
    var h = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ]);

    var len = bytes.length;
    // Relleno: 0x80, ceros y la longitud en bits como entero de 64 bits.
    var padded = new Uint8Array(((len + 8) >> 6 << 6) + 64);
    padded.set(bytes);
    padded[len] = 0x80;
    var bitLenHi = Math.floor(len / 536870912);
    var bitLenLo = (len << 3) >>> 0;
    var dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 8, bitLenHi, false);
    dv.setUint32(padded.length - 4, bitLenLo, false);

    var w = new Uint32Array(64);
    for (var off = 0; off < padded.length; off += 64) {
      for (var i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (i = 16; i < 64; i++) {
        var s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e;
        e = (d + t1) >>> 0;
        d = c; c = b; b = a;
        a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0;
      h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0;
      h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }

    var out = new Uint8Array(32);
    var ov = new DataView(out.buffer);
    for (var j = 0; j < 8; j++) ov.setUint32(j * 4, h[j], false);
    return out;
  }

  function ror(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }

  function utf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    var s = unescape(encodeURIComponent(str));
    var a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += ('0' + bytes[i].toString(16)).slice(-2);
    return s;
  }

  function hmac(key, msg) {
    var k = typeof key === 'string' ? utf8(key) : key;
    var m = typeof msg === 'string' ? utf8(msg) : msg;
    if (k.length > 64) k = digest(k);
    var pad = new Uint8Array(64);
    pad.set(k);
    var ipad = new Uint8Array(64), opad = new Uint8Array(64);
    for (var i = 0; i < 64; i++) {
      ipad[i] = pad[i] ^ 0x36;
      opad[i] = pad[i] ^ 0x5c;
    }
    var inner = new Uint8Array(64 + m.length);
    inner.set(ipad); inner.set(m, 64);
    var ih = digest(inner);
    var outer = new Uint8Array(96);
    outer.set(opad); outer.set(ih, 64);
    return digest(outer);
  }

  root.LSHash = {
    digest: digest,
    utf8: utf8,
    hex: hex,
    hmac: hmac,
    hexOf: function (str) { return hex(digest(utf8(str))); },
    hmacHex: function (key, msg) { return hex(hmac(key, msg)); },

    /**
     * Flujo de bytes pseudoaleatorio derivado de una clave, para el cifrado XOR
     * de los precios. No es AES, pero sin el codigo correcto los precios no
     * estan en el HTML: no hay nada que "mostrar" desde las herramientas del
     * navegador, que es justo lo que falla con display:none.
     */
    keystream: function (secret, n) {
      var out = new Uint8Array(n);
      var seed = utf8(secret);
      var block, i = 0, counter = 0;
      while (i < n) {
        var inp = new Uint8Array(seed.length + 4);
        inp.set(seed);
        new DataView(inp.buffer).setUint32(seed.length, counter++, false);
        block = digest(inp);
        for (var j = 0; j < block.length && i < n; j++) out[i++] = block[j];
      }
      return out;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
