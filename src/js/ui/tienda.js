/* ---------------------------------------------------------------------------
   Liquidstand — panel Tienda.
   Estos campos alimentan el JSON-LD de ClothingStore, que es lo que hace que la
   tienda salga en «mayorista ropa Fuenlabrada» y en el mapa. No es papeleo.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui, h = U.h;
  var t = function (k, v) { return LS.i18n.t(k, v); };

  function bind(obj, key, reason) {
    return function (v) {
      obj[key] = v;
      LS.store.touch(reason || 'shop', 'shop.' + key);
    };
  }

  function render(host) {
    var p = LS.store.project;
    var s = p.shop;
    var langs = s.langs.enabled || ['es'];

    host.innerHTML = '';
    host.appendChild(h('header.ls-panel-head', [
      h('h1.ls-panel-title', t('shop.title')),
      h('p.ls-panel-sub', t('shop.sub')),
    ]));

    // ── Identidad ─────────────────────────────────────────────────────────
    var logoBox = h('div.ls-shot', { style: { aspectRatio: '1', maxWidth: '96px' } });
    if (s.logoAssetId) U.lazyThumb(logoBox, s.logoAssetId);
    else logoBox.textContent = '🏷';

    host.appendChild(U.section(t('shop.sec.id'), null, [
      h('div.ls-row', [
        h('div', { style: { flex: '0 0 auto' } }, [
          U.label(t('shop.logo')),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' } }, [
            logoBox,
            h('button.ls-btn.ls-btn--sm', {
              onclick: function () { pickImage(function (id) { s.logoAssetId = id; LS.store.touch('shop'); render(host); }); },
            }, s.logoAssetId ? t('act.edit') : t('act.add')),
          ]),
        ]),
        h('div', { style: { flex: '1' } }, [
          U.field(t('shop.name'), U.input({ value: s.name, onInput: bind(s, 'name') })),
          U.field(t('shop.stand'), U.input({ value: s.stand, placeholder: 'Nave 12 · Local 4', onInput: bind(s, 'stand') }), t('shop.stand.hint')),
        ]),
      ]),
      h('div.ls-grid-2', [
        U.field(t('shop.legal'), U.input({ value: s.legalName, onInput: bind(s, 'legalName') })),
        U.field(t('shop.cif'), U.input({ value: s.cif, onInput: bind(s, 'cif') })),
      ]),
    ]));

    // ── Direccion ─────────────────────────────────────────────────────────
    var a = s.address;
    host.appendChild(U.section(t('shop.sec.addr'), null, [
      U.field(t('shop.street'), U.input({ value: a.street, onInput: bind(a, 'street') })),
      h('div.ls-grid-3', [
        U.field(t('shop.zip'), U.input({ value: a.postalCode, onInput: bind(a, 'postalCode') })),
        U.field(t('shop.city'), U.input({ value: a.city, onInput: bind(a, 'city') })),
        U.field(t('shop.region'), U.input({ value: a.region, onInput: bind(a, 'region') })),
      ]),
      h('div.ls-grid-2', [
        U.field(t('shop.country'), U.select({
          value: a.country,
          options: [
            { value: 'ES', label: 'España' }, { value: 'PT', label: 'Portugal' },
            { value: 'FR', label: 'Francia' }, { value: 'IT', label: 'Italia' },
            { value: 'CN', label: '中国' }, { value: 'MA', label: 'Marruecos' },
          ],
          onChange: bind(a, 'country'),
        })),
        U.field(t('shop.geo'), U.input({
          value: s.geo.lat != null ? s.geo.lat + ', ' + s.geo.lng : '',
          placeholder: '40.2735, -3.8188',
          onInput: function (v) {
            var m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(v);
            s.geo.lat = m ? Number(m[1]) : null;
            s.geo.lng = m ? Number(m[2]) : null;
            LS.store.touch('shop', 'shop.geo');
          },
        }), t('shop.geo.hint')),
      ]),
    ]));

    // ── Contacto ──────────────────────────────────────────────────────────
    host.appendChild(U.section(t('shop.sec.contact'), null, [
      h('div.ls-grid-2', [
        U.field(t('shop.phone'), U.input({ value: s.phone, type: 'tel', onInput: bind(s, 'phone') })),
        U.field(t('shop.whatsapp'), U.input({
          value: s.whatsapp, inputmode: 'numeric', placeholder: '34600111222',
          onInput: bind(s, 'whatsapp'),
        }), t('shop.whatsapp.hint')),
      ]),
      h('div.ls-grid-2', [
        U.field(t('shop.email'), U.input({ value: s.email, type: 'email', onInput: bind(s, 'email') })),
        U.field(t('shop.instagram'), U.input({ value: s.instagram, placeholder: 'modalin', onInput: bind(s, 'instagram') })),
      ]),
      U.field(t('shop.hours'), U.input({
        value: s.hours, placeholder: 'L-V 9:30-19:00 · S 9:30-14:00',
        onInput: bind(s, 'hours'),
      })),
    ]));

    // ── Idiomas ───────────────────────────────────────────────────────────
    var maxLangs = LS.license.caps.maxLangs;
    host.appendChild(U.section(t('shop.sec.langs'), maxLangs < 3 ? t('lic.limitLangs', { n: maxLangs }) : null, [
      h('div.ls-swatches', { style: { gap: '8px', marginBottom: '14px' } }, LS.i18n.langs.map(function (l) {
        var on = langs.indexOf(l) >= 0;
        return h('button.ls-chip' + (on ? '.is-on' : ''), {
          onclick: function () {
            var next = langs.slice();
            if (on) {
              if (l === s.langs.default) return U.toast('El idioma principal no se puede desactivar.', 'warn');
              next = next.filter(function (x) { return x !== l; });
            } else {
              if (next.length >= maxLangs) return U.toast(t('lic.limitLangs', { n: maxLangs }), 'warn');
              next.push(l);
            }
            s.langs.enabled = LS.i18n.langs.filter(function (x) { return next.indexOf(x) >= 0; });
            LS.store.touch('shop');
            render(host);
          },
        }, LS.i18n.native(l));
      })),
      U.field(t('shop.deflang'), U.select({
        value: s.langs.default,
        options: langs.map(function (l) { return { value: l, label: LS.i18n.native(l) }; }),
        onChange: function (v) { s.langs.default = v; LS.store.touch('shop'); },
      })),
    ]));

    // ── Mayorista ─────────────────────────────────────────────────────────
    var b = s.b2b;
    host.appendChild(U.section(t('shop.sec.b2b'), null, [
      h('div.ls-grid-3', [
        U.field(t('b2b.currency'), U.select({
          value: b.currency,
          options: [{ value: 'EUR', label: '€ EUR' }, { value: 'USD', label: '$ USD' }, { value: 'GBP', label: '£ GBP' }, { value: 'CNY', label: '¥ CNY' }],
          onChange: bind(b, 'currency'),
        })),
        U.field(t('b2b.minTotal'), U.input({
          type: 'number', value: b.minOrderTotal != null ? b.minOrderTotal : '', min: 0,
          onInput: function (v) { b.minOrderTotal = v === '' ? null : Number(v); LS.store.touch('shop', 'b2b.minTotal'); },
        })),
        U.field(t('b2b.minPacks'), U.input({
          type: 'number', value: b.minOrderPacks != null ? b.minOrderPacks : '', min: 0,
          onInput: function (v) { b.minOrderPacks = v === '' ? null : Number(v); LS.store.touch('shop', 'b2b.minPacks'); },
        })),
      ]),
      h('div', { style: { display: 'grid', gap: '12px', marginBottom: '14px' } }, [
        U.switchBox({ label: t('b2b.vat'), value: b.vatIncluded, onChange: bind(b, 'vatIncluded') }),
        U.switchBox({ label: t('b2b.showUnit'), value: b.showUnit, onChange: bind(b, 'showUnit') }),
        U.switchBox({ label: t('b2b.showRrp'), value: b.showRrp, onChange: bind(b, 'showRrp') }),
        U.switchBox({
          label: t('b2b.hide'), hint: t('b2b.hide.hint'), value: b.pricesHidden,
          onChange: function (v) { b.pricesHidden = v; LS.store.touch('shop'); render(host); },
        }),
      ]),
      b.pricesHidden ? U.field(t('b2b.code'), U.input({
        value: b.accessCodePlain, spellcheck: false,
        onInput: function (v) { b.accessCodePlain = v.toUpperCase(); LS.store.touch('shop', 'b2b.code'); },
      }), t('b2b.code.hint')) : null,
      U.mlField({
        label: t('b2b.payment'), langs: langs, multiline: true, value: b.paymentNotes,
        onChange: function () { LS.store.touch('shop', 'b2b.payment'); },
      }),
    ]));
  }

  /** Selector de imagen suelta (logo, portada, fondo, imagen social). */
  function pickImage(done) {
    var inp = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      if (!inp.files || !inp.files.length) return inp.remove();
      U.busy(true, LS.i18n.t('media.processing', { i: 1, n: 1 }), 0.3);
      LS.media.ingestFiles(inp.files, LS.store.project.assets, null).then(function (r) {
        U.busy(false);
        inp.remove();
        if (!r.assets.length) return;
        var a = r.assets[0];
        if (!LS.store.project.assets.some(function (x) { return x.id === a.id; })) {
          LS.store.project.assets.push(a);
        }
        done(a.id);
      }).catch(function (e) {
        U.busy(false);
        inp.remove();
        U.toast(String(e.message || e), 'error');
      });
    });
    inp.click();
  }

  LS.panels = LS.panels || {};
  LS.panels.shop = render;
  LS.panels.pickImage = pickImage;
})();
