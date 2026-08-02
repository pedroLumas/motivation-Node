/* ---------------------------------------------------------------------------
   Liquidstand — panel Productos, y la estructura del catalogo
   (categorias, curvas de tallas y colores).

   Las curvas y los colores son entidades de primer nivel, referenciadas por id.
   Una tienda reutiliza tres o cuatro curvas en todo el catalogo; duplicarlas
   dentro de cada producto obligaria a corregirlas de una en una.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui, h = U.h;
  var t = function (k, v) { return LS.i18n.t(k, v); };
  var L = function (o, l) { return LS.model.L(o, l); };

  var filterCat = '';
  var query = '';
  var selected = new Set();

  // ── Rejilla ─────────────────────────────────────────────────────────────

  function render(host) {
    var p = LS.store.project;
    var dl = p.shop.langs.default;

    host.innerHTML = '';
    host.appendChild(h('header.ls-panel-head', [
      h('h1.ls-panel-title', t('prod.title')),
      h('p.ls-panel-sub', t('prod.sub')),
    ]));

    var list = p.products.slice().sort(function (a, b) { return a.order - b.order; });
    var shown = list.filter(function (x) {
      if (filterCat && x.categoryIds.indexOf(filterCat) < 0) return false;
      if (query) {
        var hay = (x.ref + ' ' + L(x.name, dl) + ' ' + L(x.name, 'zh') + ' ' + L(x.name, 'en')).toLowerCase();
        if (hay.indexOf(query) < 0) return false;
      }
      return true;
    });

    var bar = h('div', { style: { display: 'flex', gap: '9px', flexWrap: 'wrap', marginBottom: '14px', alignItems: 'center' } }, [
      h('button.ls-btn.ls-btn--primary', { onclick: function () { addProduct(host); } }, '+ ' + t('prod.new')),
      h('button.ls-btn', { onclick: function () { importModal(host); } }, '⇪ ' + t('imp.title')),
      U.input({
        placeholder: t('prod.search'), value: query,
        onInput: function (v) { query = v.trim().toLowerCase(); render(host); },
      }),
    ]);
    bar.lastChild.style.maxWidth = '220px';
    host.appendChild(bar);

    // Barra de selección. Solo aparece cuando hay algo marcado, para no robar
    // sitio en el uso normal.
    if (selected.size) {
      host.appendChild(h('div.ls-bulkbar.glass', [
        h('strong', t('bulk.count', { n: selected.size })),
        h('button.ls-btn.ls-btn--sm', { onclick: function () { bulkModal(host); } }, t('bulk.edit')),
        h('button.ls-btn.ls-btn--sm', {
          onclick: function () {
            shown.forEach(function (x) { selected.add(x.id); });
            render(host);
          },
        }, t('bulk.all')),
        h('button.ls-btn.ls-btn--sm.ls-btn--danger', {
          onclick: function () {
            U.confirm(t('bulk.askDelete', { n: selected.size }), t('ask.irreversible'), { danger: true })
              .then(function (yes) {
                if (!yes) return;
                p.products = p.products.filter(function (x) { return !selected.has(x.id); });
                selected.clear();
                LS.media.gc(p);
                LS.store.touch('products');
                render(host);
              });
          },
        }, t('act.delete')),
        h('button.ls-btn.ls-btn--sm.ls-btn--ghost', {
          style: { marginLeft: 'auto' },
          onclick: function () { selected.clear(); render(host); },
        }, t('bulk.clear')),
      ]));
    }

    if (p.categories.length) {
      host.appendChild(h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' } },
        [h('button.ls-chip' + (filterCat === '' ? '.is-on' : ''), {
          onclick: function () { filterCat = ''; render(host); },
        }, t('prod.filter.all'))].concat(p.categories.map(function (c) {
          return h('button.ls-chip' + (filterCat === c.id ? '.is-on' : ''), {
            onclick: function () { filterCat = c.id; render(host); },
          }, L(c.name, dl) || '—');
        }))
      ));
    }

    if (!list.length) {
      host.appendChild(h('div.ls-empty', [
        h('p', { style: { margin: '0 0 12px' } }, t('prod.empty')),
        h('button.ls-btn.ls-btn--primary', { onclick: function () { addProduct(host); } }, '+ ' + t('prod.new')),
      ]));
      return;
    }

    var grid = h('div.ls-prods');
    shown.forEach(function (prod) {
      grid.appendChild(card(prod, host));
    });
    host.appendChild(grid);

    // Reordenar solo tiene sentido con la lista completa: si estuviera filtrada,
    // soltar una tarjeta implicaria un orden global ambiguo.
    if (!filterCat && !query) {
      U.sortable(grid, '.ls-prod', function (ids) {
        ids.forEach(function (id, i) {
          var prod = p.products.filter(function (x) { return x.id === id; })[0];
          if (prod) prod.order = i;
        });
        LS.store.touch('products');
      });
    }

    host.appendChild(h('p', { style: { color: 'var(--ls-fg-faint)', fontSize: '12px', marginTop: '12px' } },
      t('prod.count', { n: shown.length })));
  }

  function card(prod, host) {
    var p = LS.store.project;
    var dl = p.shop.langs.default;
    var b = p.shop.b2b;
    var img = h('div.ls-prod-img');
    if (prod.images && prod.images.length) U.lazyThumb(img, prod.images[0].assetId);
    else img.textContent = '👗';

    var flags = (prod.badges || []).map(function (f) {
      return h('span.ls-prod-flag', t('badge.' + f));
    });
    if (!prod.active) flags.push(h('span.ls-prod-flag', { style: { background: 'rgba(0,0,0,.7)' } }, '👁'));

    var check = h('button.ls-prod-check' + (selected.has(prod.id) ? '.is-on' : ''), {
      title: t('bulk.select'),
      onclick: function (e) {
        e.stopPropagation();
        if (selected.has(prod.id)) selected.delete(prod.id); else selected.add(prod.id);
        render(host);
      },
    }, selected.has(prod.id) ? '✓' : '');

    var el = h('article.ls-prod.glass' + (selected.has(prod.id) ? '.is-sel' : ''),
      { draggable: 'true', 'data-id': prod.id }, [
      img,
      check,
      flags.length ? h('div.ls-prod-flags', flags) : null,
      h('span.ls-prod-drag', '⠿'),
      h('div.ls-prod-body', [
        h('div.ls-prod-ref', prod.ref || '—'),
        h('div.ls-prod-name', L(prod.name, dl) || h('em', { style: { color: 'var(--ls-warn)' } }, 'Sin nombre')),
        h('div.ls-prod-price', prod.price.perPack != null
          ? LS.model.money(prod.price.perPack, b.currency, dl) + ' / pack'
          : '—'),
      ]),
    ]);
    el.addEventListener('click', function (e) {
      if (e.target.closest('.ls-prod-drag') || e.target.closest('.ls-prod-check')) return;
      // Con algo ya seleccionado, o con Ctrl/Cmd, el clic marca en vez de abrir:
      // es lo que espera cualquiera que haya usado un gestor de archivos.
      if (selected.size || e.metaKey || e.ctrlKey) {
        if (selected.has(prod.id)) selected.delete(prod.id); else selected.add(prod.id);
        return render(host);
      }
      editProduct(prod, host);
    });
    return el;
  }

  // ── Edición por lotes ───────────────────────────────────────────────────

  /**
   * Cambia de golpe lo mismo en muchas prendas.
   * Con 200 referencias, poner la temporada una a una son 200 clics. Solo se
   * aplican los campos que el usuario activa: si no, un cambio de categoría
   * borraría de paso los precios.
   */
  function bulkModal(host) {
    var p = LS.store.project;
    var targets = p.products.filter(function (x) { return selected.has(x.id); });
    var on = {};
    var val = { pricePct: 0 };

    function fieldRow(key, labelText, control) {
      var chk = h('input', {
        type: 'checkbox',
        onchange: function (e) { on[key] = e.target.checked; },
      });
      return h('div', {
        style: { display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '11px' },
      }, [
        chk,
        h('span', { style: { flex: '0 0 130px', fontSize: '12.5px' } }, labelText),
        h('span', { style: { flex: '1', minWidth: '0' } }, control),
      ]);
    }

    var body = h('div', [
      h('p', { style: { margin: '0 0 14px', color: 'var(--ls-fg-dim)', fontSize: '13px' } },
        t('bulk.help', { n: targets.length })),

      fieldRow('cat', t('prod.cat'), U.select({
        value: '', options: [{ value: '', label: '—' }].concat(p.categories.map(function (c) {
          return { value: c.id, label: L(c.name, p.shop.langs.default) };
        })),
        onChange: function (v) { val.cat = v; },
      })),
      fieldRow('curve', t('prod.curve'), U.select({
        value: '', options: [{ value: '', label: '—' }].concat(p.sizeCurves.map(function (c) {
          return { value: c.id, label: c.label };
        })),
        onChange: function (v) { val.curve = v; },
      })),
      fieldRow('season', t('prod.season'), U.input({
        placeholder: 'PV26', onInput: function (v) { val.season = v; },
      })),
      fieldRow('gender', t('prod.gender'), U.select({
        value: 'women',
        options: ['women', 'men', 'unisex', 'kids'].map(function (g) {
          return { value: g, label: t('gender.' + g) };
        }),
        onChange: function (v) { val.gender = v; },
      })),
      fieldRow('stock', t('prod.stock'), U.select({
        value: 'in',
        options: ['in', 'low', 'out', 'preorder'].map(function (s) {
          return { value: s, label: t('stock.' + s) };
        }),
        onChange: function (v) { val.stock = v; },
      })),
      fieldRow('active', t('prod.active'), U.select({
        value: '1',
        options: [{ value: '1', label: t('bulk.visible') }, { value: '0', label: t('bulk.hidden') }],
        onChange: function (v) { val.active = v === '1'; },
      })),
      fieldRow('badges', t('prod.badges'), U.select({
        value: '',
        options: [{ value: '', label: t('none') }].concat(['new', 'sale', 'top'].map(function (b) {
          return { value: b, label: t('badge.' + b) };
        })),
        onChange: function (v) { val.badge = v; },
      })),
      fieldRow('pricePct', t('bulk.pricePct'), U.input({
        type: 'number', step: '0.5', value: '0',
        onInput: function (v) { val.pricePct = Number(v) || 0; },
      })),
      h('p', { style: { margin: '4px 0 0', color: 'var(--ls-fg-faint)', fontSize: '11.5px' } },
        t('bulk.pricePct.hint')),
    ]);

    U.modal({
      title: t('bulk.edit'),
      body: body,
      actions: [
        { label: t('act.cancel') },
        {
          label: t('act.apply'), primary: true,
          fn: function () {
            targets.forEach(function (prod) {
              if (on.cat && val.cat) prod.categoryIds = [val.cat];
              if (on.curve && val.curve) {
                prod.sizeCurveId = val.curve;
                var cv = p.sizeCurves.filter(function (c) { return c.id === val.curve; })[0];
                if (cv) prod.packUnits = cv.totalUnits;
              }
              if (on.season) prod.season = val.season || '';
              if (on.gender) prod.gender = val.gender;
              if (on.stock) prod.stock = val.stock;
              if (on.active) prod.active = val.active;
              if (on.badges) prod.badges = val.badge ? [val.badge] : [];
              if (on.pricePct && val.pricePct) {
                var f = 1 + val.pricePct / 100;
                ['perPack', 'perUnit', 'rrp'].forEach(function (k) {
                  if (prod.price[k] != null) {
                    prod.price[k] = Math.round(Number(prod.price[k]) * f * 100) / 100;
                  }
                });
              }
              prod.updatedAt = Date.now();
            });
            LS.store.touch('products');
            U.toast(t('bulk.done', { n: targets.length }));
            selected.clear();
            render(host);
          },
        },
      ],
    });
  }

  // ── Importar desde CSV ──────────────────────────────────────────────────

  function importModal(host) {
    var p = LS.store.project;
    var report = h('div');
    var pending = null;

    function analyse(text) {
      var rows = LS.csv.parse(text);
      var res = LS.csv.toProducts(rows, p);
      pending = res;
      report.innerHTML = '';

      if (res.errors.length) {
        res.errors.forEach(function (e) {
          report.appendChild(h('div.ls-audit-row', { 'data-lvl': 'err' }, [
            h('span.ls-audit-ico', '✕'),
            h('span.ls-audit-txt', e.msg),
          ]));
        });
        pending = null;
        return;
      }

      var lines = [
        [t('imp.willCreate', { n: res.created }), 'ok'],
        [t('imp.willUpdate', { n: res.updated }), res.updated ? 'warn' : 'ok'],
      ];
      if (res.newCategories.length) lines.push([t('imp.newCats', { n: res.newCategories.length }), 'ok']);
      if (res.newCurves.length) lines.push([t('imp.newCurves', { n: res.newCurves.length }), 'ok']);
      if (res.newColors.length) lines.push([t('imp.newColors', { n: res.newColors.length }), 'ok']);

      lines.forEach(function (l) {
        report.appendChild(h('div.ls-audit-row', { 'data-lvl': l[1] }, [
          h('span.ls-audit-ico', l[1] === 'ok' ? '✓' : '!'),
          h('span.ls-audit-txt', l[0]),
        ]));
      });
      res.warnings.slice(0, 12).forEach(function (w) {
        report.appendChild(h('div.ls-audit-row', { 'data-lvl': 'warn' }, [
          h('span.ls-audit-ico', '!'),
          h('span.ls-audit-txt', t('imp.row', { n: w.row }) + ' — ' + w.msg),
        ]));
      });
      if (res.warnings.length > 12) {
        report.appendChild(h('p', { style: { color: 'var(--ls-fg-faint)', fontSize: '12px' } },
          t('imp.moreWarnings', { n: res.warnings.length - 12 })));
      }
    }

    var drop = h('div.ls-empty', {
      style: { cursor: 'pointer', marginBottom: '14px' },
      onclick: function () { pick(); },
    }, [
      h('div', { style: { fontSize: '26px', marginBottom: '6px' } }, '⇪'),
      h('div', t('imp.drop')),
    ]);

    function pick() {
      var inp = h('input', { type: 'file', accept: '.csv,.txt,text/csv', style: { display: 'none' } });
      document.body.appendChild(inp);
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        inp.remove();
        if (!f) return;
        f.text().then(function (txt) {
          drop.querySelector('div:last-child').textContent = f.name;
          analyse(txt);
        }).catch(function (e) { U.toast(String(e.message || e), 'error'); });
      });
      inp.click();
    }

    U.modal({
      title: t('imp.title'),
      wide: true,
      body: h('div', [
        h('p', { style: { margin: '0 0 12px', color: 'var(--ls-fg-dim)', fontSize: '13px' } }, t('imp.help')),
        h('button.ls-btn.ls-btn--sm', {
          style: { marginBottom: '14px' },
          onclick: function () {
            LS.exporter.download(
              new Blob([LS.csv.template()], { type: 'text/csv;charset=utf-8' }),
              'plantilla-liquidstand.csv'
            );
          },
        }, '↓ ' + t('imp.template')),
        drop,
        report,
      ]),
      actions: [
        { label: t('act.cancel') },
        {
          label: t('imp.go'), primary: true,
          fn: function () {
            if (!pending) { U.toast(t('imp.pick'), 'warn'); return false; }
            var caps = LS.license.caps;
            if (p.products.length + pending.created > caps.maxProducts) {
              U.toast(t('lic.limitProducts', { n: caps.maxProducts }), 'warn',
                      { label: t('act.unlock'), fn: function () { LS.ui.licenseModal(); } });
              return false;
            }
            LS.csv.apply(p, pending);
            LS.store.touch('products');
            U.toast(t('imp.done', { c: pending.created, u: pending.updated }));
            render(host);
          },
        },
      ],
    });
  }

  function addProduct(host) {
    var p = LS.store.project;
    var reason = LS.license.limitReason(p);
    if (reason) return U.toast(reason, 'warn', { label: t('act.unlock'), fn: function () { LS.ui.licenseModal(); } });

    var prod = LS.model.newProduct({
      order: p.products.length,
      categoryIds: p.categories.length ? [p.categories[0].id] : [],
      sizeCurveId: p.sizeCurves.length ? p.sizeCurves[0].id : null,
      packUnits: p.sizeCurves.length ? p.sizeCurves[0].totalUnits : 8,
      ref: nextRef(p),
    });
    p.products.push(prod);
    LS.store.touch('products');
    editProduct(prod, host);
  }

  /** Siguiente referencia siguiendo el patron de la ultima: REF-1042 -> REF-1043. */
  function nextRef(p) {
    var last = p.products[p.products.length - 1];
    if (!last || !last.ref) return 'REF-1001';
    var m = /^(.*?)(\d+)$/.exec(last.ref);
    if (!m) return last.ref + '-2';
    return m[1] + String(Number(m[2]) + 1).padStart(m[2].length, '0');
  }

  // ── Editor de producto ──────────────────────────────────────────────────

  function editProduct(prod, host) {
    var p = LS.store.project;
    var langs = p.shop.langs.enabled;
    var body = h('div');

    function refresh() {
      body.innerHTML = '';
      body.appendChild(buildEditor(prod, langs, refresh, host));
    }
    refresh();

    U.modal({
      title: prod.ref || t('prod.new'),
      wide: true,
      body: body,
      autofocus: false,
      actions: [
        {
          label: t('act.duplicate'),
          fn: function () {
            var copy = JSON.parse(JSON.stringify(prod));
            copy.id = LS.model.uid('p');
            copy.ref = nextRef(p);
            copy.order = p.products.length;
            copy.slug = '';
            p.products.push(copy);
            LS.store.touch('products');
            render(host);
            U.toast(t('act.duplicate') + ': ' + copy.ref);
          },
        },
        {
          label: t('act.delete'), danger: true, keepOpen: true,
          fn: function (box) {
            U.confirm(t('ask.deleteProduct', { name: L(prod.name, p.shop.langs.default) || prod.ref }),
                      t('ask.irreversible'), { danger: true }).then(function (yes) {
              if (!yes) return;
              p.products = p.products.filter(function (x) { return x.id !== prod.id; });
              LS.media.gc(p);
              LS.store.touch('products');
              render(host);
              box.closest('.ls-modal-back').remove();
            });
          },
        },
        { label: t('act.done'), primary: true, fn: function () { render(host); } },
      ],
      onClose: function () { render(host); },
    });
  }

  function buildEditor(prod, langs, refresh, host) {
    var p = LS.store.project;
    var b = p.shop.b2b;
    var wrap = h('div');

    function touch(label) { LS.store.touch('products', 'p.' + prod.id + '.' + label); }

    // Datos basicos
    wrap.appendChild(U.section(t('prod.sec.basic'), null, [
      h('div.ls-grid-2', [
        U.field(t('prod.ref'), U.input({
          value: prod.ref, spellcheck: false,
          onInput: function (v) { prod.ref = v; prod.slug = ''; touch('ref'); },
        })),
        U.field(t('prod.cat'), U.select({
          value: prod.categoryIds[0] || '',
          options: [{ value: '', label: '—' }].concat(p.categories.map(function (c) {
            return { value: c.id, label: L(c.name, p.shop.langs.default) };
          })),
          onChange: function (v) { prod.categoryIds = v ? [v] : []; touch('cat'); },
        })),
      ]),
      U.mlField({
        label: t('prod.name'), langs: langs, value: prod.name,
        onChange: function () { prod.slug = ''; touch('name'); },
      }),
      U.mlField({
        label: t('prod.desc'), langs: langs, value: prod.description, multiline: true, rows: 3,
        onChange: function () { touch('desc'); },
      }),
      h('div', { style: { display: 'grid', gap: '10px' } }, [
        U.switchBox({ label: t('prod.active'), value: prod.active, onChange: function (v) { prod.active = v; touch('active'); } }),
        U.switchBox({ label: t('prod.featured'), value: prod.featured, onChange: function (v) { prod.featured = v; touch('feat'); } }),
      ]),
      h('div.ls-field', [
        U.label(t('prod.badges')),
        h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, ['new', 'sale', 'top'].map(function (f) {
          var on = (prod.badges || []).indexOf(f) >= 0;
          return h('button.ls-chip' + (on ? '.is-on' : ''), {
            onclick: function (e) {
              prod.badges = on ? prod.badges.filter(function (x) { return x !== f; }) : (prod.badges || []).concat(f);
              touch('badges');
              refresh();
            },
          }, t('badge.' + f));
        })),
      ]),
    ]));

    // Fotos
    var shots = h('div.ls-shots');
    (prod.images || []).forEach(function (im, i) {
      var cell = h('div.ls-shot' + (i === 0 ? '.is-primary' : ''), { draggable: 'true', 'data-id': im.assetId });
      U.lazyThumb(cell, im.assetId);
      cell.appendChild(h('button.ls-shot-x', {
        onclick: function (e) {
          e.stopPropagation();
          prod.images.splice(i, 1);
          touch('img');
          refresh();
        },
      }, '✕'));
      if (i === 0) cell.appendChild(h('span.ls-shot-tag', 'Principal'));
      shots.appendChild(cell);
    });
    shots.appendChild(h('button.ls-shot-add', {
      onclick: function () { addPhotos(prod, refresh); },
    }, '+'));

    U.sortable(shots, '.ls-shot', function (ids) {
      var byId = {};
      prod.images.forEach(function (im) { byId[im.assetId] = im; });
      prod.images = ids.filter(function (id) { return byId[id]; }).map(function (id) { return byId[id]; });
      touch('img');
      refresh();
    });

    wrap.appendChild(U.section(t('prod.sec.photos'), t('prod.photos.hint'), [shots]));

    // Packs y precios
    var curve = LS.model.curveOf(p, prod);
    var unitAuto = LS.model.unitPrice(prod);
    wrap.appendChild(U.section(t('prod.sec.pricing'), null, [
      h('div.ls-grid-2', [
        U.field(t('prod.curve'), U.select({
          value: prod.sizeCurveId || '',
          options: [{ value: '', label: '—' }].concat(p.sizeCurves.map(function (c) {
            return { value: c.id, label: c.label + ' (' + c.totalUnits + ')' };
          })),
          onChange: function (v) {
            prod.sizeCurveId = v || null;
            var cv = p.sizeCurves.filter(function (c) { return c.id === v; })[0];
            if (cv) prod.packUnits = cv.totalUnits;
            touch('curve');
            refresh();
          },
        })),
        U.field(t('prod.pack'), U.input({
          type: 'number', min: 1, value: prod.packUnits,
          onInput: function (v) { prod.packUnits = Number(v) || 1; touch('pack'); refresh(); },
        })),
      ]),
      curve ? h('div.ls-field', [
        U.label(t('prod.curve')),
        h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, curve.sizes.map(function (s) {
          return h('span.ls-chip', s.size + ' ×' + s.qty);
        })),
      ]) : null,
      h('div.ls-grid-3', [
        U.field(t('prod.pricePack'), U.input({
          type: 'number', step: '0.01', min: 0,
          value: prod.price.perPack != null ? prod.price.perPack : '',
          onInput: function (v) { prod.price.perPack = v === '' ? null : Number(v); touch('price'); refresh(); },
        })),
        U.field(t('prod.priceUnit'), U.input({
          type: 'number', step: '0.01', min: 0,
          value: prod.price.perUnit != null ? prod.price.perUnit : '',
          placeholder: unitAuto != null ? String(unitAuto) : '',
          onInput: function (v) { prod.price.perUnit = v === '' ? null : Number(v); touch('price'); },
        }), unitAuto != null && prod.price.perUnit == null ? t('prod.autoUnit', { v: LS.model.money(unitAuto, b.currency, 'es') }) : null),
        U.field(t('prod.rrp'), U.input({
          type: 'number', step: '0.01', min: 0,
          value: prod.price.rrp != null ? prod.price.rrp : '',
          onInput: function (v) { prod.price.rrp = v === '' ? null : Number(v); touch('price'); },
        })),
      ]),
      h('div.ls-grid-2', [
        U.field(t('prod.moq'), U.input({
          type: 'number', min: 1, value: prod.moq.packs,
          onInput: function (v) { prod.moq.packs = Number(v) || 1; touch('moq'); },
        })),
        U.field(t('prod.stock'), U.select({
          value: prod.stock,
          options: ['in', 'low', 'out', 'preorder'].map(function (s) { return { value: s, label: t('stock.' + s) }; }),
          onChange: function (v) { prod.stock = v; touch('stock'); },
        })),
      ]),
    ]));

    // Detalles
    wrap.appendChild(U.section(t('prod.sec.detail'), null, [
      U.mlField({ label: t('prod.material'), langs: langs, value: prod.material, onChange: function () { touch('mat'); } }),
      h('div.ls-grid-3', [
        U.field(t('prod.gender'), U.select({
          value: prod.gender,
          options: ['women', 'men', 'unisex', 'kids'].map(function (g) { return { value: g, label: t('gender.' + g) }; }),
          onChange: function (v) { prod.gender = v; touch('gender'); },
        })),
        U.field(t('prod.season'), U.input({ value: prod.season, placeholder: 'PV26', onInput: function (v) { prod.season = v; touch('season'); } })),
        U.field(t('prod.origin'), U.input({ value: prod.origin, onInput: function (v) { prod.origin = v; touch('origin'); } })),
      ]),
      h('div.ls-field', [
        U.label(t('prod.colors')),
        h('div.ls-swatches', p.colors.map(function (c) {
          var on = prod.colorIds.indexOf(c.id) >= 0;
          return h('button.ls-swatch' + (on ? '.is-on' : ''), {
            style: { background: c.hex },
            title: L(c.name, p.shop.langs.default),
            onclick: function () {
              prod.colorIds = on
                ? prod.colorIds.filter(function (x) { return x !== c.id; })
                : prod.colorIds.concat(c.id);
              touch('colors');
              refresh();
            },
          });
        }).concat([
          h('button.ls-swatch', {
            style: { background: 'transparent', boxShadow: 'inset 0 0 0 1px var(--ls-edge)' },
            title: t('color.new'),
            onclick: function () { LS.ui.goto('cats'); },
          }, '+'),
        ])),
      ]),
    ]));

    // SEO por producto
    wrap.appendChild(U.section(t('prod.sec.seo'), null, [
      U.mlField({
        label: t('seo.siteTitle'), langs: langs, value: prod.seo.title, ideal: [30, 65],
        placeholder: L(prod.name, p.shop.langs.default),
        onChange: function () { touch('seotitle'); },
      }),
      U.mlField({
        label: t('seo.siteDesc'), langs: langs, value: prod.seo.description, multiline: true, ideal: [70, 165],
        placeholder: L(prod.description, p.shop.langs.default),
        onChange: function () { touch('seodesc'); },
      }),
      U.switchBox({
        label: t('seo.noindex'), value: prod.seo.noindex,
        onChange: function (v) { prod.seo.noindex = v; touch('noindex'); },
      }),
    ]));

    return wrap;
  }

  function addPhotos(prod, done) {
    var inp = h('input', { type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' } });
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      if (!inp.files || !inp.files.length) return inp.remove();
      ingest(inp.files, prod, done);
      inp.remove();
    });
    inp.click();
  }

  function ingest(files, prod, done) {
    var p = LS.store.project;
    U.busy(true, t('media.processing', { i: 0, n: files.length }), 0);
    LS.media.ingestFiles(files, p.assets, function (i, n) {
      U.busy(true, t('media.processing', { i: Math.min(i + 1, n), n: n }), n ? i / n : 0);
    }).then(function (r) {
      U.busy(false);
      r.assets.forEach(function (a) {
        if (!p.assets.some(function (x) { return x.id === a.id; })) p.assets.push(a);
        if (prod && !prod.images.some(function (im) { return im.assetId === a.id; })) {
          prod.images.push({ assetId: a.id, alt: LS.model.ml(), isPrimary: prod.images.length === 0, colorId: null });
        }
      });
      LS.store.touch('products');
      if (r.assets.length) U.toast(t('media.added', { n: r.assets.length }));
      if (r.duplicates) U.toast(t('media.dup', { n: r.duplicates }), 'warn');
      if (r.skipped) U.toast(t('media.tooMany', { n: r.skipped }), 'warn');
      /* Los fallos por archivo se cuentan y se explican. Antes solo iban a la
         consola, donde un tendero no mira jamás: se quedaba sin la foto y sin
         saber por qué. */
      if (r.quota) {
        U.toast(t('media.noSpace'), 'error', { label: t('exp.bundle'), fn: function () { LS.ui.goto('export'); } });
      } else if (r.failed && r.failed.length) {
        var big = r.failed.filter(function (f) { return f.reason === 'DEMASIADO_GRANDE'; }).length;
        var bad = r.failed.length - big;
        if (big) U.toast(t('media.tooBig', { n: big }), 'warn');
        if (bad) U.toast(t('media.unreadable', { n: bad }), 'warn');
      }
      if (done) done();
    }).catch(function (e) {
      U.busy(false);
      U.toast(String(e.message || e), 'error');
    });
  }

  // ── Categorias, curvas y colores ────────────────────────────────────────

  function renderCats(host) {
    var p = LS.store.project;
    var langs = p.shop.langs.enabled;
    var dl = p.shop.langs.default;

    host.innerHTML = '';
    host.appendChild(h('header.ls-panel-head', [
      h('h1.ls-panel-title', t('cats.title')),
      h('p.ls-panel-sub', t('cats.sub')),
    ]));

    // Categorias
    var list = h('div.ls-list');
    p.categories.slice().sort(function (a, b) { return a.order - b.order; }).forEach(function (c) {
      list.appendChild(h('div.ls-item', { draggable: 'true', 'data-id': c.id }, [
        h('span.ls-item-grip', '⠿'),
        h('div.ls-item-main', [
          h('div.ls-item-title', L(c.name, dl) || '—'),
          h('div.ls-item-sub', '/' + c.slug + ' · ' + LS.model.productsOf(p, c.id).length + ' productos'),
        ]),
        h('button.ls-btn.ls-btn--sm', { onclick: function () { editCat(c, host); } }, t('act.edit')),
        h('button.ls-btn.ls-btn--sm.ls-btn--danger', {
          onclick: function () {
            U.confirm(t('ask.deleteCat', { name: L(c.name, dl) }), null, { danger: true }).then(function (yes) {
              if (!yes) return;
              p.categories = p.categories.filter(function (x) { return x.id !== c.id; });
              p.products.forEach(function (prod) {
                prod.categoryIds = prod.categoryIds.filter(function (id) { return id !== c.id; });
              });
              LS.store.touch('cats');
              renderCats(host);
            });
          },
        }, '✕'),
      ]));
    });
    U.sortable(list, '.ls-item', function (ids) {
      ids.forEach(function (id, i) {
        var c = p.categories.filter(function (x) { return x.id === id; })[0];
        if (c) c.order = i;
      });
      LS.store.touch('cats');
    });

    host.appendChild(U.section(t('cats.title'), null, [
      p.categories.length ? list : h('div.ls-empty', t('cats.empty')),
      h('button.ls-btn.ls-btn--block', {
        style: { marginTop: '10px' },
        onclick: function () {
          var caps = LS.license.caps;
          if (p.categories.length >= caps.maxCategories) {
            return U.toast(t('lic.limitCats', { n: caps.maxCategories }), 'warn',
                           { label: t('act.unlock'), fn: function () { LS.ui.licenseModal(); } });
          }
          var c = LS.model.newCategory({ order: p.categories.length });
          p.categories.push(c);
          LS.store.touch('cats');
          editCat(c, host);
        },
      }, '+ ' + t('cats.new')),
    ]));

    // Curvas de tallas
    var curves = h('div.ls-list');
    p.sizeCurves.forEach(function (cv) {
      curves.appendChild(h('div.ls-item', [
        h('div.ls-item-main', [
          h('div.ls-item-title', cv.label || '—'),
          h('div.ls-item-sub', t('curve.total', { n: cv.totalUnits })),
        ]),
        h('button.ls-btn.ls-btn--sm', { onclick: function () { editCurve(cv, host); } }, t('act.edit')),
        h('button.ls-btn.ls-btn--sm.ls-btn--danger', {
          onclick: function () {
            p.sizeCurves = p.sizeCurves.filter(function (x) { return x.id !== cv.id; });
            LS.store.touch('curves');
            renderCats(host);
          },
        }, '✕'),
      ]));
    });
    host.appendChild(U.section(t('curve.title'), t('curve.sub'), [
      p.sizeCurves.length ? curves : h('div.ls-empty', '—'),
      h('button.ls-btn.ls-btn--block', {
        style: { marginTop: '10px' },
        onclick: function () {
          var cv = LS.model.newCurve({ label: 'S-M-L-XL ×2', sizes: [
            { size: 'S', qty: 2 }, { size: 'M', qty: 2 }, { size: 'L', qty: 2 }, { size: 'XL', qty: 2 },
          ], totalUnits: 8 });
          p.sizeCurves.push(cv);
          LS.store.touch('curves');
          editCurve(cv, host);
        },
      }, '+ ' + t('curve.new')),
    ]));

    // Colores
    host.appendChild(U.section(t('color.title'), null, [
      h('div.ls-list', p.colors.map(function (c) {
        return h('div.ls-item', [
          h('span.ls-swatch', { style: { background: c.hex, cursor: 'default' } }),
          h('div.ls-item-main', [
            U.mlField({
              label: '', langs: langs, value: c.name,
              onChange: function () { LS.store.touch('colors', 'color.' + c.id); },
            }),
          ]),
          h('input', {
            type: 'color', value: c.hex, style: { width: '34px', height: '34px', border: '0', background: 'none' },
            oninput: function (e) { c.hex = e.target.value; LS.store.touch('colors'); },
          }),
          h('button.ls-btn.ls-btn--sm.ls-btn--danger', {
            onclick: function () {
              p.colors = p.colors.filter(function (x) { return x.id !== c.id; });
              p.products.forEach(function (prod) {
                prod.colorIds = prod.colorIds.filter(function (id) { return id !== c.id; });
              });
              LS.store.touch('colors');
              renderCats(host);
            },
          }, '✕'),
        ]);
      })),
      h('button.ls-btn.ls-btn--block', {
        style: { marginTop: '10px' },
        onclick: function () {
          p.colors.push({ id: LS.model.uid('co'), name: LS.model.ml('Nuevo', '新颜色', 'New'), hex: '#888888' });
          LS.store.touch('colors');
          renderCats(host);
        },
      }, '+ ' + t('color.new')),
    ]));
  }

  function editCat(cat, host) {
    var p = LS.store.project;
    var langs = p.shop.langs.enabled;
    U.modal({
      title: t('cats.name'),
      body: h('div', [
        U.mlField({
          label: t('cats.name'), langs: langs, value: cat.name,
          onChange: function (obj, active) {
            if (active === p.shop.langs.default || !cat.slug) {
              cat.slug = LS.model.slugify(L(cat.name, p.shop.langs.default) || L(cat.name, 'en')) || cat.id.slice(-6);
            }
            LS.store.touch('cats', 'cat.' + cat.id);
          },
        }),
        U.mlField({
          label: t('cats.desc'), langs: langs, value: cat.description, multiline: true,
          onChange: function () { LS.store.touch('cats'); },
        }),
        U.field('URL', U.input({
          value: cat.slug, spellcheck: false,
          onInput: function (v) { cat.slug = LS.model.slugify(v); LS.store.touch('cats'); },
        })),
        U.field(t('cats.gender'), U.select({
          value: cat.gender,
          options: ['women', 'men', 'unisex', 'kids'].map(function (g) { return { value: g, label: t('gender.' + g) }; }),
          onChange: function (v) { cat.gender = v; LS.store.touch('cats'); },
        })),
      ]),
      actions: [{ label: t('act.done'), primary: true }],
      onClose: function () {
        if (!cat.slug) cat.slug = cat.id.slice(-6);
        renderCats(host);
      },
    });
  }

  function editCurve(curve, host) {
    var body = h('div');
    function refresh() {
      body.innerHTML = '';
      body.appendChild(U.field(t('curve.label'), U.input({
        value: curve.label,
        onInput: function (v) { curve.label = v; LS.store.touch('curves'); },
      })));
      var rows = h('div.ls-list');
      curve.sizes.forEach(function (s, i) {
        rows.appendChild(h('div.ls-item', [
          U.input({
            value: s.size, placeholder: 'Talla',
            onInput: function (v) { s.size = v; recount(); },
          }),
          U.input({
            type: 'number', min: 0, value: s.qty,
            onInput: function (v) { s.qty = Number(v) || 0; recount(); },
          }),
          h('button.ls-btn.ls-btn--sm.ls-btn--danger', {
            onclick: function () { curve.sizes.splice(i, 1); recount(); refresh(); },
          }, '✕'),
        ]));
      });
      body.appendChild(rows);
      body.appendChild(h('button.ls-btn.ls-btn--block', {
        style: { marginTop: '10px' },
        onclick: function () { curve.sizes.push({ size: '', qty: 1 }); recount(); refresh(); },
      }, '+ ' + t('act.add')));
      body.appendChild(h('p', { style: { color: 'var(--ls-fg-dim)', fontSize: '12.5px', marginTop: '10px' } },
        t('curve.total', { n: curve.totalUnits })));
    }
    function recount() {
      curve.totalUnits = LS.model.curveTotal(curve);
      // Los productos que usan esta curva heredan el nuevo total: si no, el
      // precio por unidad quedaria mal calculado sin que nadie se entere.
      LS.store.project.products.forEach(function (prod) {
        if (prod.sizeCurveId === curve.id) prod.packUnits = curve.totalUnits;
      });
      LS.store.touch('curves');
    }
    refresh();
    U.modal({
      title: t('curve.title'),
      body: body,
      actions: [{ label: t('act.done'), primary: true }],
      onClose: function () { renderCats(host); },
    });
  }

  LS.panels = LS.panels || {};
  LS.panels.products = render;
  LS.panels.cats = renderCats;
  LS.panels.ingestPhotos = ingest;
})();
