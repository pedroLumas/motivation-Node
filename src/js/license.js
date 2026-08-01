/* ---------------------------------------------------------------------------
   Liquidstand — licencias de pago unico.

   Seamos honestos con lo que esto es: un disuasorio y un contrato social, no un
   DRM. El programa entero viaja en un HTML legible; cualquiera con las
   herramientas del navegador se lo salta en un minuto. Lo que protege de verdad
   el ingreso es que el comprador es un tendero que le ha pagado a una persona
   que se planto en su nave, y que las actualizaciones y el soporte vienen de esa
   persona. Se disena para que compartirlo resulte incomodo, no para que sea
   imposible.

   Por eso el nombre del titular sale en el «Acerca de» y en el pie de cada
   catalogo exportado: esa vinculacion social vale mas que cualquier ofuscacion.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  /* Base32 de Crockford: sin I, L, O ni U. Importa mas de lo que parece, porque
     el tendero lee la clave en voz alta por telefono desde una factura. */
  var ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

  /* IMPORTANTE PARA QUIEN VENDE: cambia estos fragmentos por tu secreto real
     antes de generar claves. El repositorio se publica con un marcador. Si no
     lo cambias, cualquiera que vea el codigo puede fabricarse licencias.
     Se parte en trozos solo para que no aparezca de golpe al buscar en el
     archivo; no es criptografia, es un pestillo. */
  var SALT_PARTS = ['CAMBIA', '-', 'ESTO', '-liquidstand-v1'];
  function salt() { return SALT_PARTS.join(''); }

  var TIERS = {
    /* Los topes de la demo tienen que quedar POR ENCIMA del catalogo de ejemplo
       (14 prendas, 6 categorias) o el cliente no puede meter ni una prenda suya
       sin borrar antes las de muestra, que es justo lo que se hace en la visita:
       «ponme aqui tres vestidos de los tuyos». Con 20 y 8 hay sitio de sobra
       para la demostracion y sigue siendo inservible como catalogo real, donde
       lo normal son entre 100 y 300 referencias. */
    demo: {
      id: 'demo', price: 0,
      maxProducts: 20, maxCategories: 8, maxLangs: 1,
      siteExport: false, singleExport: true, productPages: false,
      watermark: true, branding: true,
    },
    basic: {
      id: 'basic', price: 149,
      maxProducts: Infinity, maxCategories: Infinity, maxLangs: 1,
      siteExport: true, singleExport: true, productPages: false,
      watermark: false, branding: true,
    },
    pro: {
      id: 'pro', price: 299,
      maxProducts: Infinity, maxCategories: Infinity, maxLangs: 3,
      siteExport: true, singleExport: true, productPages: true,
      watermark: false, branding: true,
    },
    brand: {
      id: 'brand', price: 490,
      maxProducts: Infinity, maxCategories: Infinity, maxLangs: 3,
      siteExport: true, singleExport: true, productPages: true,
      watermark: false, branding: false,
    },
  };

  var PAID = ['basic', 'pro', 'brand'];
  var STORE_KEY = 'ls.license';

  /** Quita acentos, espacios de mas y mayusculas: el nombre se teclea a mano. */
  function normalizeName(name) {
    return String(name || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function base32(bytes) {
    var out = '', bits = 0, value = 0;
    for (var i = 0; i < bytes.length; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        out += ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
    return out;
  }

  function format(raw) {
    return raw.replace(/(.{4})(?=.)/g, '$1-');
  }

  /** Tolerante al dictado: I/L->1, O->0, U->V, y se ignoran guiones. */
  function canonical(key) {
    return String(key || '')
      .toUpperCase()
      .replace(/[\s-]/g, '')
      .replace(/[IL]/g, '1')
      .replace(/O/g, '0')
      .replace(/U/g, 'V');
  }

  function generate(name, tier) {
    if (!TIERS[tier]) throw new Error('Nivel desconocido: ' + tier);
    var payload = normalizeName(name) + '|' + tier;
    var mac = window.LSHash.hmac(salt(), payload);
    return format(base32(mac.subarray(0, 10)));
  }

  /** Compara sin salir antes de tiempo, por higiene. */
  function equal(a, b) {
    if (a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  /**
   * Verifica una pareja nombre + clave.
   * La clave lleva el nivel dentro, asi que se prueban los de pago hasta que uno
   * cuadra. Nunca caduca: es un pago unico, no una suscripcion.
   */
  function verify(name, key) {
    if (!name || !key) return null;
    var given = canonical(key);
    for (var i = 0; i < PAID.length; i++) {
      if (equal(canonical(generate(name, PAID[i])), given)) {
        return { name: String(name).trim(), tier: PAID[i] };
      }
    }
    return null;
  }

  var state = { name: '', tier: 'demo' };

  function caps() { return TIERS[state.tier] || TIERS.demo; }

  LS.license = {
    TIERS: TIERS,
    generate: generate,
    verify: verify,
    normalizeName: normalizeName,

    get state() { return { name: state.name, tier: state.tier }; },
    get tier() { return state.tier; },
    get name() { return state.name; },
    get caps() { return caps(); },
    get isDemo() { return state.tier === 'demo'; },

    /* Se revalida en cada arranque a partir de la pareja guardada. Nunca se
       persiste un booleano "activado": eso si seria trivial de falsear. */
    load: function () {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        if (!raw) return state;
        var saved = JSON.parse(raw);
        var v = verify(saved.name, saved.key);
        state = v ? v : { name: '', tier: 'demo' };
      } catch (e) {
        state = { name: '', tier: 'demo' };
      }
      return state;
    },

    activate: function (name, key) {
      var v = verify(name, key);
      if (!v) return null;
      state = v;
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ name: String(name).trim(), key: String(key).trim() }));
      } catch (e) { /* modo incognito: la licencia dura la sesion */ }
      return v;
    },

    deactivate: function () {
      state = { name: '', tier: 'demo' };
      try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    },

    /** Puerta unica para las funciones de pago. */
    can: function (feature) { return !!caps()[feature]; },

    /** Cuantos idiomas permite el nivel, acotado a los que pida el proyecto. */
    allowedLangs: function (enabled) {
      var max = caps().maxLangs;
      return (enabled || ['es']).slice(0, max === Infinity ? undefined : max);
    },

    limitReason: function (project) {
      var c = caps();
      if (project.products.length >= c.maxProducts) {
        return LS.i18n.t('lic.limitProducts', { n: c.maxProducts });
      }
      return null;
    },
  };
})();
