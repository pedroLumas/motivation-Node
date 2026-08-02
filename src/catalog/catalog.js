/* ---------------------------------------------------------------------------
   Liquidstand — script del CATALOGO generado.

   Va dentro del sitio exportado y del archivo unico. No depende de nada, ni
   siquiera del editor: se abre desde file://, desde un hosting con https o desde
   uno sin certificado, y funciona igual.

   Dos modos:
     site   -> la rejilla es HTML estatico (lo que indexa Google). Aqui solo se
               filtra el DOM que ya existe.
     single -> la rejilla la pinta este script desde LSDATA. Sale gratis el
               cambio de idioma y la ficha de producto sin generar 600 paginas.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';

  /*@inject:sha256*/

  var D = window.LSDATA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var lang = D.lang || 'es';
  var prices = null;              // se rellena al abrir la puerta de precios
  var cart = new Map();           // productId -> packs
  var CART_KEY = 'ls.cart.' + (D.id || 'x');

  function t(key) { return (D.t && D.t[key]) || key; }
  function L(obj) {
    if (obj == null) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj[D.defaultLang] || obj.es || obj.en || obj.zh || '';
  }

  function money(v) {
    if (v == null || v === '' || isNaN(v)) return '';
    try {
      return new Intl.NumberFormat({ es: 'es-ES', zh: 'zh-CN', en: 'en-GB' }[lang] || 'es-ES',
        { style: 'currency', currency: D.currency || 'EUR' }).format(Number(v));
    } catch (e) { return Number(v).toFixed(2) + ' ' + (D.currency || 'EUR'); }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ── Precios cifrados ────────────────────────────────────────────────────
  /* Ocultar precios con display:none es teatro: el competidor abre el codigo
     fuente y los lee. Aqui los precios van cifrados con una clave derivada del
     codigo profesional. Sin el codigo no hay nada que revelar, porque no
     estan. */

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function tryUnlock(code) {
    if (!D.priceBlob) return false;
    try {
      var secret = LSHash.hexOf(String(code).trim().toUpperCase() + '|' + (D.salt || ''));
      var data = b64ToBytes(D.priceBlob);
      var ks = LSHash.keystream(secret, data.length);
      var out = new Uint8Array(data.length);
      for (var i = 0; i < data.length; i++) out[i] = data[i] ^ ks[i];
      var json = new TextDecoder().decode(out);
      var parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') return false;
      prices = parsed;
      try { sessionStorage.setItem('ls.gate.' + (D.id || 'x'), String(code).trim().toUpperCase()); } catch (e) {}
      return true;
    } catch (e) {
      return false;
    }
  }

  function priceOf(id) {
    if (!D.pricesHidden) return (D.prices && D.prices[id]) || null;
    return prices ? prices[id] : null;
  }

  var unlocked = function () { return !D.pricesHidden || !!prices; };

  // ── Carrito ─────────────────────────────────────────────────────────────

  function loadCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      if (raw) JSON.parse(raw).forEach(function (e) { cart.set(e[0], e[1]); });
    } catch (e) {}
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(Array.from(cart.entries()))); } catch (e) {}
  }

  function product(id) {
    return (D.products || []).filter(function (p) { return p.id === id; })[0];
  }

  function cartTotals() {
    var packs = 0, units = 0, total = 0, known = true;
    cart.forEach(function (n, id) {
      var p = product(id);
      if (!p) return;
      packs += n;
      units += n * (p.packUnits || 0);
      var pr = priceOf(id);
      if (pr && pr.perPack != null) total += n * Number(pr.perPack);
      else known = false;
    });
    return { packs: packs, units: units, total: total, known: known };
  }

  function setQty(id, n) {
    n = Math.max(0, Math.floor(n) || 0);
    if (n === 0) cart.delete(id); else cart.set(id, n);
    saveCart();
    renderCart();
    syncAddButtons();
  }

  function syncAddButtons() {
    $$('[data-add]').forEach(function (b) {
      var n = cart.get(b.getAttribute('data-add')) || 0;
      b.setAttribute('data-in', n ? '1' : '0');
      b.textContent = n ? t('inOrder').replace('{n}', n) : t('add');
    });
    var badge = $('#cCount');
    var totals = cartTotals();
    if (badge) {
      badge.textContent = totals.packs || '';
      badge.style.display = totals.packs ? '' : 'none';
    }
  }

  function renderCart() {
    var body = $('#cLines');
    if (!body) return;
    var totals = cartTotals();

    if (!cart.size) {
      body.innerHTML = '<p style="color:var(--c-fg-faint);font-size:.86rem">' + esc(t('cartEmpty')) + '</p>';
    } else {
      var html = '';
      cart.forEach(function (n, id) {
        var p = product(id);
        if (!p) return;
        var pr = priceOf(id);
        var sub = pr && pr.perPack != null ? money(Number(pr.perPack) * n) : '';
        html += '<div class="c-line">' +
          (p.img ? '<img src="' + esc(p.img) + '" alt="">' : '') +
          '<div class="c-line-main">' +
            '<div class="c-line-name">' + esc(L(p.name)) + '</div>' +
            '<div class="c-line-sub">' + esc(p.ref) + ' · ' + n + ' × ' + (p.packUnits || 0) + ' ' + esc(t('units')) +
              (sub ? ' · ' + esc(sub) : '') + '</div>' +
            '<div class="c-qty" style="margin:.35rem 0 0">' +
              '<button data-q="-1" data-id="' + esc(id) + '" aria-label="-">−</button>' +
              '<input type="number" min="0" value="' + n + '" data-qty="' + esc(id) + '" aria-label="' + esc(t('packs')) + '">' +
              '<button data-q="1" data-id="' + esc(id) + '" aria-label="+">+</button>' +
            '</div>' +
          '</div>' +
          '<button class="c-line-x" data-rm="' + esc(id) + '" aria-label="' + esc(t('remove')) + '">✕</button>' +
        '</div>';
      });
      body.innerHTML = html;
    }

    var totalEl = $('#cTotal');
    if (totalEl) {
      totalEl.innerHTML = totals.known && unlocked()
        ? '<span>' + esc(t('total')) + '</span><strong>' + esc(money(totals.total)) + '</strong>'
        : '<span>' + esc(t('total')) + '</span><strong>—</strong>';
    }
    var moqEl = $('#cMoq');
    if (moqEl) {
      var minPacks = D.moq && D.moq.packs;
      var minTotal = D.moq && D.moq.total;
      var under = (minPacks && totals.packs < minPacks) || (minTotal && totals.known && totals.total < minTotal);
      var parts = [];
      if (minPacks) parts.push(t('minPacks').replace('{n}', minPacks));
      if (minTotal) parts.push(t('minTotal').replace('{v}', money(minTotal)));
      moqEl.textContent = parts.join(' · ');
      moqEl.setAttribute('data-under', under ? '1' : '0');
    }
    var sum = $('#cSummary');
    if (sum) sum.textContent = t('cartSummary').replace('{p}', totals.packs).replace('{u}', totals.units);
  }

  /** Compone el pedido para WhatsApp. El comprador solo tiene que darle a enviar. */
  function waMessage() {
    var lines = [];
    lines.push(t('orderTitle') + ' — ' + (D.shop && D.shop.name || ''));
    if (D.shop && D.shop.stand) lines.push(D.shop.stand);
    lines.push('');
    cart.forEach(function (n, id) {
      var p = product(id);
      if (!p) return;
      var pr = priceOf(id);
      var row = '• ' + p.ref + ' ' + L(p.name) + ' — ' + n + ' ' + t('packs').toLowerCase() +
                ' (' + (n * (p.packUnits || 0)) + ' ' + t('units') + ')';
      if (pr && pr.perPack != null) row += ' — ' + money(Number(pr.perPack) * n);
      lines.push(row);
    });
    var totals = cartTotals();
    lines.push('');
    lines.push(t('total') + ': ' + (totals.known && unlocked() ? money(totals.total) : '—'));
    lines.push(t('cartSummary').replace('{p}', totals.packs).replace('{u}', totals.units));
    if (D.sentFrom) { lines.push(''); lines.push(D.sentFrom); }
    return lines.join('\n');
  }

  function openWhatsapp() {
    if (!cart.size) return;
    var num = String(D.whatsapp || '').replace(/[^0-9]/g, '');
    var url = num
      ? 'https://wa.me/' + num + '?text=' + encodeURIComponent(waMessage())
      : 'https://wa.me/?text=' + encodeURIComponent(waMessage());
    window.open(url, '_blank', 'noopener');
  }

  // ── Filtros ─────────────────────────────────────────────────────────────

  var filter = { cat: '', size: '', q: '' };

  function matches(p) {
    if (filter.cat && (p.cats || []).indexOf(filter.cat) < 0) return false;
    if (filter.size && (p.sizes || []).indexOf(filter.size) < 0) return false;
    if (filter.q) {
      var hay = (p.ref + ' ' + L(p.name) + ' ' + L(p.description)).toLowerCase();
      if (hay.indexOf(filter.q) < 0) return false;
    }
    return true;
  }

  function applyFilters() {
    var shown = 0;
    if (D.mode === 'single') {
      renderGrid();
      shown = (D.products || []).filter(matches).length;
    } else {
      $$('[data-p]').forEach(function (card) {
        var p = product(card.getAttribute('data-p'));
        var vis = !p || matches(p);
        card.hidden = !vis;
        if (vis) shown++;
      });
    }
    var c = $('#cShown');
    if (c) c.textContent = t('showing').replace('{n}', shown);
  }

  // ── Pintado (solo en modo archivo unico) ────────────────────────────────

  function cardHtml(p) {
    var pr = priceOf(p.id);
    var priceHtml;
    if (D.pricesHidden && !unlocked()) {
      priceHtml = '<span class="c-locked">🔒 ' + esc(t('tradeOnly')) + '</span>';
    } else if (pr && pr.perPack != null) {
      priceHtml = '<span class="c-price">' + esc(money(pr.perPack)) + '</span>' +
        (D.showUnit && pr.perUnit != null ? '<span class="c-price-unit">' + esc(money(pr.perUnit)) + '/' + esc(t('unit')) + '</span>' : '') +
        (D.showRrp && pr.rrp != null ? '<span class="c-price-rrp">' + esc(t('rrp')) + ' ' + esc(money(pr.rrp)) + '</span>' : '');
    } else {
      priceHtml = '';
    }

    return '<article class="c-card c-glass" data-p="' + esc(p.id) + '">' +
      '<a href="#/p/' + esc(p.ref) + '" class="c-shot">' +
        (p.flags && p.flags.length ? '<span class="c-flags">' + p.flags.map(function (f) {
          return '<span class="c-flag">' + esc(t('flag.' + f) || f) + '</span>';
        }).join('') + '</span>' : '') +
        '<img src="' + esc(p.img || '') + '" alt="' + esc(L(p.alt) || L(p.name)) + '" loading="lazy" decoding="async">' +
        (p.img2 ? '<img class="c-alt" src="' + esc(p.img2) + '" alt="" loading="lazy" decoding="async">' : '') +
      '</a>' +
      '<div class="c-card-body">' +
        '<span class="c-ref">' + esc(p.ref) + '</span>' +
        '<h3 class="c-name"><a href="#/p/' + esc(p.ref) + '">' + esc(L(p.name)) + '</a></h3>' +
        (p.curve ? '<span class="c-meta">' + esc(p.curve) + ' · ' + (p.packUnits || 0) + ' ' + esc(t('units')) + '</span>' : '') +
        (p.colors && p.colors.length ? '<span class="c-swatches">' + p.colors.map(function (c) {
          return '<i class="c-sw" style="background:' + esc(c) + '"></i>';
        }).join('') + '</span>' : '') +
        '<div class="c-price-row">' + priceHtml + '</div>' +
        '<button class="c-add" data-add="' + esc(p.id) + '">' + esc(t('add')) + '</button>' +
      '</div>' +
    '</article>';
  }

  function renderGrid() {
    var grid = $('#cGrid');
    if (!grid || D.mode !== 'single') return;
    var list = (D.products || []).filter(matches);
    if (D.cardStyle) grid.setAttribute('data-style', D.cardStyle);
    grid.innerHTML = list.length
      ? list.map(cardHtml).join('')
      : '<p style="color:var(--c-fg-faint);grid-column:1/-1;padding:2rem 0">' + esc(t('noResults')) + '</p>';
    syncAddButtons();
  }

  function detailHtml(p) {
    var pr = priceOf(p.id);
    var imgs = p.gallery && p.gallery.length ? p.gallery : (p.img ? [p.img] : []);
    var specs = [];
    if (p.material) specs.push([t('material'), L(p.material)]);
    if (p.composition) specs.push([t('composition'), p.composition]);
    if (p.origin) specs.push([t('origin'), p.origin]);
    if (p.season) specs.push([t('season'), p.season]);
    if (p.curve) specs.push([t('curve'), p.curve + ' · ' + (p.packUnits || 0) + ' ' + t('units')]);

    return '<div class="c-detail">' +
      '<div class="c-gallery">' +
        '<div class="c-gallery-main c-glass" data-zoom>' +
          (imgs[0] ? '<img src="' + esc(imgs[0]) + '" alt="' + esc(L(p.alt) || L(p.name)) + '">' : '') +
        '</div>' +
        (imgs.length > 1 ? '<div class="c-thumbs">' + imgs.map(function (src, i) {
          return '<button data-gal="' + i + '"' + (i === 0 ? ' aria-current="true"' : '') +
                 '><img src="' + esc(src) + '" alt=""></button>';
        }).join('') + '</div>' : '') +
      '</div>' +
      '<div class="c-info c-glass c-blur">' +
        '<span class="c-ref">' + esc(p.ref) + '</span>' +
        '<h1>' + esc(L(p.name)) + '</h1>' +
        (L(p.description) ? '<p class="c-desc">' + esc(L(p.description)) + '</p>' : '') +
        (p.sizes && p.sizes.length ? '<div class="c-curve">' + (p.curveSizes || []).map(function (s) {
          return '<span class="c-size">' + esc(s.size) + '<i>×' + esc(s.qty) + '</i></span>';
        }).join('') + '</div>' : '') +
        (specs.length ? '<dl class="c-specs">' + specs.map(function (s) {
          return '<dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd>';
        }).join('') + '</dl>' : '') +
        '<div class="c-buy">' +
          (D.pricesHidden && !unlocked()
            ? '<p class="c-locked">🔒 ' + esc(t('tradeOnly')) + '</p>' +
              '<button class="c-btn c-btn--ghost" data-gate>' + esc(t('enterCode')) + '</button>'
            : '<div class="c-buy-price">' +
                (pr && pr.perPack != null ? '<span class="c-price">' + esc(money(pr.perPack)) + '</span>' +
                  '<span class="c-price-unit">' + esc(t('perPack')) + '</span>' : '') +
                (pr && pr.perUnit != null && D.showUnit ? '<span class="c-price-unit">' + esc(money(pr.perUnit)) + '/' + esc(t('unit')) + '</span>' : '') +
                (pr && pr.rrp != null && D.showRrp ? '<span class="c-price-rrp">' + esc(t('rrp')) + ' ' + esc(money(pr.rrp)) + '</span>' : '') +
              '</div>' +
              '<div class="c-qty">' +
                '<label>' + esc(t('packs')) + '</label>' +
                '<button data-q="-1" data-id="' + esc(p.id) + '">−</button>' +
                '<input type="number" min="0" value="' + (cart.get(p.id) || 0) + '" data-qty="' + esc(p.id) + '">' +
                '<button data-q="1" data-id="' + esc(p.id) + '">+</button>' +
              '</div>' +
              '<button class="c-btn" data-add="' + esc(p.id) + '">' + esc(t('add')) + '</button>') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function route() {
    if (D.mode !== 'single') return;
    var m = /^#\/p\/(.+)$/.exec(location.hash || '');
    var view = $('#cView'), home = $('#cHome');
    if (!view || !home) return;
    if (m) {
      var ref = decodeURIComponent(m[1]);
      var p = (D.products || []).filter(function (x) { return x.ref === ref; })[0];
      if (p) {
        view.innerHTML = '<nav class="c-crumbs"><a href="#/">' + esc(t('home')) + '</a> / ' + esc(L(p.name)) + '</nav>' + detailHtml(p);
        view.hidden = false;
        home.hidden = true;
        window.scrollTo(0, 0);
        syncAddButtons();
        return;
      }
    }
    view.hidden = true;
    view.innerHTML = '';
    home.hidden = false;
  }

  // ── Idioma y tema ───────────────────────────────────────────────────────

  function setLang(next) {
    if (D.mode === 'single') {
      lang = next;
      document.documentElement.lang = next === 'zh' ? 'zh-Hans' : next;
      D.t = (D.i18n && D.i18n[next]) || D.t;
      $$('[data-ml]').forEach(function (el) {
        try {
          var map = JSON.parse(el.getAttribute('data-ml'));
          el.textContent = map[next] || map[D.defaultLang] || '';
        } catch (e) {}
      });
      $$('[data-lang-btn]').forEach(function (b) {
        if (b.getAttribute('data-lang-btn') === next) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      try { localStorage.setItem('ls.lang.' + (D.id || 'x'), next); } catch (e) {}
      renderGrid();
      route();
      renderCart();
    }
  }

  function setTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    try { localStorage.setItem('ls.theme.' + (D.id || 'x'), mode); } catch (e) {}
    var b = $('#cTheme');
    if (b) b.textContent = mode === 'dark' ? '☀' : '☾';
  }

  // ── Arranque ────────────────────────────────────────────────────────────

  function boot() {
    loadCart();

    // Codigo profesional recordado durante la sesion, para no pedirlo en cada pagina.
    if (D.pricesHidden) {
      try {
        var saved = sessionStorage.getItem('ls.gate.' + (D.id || 'x'));
        if (saved) tryUnlock(saved);
      } catch (e) {}
    }

    try {
      var savedTheme = localStorage.getItem('ls.theme.' + (D.id || 'x'));
      if (savedTheme) setTheme(savedTheme);
    } catch (e) {}
    try {
      var savedLang = localStorage.getItem('ls.lang.' + (D.id || 'x'));
      if (savedLang && D.mode === 'single' && (D.langs || []).indexOf(savedLang) >= 0) lang = savedLang;
    } catch (e) {}

    if (D.mode === 'single') {
      if (lang !== D.lang) setLang(lang);
      else { renderGrid(); route(); }
      window.addEventListener('hashchange', route);
    }

    renderCart();
    syncAddButtons();
    applyFilters();
    trackSpecular();

    // Un unico oyente delegado: con 200 tarjetas, colgar oyentes uno a uno es
    // trabajo y memoria tirados.
    document.addEventListener('click', function (e) {
      var el;

      if ((el = e.target.closest('[data-add]'))) {
        e.preventDefault();
        var id = el.getAttribute('data-add');
        setQty(id, (cart.get(id) || 0) + 1);
        return;
      }
      if ((el = e.target.closest('[data-q]'))) {
        e.preventDefault();
        var pid = el.getAttribute('data-id');
        setQty(pid, (cart.get(pid) || 0) + Number(el.getAttribute('data-q')));
        return;
      }
      if ((el = e.target.closest('[data-rm]'))) { setQty(el.getAttribute('data-rm'), 0); return; }
      if ((el = e.target.closest('[data-cat]'))) {
        e.preventDefault();
        filter.cat = el.getAttribute('data-cat');
        $$('[data-cat]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === el ? 'true' : 'false');
        });
        applyFilters();
        return;
      }
      if ((el = e.target.closest('[data-size]'))) {
        e.preventDefault();
        var s = el.getAttribute('data-size');
        filter.size = filter.size === s ? '' : s;
        $$('[data-size]').forEach(function (b) {
          b.setAttribute('aria-pressed', b.getAttribute('data-size') === filter.size ? 'true' : 'false');
        });
        applyFilters();
        return;
      }
      if (e.target.closest('#cCartBtn')) { toggleDrawer(true); return; }
      if (e.target.closest('[data-close-drawer]') || e.target.closest('#cScrim')) { toggleDrawer(false); return; }
      if (e.target.closest('#cWa')) { openWhatsapp(); return; }
      if (e.target.closest('[data-gate]')) { $('#cGate').setAttribute('data-open', '1'); $('#cGateInput').focus(); return; }
      if (e.target.closest('[data-gate-close]')) { $('#cGate').removeAttribute('data-open'); return; }
      if (e.target.closest('#cTheme')) {
        var cur = document.documentElement.getAttribute('data-theme');
        setTheme(cur === 'dark' ? 'light' : 'dark');
        return;
      }
      if ((el = e.target.closest('[data-lang-btn]')) && D.mode === 'single') {
        e.preventDefault();
        setLang(el.getAttribute('data-lang-btn'));
        return;
      }
      if ((el = e.target.closest('[data-gal]'))) {
        var i = Number(el.getAttribute('data-gal'));
        var main = $('.c-gallery-main img');
        var src = el.querySelector('img').getAttribute('src');
        if (main) main.setAttribute('src', src);
        $$('[data-gal]').forEach(function (b) {
          if (b === el) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        });
        return;
      }
      if ((el = e.target.closest('[data-zoom]'))) {
        var im = el.querySelector('img');
        if (!im) return;
        var lb = $('#cLightbox');
        lb.querySelector('img').setAttribute('src', im.getAttribute('src'));
        lb.setAttribute('data-open', '1');
        return;
      }
      if (e.target.closest('#cLightbox')) { $('#cLightbox').removeAttribute('data-open'); return; }
    });

    document.addEventListener('input', function (e) {
      if (e.target.matches('#cSearch')) {
        filter.q = e.target.value.trim().toLowerCase();
        applyFilters();
      }
      if (e.target.matches('[data-qty]')) {
        setQty(e.target.getAttribute('data-qty'), Number(e.target.value));
      }
    });

    var gateForm = $('#cGateForm');
    if (gateForm) {
      gateForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var val = $('#cGateInput').value;
        if (tryUnlock(val)) {
          $('#cGate').removeAttribute('data-open');
          // Repintar para que los precios aparezcan sin recargar.
          if (D.mode === 'single') { renderGrid(); route(); }
          else location.reload();
          renderCart();
        } else {
          $('#cGateErr').textContent = t('gateWrong');
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var lb = $('#cLightbox');
      if (lb && lb.getAttribute('data-open')) return lb.removeAttribute('data-open');
      var g = $('#cGate');
      if (g && g.getAttribute('data-open')) return g.removeAttribute('data-open');
      toggleDrawer(false);
    });
  }

  /**
   * El reflejo sigue al puntero.
   * Una sola escucha delegada y un solo elemento iluminado a la vez: colgar un
   * listener por tarjeta con 200 productos es memoria y trabajo tirados. Se
   * limita a punteros finos (en táctil no hay puntero que seguir) y se agrupa
   * en un rAF para no escribir estilos varias veces por fotograma.
   */
  function trackSpecular() {
    if (!window.matchMedia || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;

    var current = null, pending = null, frame = 0;

    function paint() {
      frame = 0;
      if (!pending) return;
      var el = pending.el, r = pending.rect;
      el.style.setProperty('--mx', (((pending.x - r.left) / r.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (((pending.y - r.top) / r.height) * 100).toFixed(1) + '%');
    }

    document.addEventListener('pointermove', function (e) {
      var el = e.target.closest ? e.target.closest('.c-glass') : null;
      if (el !== current) {
        if (current) { current.style.removeProperty('--mx'); current.style.removeProperty('--my'); }
        current = el;
      }
      if (!el) return;
      pending = { el: el, rect: el.getBoundingClientRect(), x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    }, { passive: true });

    document.addEventListener('pointerleave', function () {
      if (current) { current.style.removeProperty('--mx'); current.style.removeProperty('--my'); }
      current = null;
    }, { passive: true });
  }

  function toggleDrawer(open) {
    var d = $('#cDrawer'), s = $('#cScrim');
    if (!d) return;
    if (open) { d.setAttribute('data-open', '1'); s.setAttribute('data-open', '1'); }
    else { d.removeAttribute('data-open'); s.removeAttribute('data-open'); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
