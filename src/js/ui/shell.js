/* ---------------------------------------------------------------------------
   Liquidstand — armazon: navegacion, vista previa en vivo y licencia.

   La vista previa es un iframe con srcdoc que usa el MISMO renderizador que la
   exportacion. No es una aproximacion: es el producto. Lo que se ve en el panel
   derecho es exactamente lo que se sube al hosting.

   Para las fotos usa object URLs en vez de data URIs. Regenerar base64 de todo
   el catalogo en cada movimiento de un deslizador bloquearia el hilo; los blobs
   se referencian y ya esta.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui, h = U.h;
  var t = function (k, v) { return LS.i18n.t(k, v); };

  var PREVIEW_MAX = 24;   // suficiente para juzgar el diseno sin coste
  var current = 'shop';
  var previewLang = null;
  var previewTimer = null;
  var previewUrls = [];

  var TABS = [
    { id: 'shop', icon: '🏪', key: 'nav.shop', panel: 'shop' },
    { id: 'cats', icon: '🗂', key: 'nav.cats', panel: 'cats', count: function (p) { return p.categories.length; } },
    { id: 'products', icon: '👗', key: 'nav.products', panel: 'products', count: function (p) { return p.products.length; } },
    { id: 'design', icon: '🎨', key: 'nav.design', panel: 'design' },
    { id: 'seo', icon: '🔍', key: 'nav.seo', panel: 'seo' },
    { id: 'export', icon: '📦', key: 'nav.export', panel: 'export' },
  ];

  function buildNav() {
    var nav = document.getElementById('nav');
    var p = LS.store.project;
    nav.innerHTML = '';

    TABS.forEach(function (tab) {
      var n = tab.count ? tab.count(p) : null;
      nav.appendChild(h('button.ls-nav-item' + (current === tab.id ? '.is-on' : ''), {
        onclick: function () { goto(tab.id); },
      }, [
        h('span.ls-nav-ico', tab.icon),
        h('span', t(tab.key)),
        n != null ? h('span.ls-nav-count', String(n)) : null,
      ]));
    });

    var ring = h('div.ls-score-ring', {
      html: '<svg viewBox="0 0 36 36"><circle class="bgc" cx="18" cy="18" r="15.5"></circle>' +
            '<circle class="fgc" cx="18" cy="18" r="15.5" stroke-dasharray="97.4" stroke-dashoffset="97.4"></circle></svg>' +
            '<span class="ls-score-num">0</span>',
    });
    nav.appendChild(h('div.ls-nav-foot', [
      h('div.ls-score', { onclick: function () { goto('seo'); }, title: t('nav.score') }, [
        ring,
        h('span.ls-score-lbl', t('nav.score')),
      ]),
    ]));
    paintScore(LS.seo.audit(p).score);
  }

  function paintScore(score) {
    var ring = document.querySelector('.ls-score-ring');
    if (!ring) return;
    var circ = 2 * Math.PI * 15.5;
    var fg = ring.querySelector('.fgc');
    fg.setAttribute('stroke-dasharray', circ.toFixed(1));
    fg.setAttribute('stroke-dashoffset', (circ * (1 - score / 100)).toFixed(1));
    fg.style.stroke = score >= 80 ? 'var(--ls-ok)' : score >= 50 ? 'var(--ls-warn)' : 'var(--ls-danger)';
    ring.querySelector('.ls-score-num').textContent = String(score);
  }

  function goto(id) {
    var tab = TABS.filter(function (x) { return x.id === id; })[0];
    if (!tab) return;
    current = id;
    buildNav();
    var host = document.getElementById('panel');
    host.scrollTop = 0;
    LS.panels[tab.panel](host);
    document.body.classList.remove('show-preview');
  }

  // ── Vista previa ────────────────────────────────────────────────────────

  function releasePreview() {
    previewUrls.forEach(function (k) { LS.media.release(k[0], k[1]); });
    previewUrls = [];
  }

  function renderPreview() {
    var frame = document.getElementById('previewFrame');
    if (!frame || document.body.classList.contains('no-preview')) return;
    var p = LS.store.project;
    var langs = LS.exporter.activeLangs(p);
    var lang = previewLang && langs.indexOf(previewLang) >= 0 ? previewLang : p.shop.langs.default;

    // Solo se pintan las primeras prendas: con 200 productos, regenerar el
    // documento entero en cada tecla haria inusable el editor.
    var subset = LS.model.productsOf(p).slice(0, PREVIEW_MAX);
    var ids = {};
    subset.forEach(function (prod) {
      (prod.images || []).slice(0, 2).forEach(function (im) { ids[im.assetId] = true; });
    });
    if (p.shop.logoAssetId) ids[p.shop.logoAssetId] = true;

    releasePreview();
    var keys = Object.keys(ids);
    Promise.all(keys.map(function (id) {
      previewUrls.push([id, 'thumb']);
      return LS.media.acquire(id, 'thumb').then(function (url) { return [id, url]; });
    })).then(function (pairs) {
      var map = {};
      pairs.forEach(function (pr) { map[pr[0]] = pr[1]; });

      // Vista con un subconjunto: se clona el proyecto en superficie para no
      // tocar el real mientras se pinta.
      var view = Object.create(p);
      view.products = subset;

      var ctx = {
        project: view,
        theme: LS.theme.normalize(p.theme),
        lang: lang,
        langs: langs,
        mode: 'single',
        baseUrl: '',
        rel: '',
        watermark: LS.license.caps.watermark,
        branding: LS.license.caps.branding,
        licenceName: LS.license.name,
        asset: function (id) { return map[id] || ''; },
        absAsset: function (id) { return map[id] || ''; },
        lqip: function (id) {
          var a = (p.assets || []).filter(function (x) { return x.id === id; })[0];
          return a && a.lqip ? a.lqip : '';
        },
        link: {
          home: function () { return '#/'; },
          category: function () { return '#/'; },
          product: function (x) { return '#/p/' + encodeURIComponent(x.ref); },
          self: function () { return '#'; },
          homeAbs: function () { return ''; },
          categoryAbs: function () { return ''; },
          productAbs: function () { return ''; },
        },
        selfFor: function () { return '#'; },
      };
      if (p.shop.b2b.pricesHidden) {
        var c = LS.exporter.encryptPrices(p);
        ctx.priceSalt = c.salt;
        ctx.priceBlob = c.blob;
      }

      try {
        frame.srcdoc = LS.render.indexPage(ctx);
      } catch (e) {
        console.error('Vista previa:', e);
        frame.srcdoc = '<p style="font:14px sans-serif;padding:20px;color:#b00">' +
          'No se ha podido dibujar la vista previa: ' + LS.render.esc(e.message) + '</p>';
      }
    });
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 280);
  }

  function buildPreviewLangs() {
    var host = document.getElementById('previewLangs');
    if (!host) return;
    var p = LS.store.project;
    var langs = LS.exporter.activeLangs(p);
    host.innerHTML = '';
    if (langs.length < 2) return;
    langs.forEach(function (l) {
      var on = (previewLang || p.shop.langs.default) === l;
      host.appendChild(h('button.ls-seg-btn' + (on ? '.is-on' : ''), {
        onclick: function () { previewLang = l; buildPreviewLangs(); renderPreview(); },
      }, { es: 'ES', zh: '中文', en: 'EN' }[l] || l));
    });
  }

  // ── Licencia ────────────────────────────────────────────────────────────

  function licenseModal() {
    var st = LS.license.state;
    var nameInput = U.input({ value: st.name, placeholder: 'Textiles Lin Hermanos S.L.' });
    var keyInput = U.input({ value: '', placeholder: 'XXXX-XXXX-XXXX-XXXX', spellcheck: false });
    keyInput.style.fontFamily = 'var(--ls-mono)';
    keyInput.style.textTransform = 'uppercase';
    var err = h('p', { style: { color: 'var(--ls-danger)', fontSize: '12.5px', margin: '0', minHeight: '1.2em' } });

    var tiers = h('div', { style: { display: 'grid', gap: '8px', marginTop: '14px' } },
      ['basic', 'pro', 'brand'].map(function (id) {
        var c = LS.license.TIERS[id];
        var feats = {
          basic: 'Catálogos ilimitados · 1 idioma · sitio web con página de inicio y categorías',
          pro: 'Todo lo anterior + 3 idiomas + una página por producto (lo que más posiciona)',
          brand: 'Todo lo de Pro + sin la mención a Liquidstand en el pie del catálogo',
        }[id];
        return h('div', {
          style: {
            padding: '11px 13px', borderRadius: 'var(--ls-r-sm)',
            background: 'rgba(255,255,255,.04)',
            boxShadow: 'inset 0 0 0 1px ' + (st.tier === id ? 'var(--ls-ok)' : 'var(--ls-edge-soft)'),
          },
        }, [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: '650' } }, [
            h('span', t('tier.' + id)),
            h('span', c.price + ' €'),
          ]),
          h('div', { style: { color: 'var(--ls-fg-faint)', fontSize: '12px', marginTop: '3px' } }, feats),
        ]);
      }));

    var m = U.modal({
      title: t('lic.title'),
      body: h('div', [
        st.tier !== 'demo'
          ? h('div', {
              style: {
                padding: '11px 13px', borderRadius: 'var(--ls-r-sm)', marginBottom: '14px',
                background: 'color-mix(in srgb, var(--ls-ok) 12%, transparent)',
                boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--ls-ok) 40%, transparent)',
              },
            }, [
              h('div', { style: { fontWeight: '650' } }, t('lic.ok', { name: st.name })),
              h('div', { style: { fontSize: '12.5px', color: 'var(--ls-fg-dim)' } }, t('lic.tier', { tier: t('tier.' + st.tier) })),
            ])
          : h('p', { style: { margin: '0 0 14px', color: 'var(--ls-fg-dim)', fontSize: '13px' } }, t('lic.demoInfo')),
        U.field(t('lic.name'), nameInput, t('lic.name.hint')),
        U.field(t('lic.key'), keyInput),
        err,
        tiers,
      ]),
      actions: [
        st.tier !== 'demo' ? {
          label: 'Desactivar', danger: true,
          fn: function () { LS.license.deactivate(); refreshLicenceUi(); U.toast('Licencia desactivada'); },
        } : null,
        {
          label: t('lic.activate'), primary: true, keepOpen: true,
          fn: function (box) {
            var r = LS.license.activate(nameInput.value, keyInput.value);
            if (!r) { err.textContent = t('lic.bad'); return false; }
            refreshLicenceUi();
            U.toast(t('lic.ok', { name: r.name }));
            box.closest('.ls-modal-back').remove();
          },
        },
      ].filter(Boolean),
    });
    return m;
  }

  function refreshLicenceUi() {
    var badge = document.getElementById('licenceBadge');
    var st = LS.license.state;
    if (st.tier === 'demo') {
      badge.textContent = 'DEMO';
      badge.className = 'ls-badge';
    } else {
      badge.textContent = t('tier.' + st.tier);
      badge.className = 'ls-badge ls-badge--ok';
    }
    buildNav();
    goto(current);
    schedulePreview();
  }

  // ── Barra superior ──────────────────────────────────────────────────────

  function wireTopBar() {
    var p = LS.store.project;

    var nameInput = document.getElementById('projectName');
    nameInput.value = p.meta.name;
    nameInput.addEventListener('input', function () {
      LS.store.project.meta.name = nameInput.value;
      LS.store.touch('meta', 'meta.name');
    });

    document.querySelectorAll('[data-uilang]').forEach(function (b) {
      b.addEventListener('click', function () {
        LS.i18n.set(b.getAttribute('data-uilang'));
        document.querySelectorAll('[data-uilang]').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        LS.i18n.apply(document);
        buildNav();
        goto(current);
      });
    });

    document.getElementById('licenceBadge').addEventListener('click', licenseModal);

    document.getElementById('btnExportTop').addEventListener('click', function () { goto('export'); });

    document.getElementById('btnSave').addEventListener('click', function () {
      U.busy(true, t('act.save'), 0.1);
      LS.exporter.exportBundle(LS.store.project, {
        onProgress: function (pct) { U.busy(true, t('act.save'), pct); },
      }).then(function (r) {
        U.busy(false);
        LS.exporter.download(r.blob, r.filename);
        LS.store.saveNow();
        U.toast(t('ok.saved'));
      }).catch(function (e) {
        U.busy(false);
        U.toast(String(e.message || e), 'error');
      });
    });

    /* Empezar de cero. Sin esto, el cliente tendria que borrar las 14 prendas
       de muestra de una en una antes de meter las suyas, que es lo primero que
       se hace en cuanto se cierra la venta. */
    document.getElementById('btnNew').addEventListener('click', function () {
      U.confirm(t('ask.newCatalog'), t('ask.newCatalogInfo'), { danger: true }).then(function (yes) {
        if (!yes) return;
        var old = LS.store.project;
        var fresh = LS.model.defaults();
        // La estructura se conserva: las curvas y los colores son lo mas tedioso
        // de teclear y sirven igual para cualquier catalogo.
        fresh.sizeCurves = JSON.parse(JSON.stringify(old.sizeCurves));
        fresh.colors = JSON.parse(JSON.stringify(old.colors));
        fresh.shop.langs = JSON.parse(JSON.stringify(old.shop.langs));
        fresh.meta.name = 'Mi catálogo';
        // Las fotos del catalogo anterior se borran de IndexedDB: si no, ocupan
        // cuota para siempre sin que nada las referencie.
        (old.assets || []).forEach(function (a) { LS.media.remove(a.id); });
        LS.store.replace(fresh, 'new');
        previewLang = null;
        buildPreviewLangs();
        buildNav();
        goto('shop');
        nameInput.value = fresh.meta.name;
        U.toast(t('ok.newCatalog'));
      });
    });

    document.getElementById('btnOpen').addEventListener('click', function () {
      var inp = h('input', { type: 'file', accept: '.liquidstand,.zip,.json', style: { display: 'none' } });
      document.body.appendChild(inp);
      inp.addEventListener('change', function () {
        var file = inp.files && inp.files[0];
        inp.remove();
        if (!file) return;
        U.busy(true, t('act.open'), 0.2);
        var task = /\.json$/i.test(file.name)
          ? file.text().then(function (txt) {
              var prj = JSON.parse(txt);
              LS.model.migrate(prj);
              return prj;
            })
          : LS.exporter.importBundle(file);

        task.then(function (prj) {
          U.busy(false);
          LS.store.replace(prj, 'open');
          previewLang = null;
          buildPreviewLangs();
          buildNav();
          goto('products');
          nameInput.value = prj.meta.name;
          U.toast(t('act.open') + ': ' + prj.meta.name);
        }).catch(function (e) {
          U.busy(false);
          var msg = e.message === 'newer-version' ? t('err.newer') : String(e.message || e);
          U.toast(t('err.open', { msg: msg }), 'error');
        });
      });
      inp.click();
    });

    document.getElementById('btnPreviewToggle').addEventListener('click', function () {
      if (window.matchMedia('(max-width: 1180px)').matches) {
        document.body.classList.toggle('show-preview');
      } else {
        document.body.classList.toggle('no-preview');
        if (!document.body.classList.contains('no-preview')) renderPreview();
      }
    });

    document.getElementById('btnRefreshPreview').addEventListener('click', renderPreview);

    document.querySelectorAll('[data-device]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-device]').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        document.getElementById('previewStage').dataset.device = b.getAttribute('data-device');
      });
    });

    // Arrastrar fotos sobre la ventana las manda al panel de productos.
    var dropOverlay = document.getElementById('dropOverlay');
    var depth = 0;
    window.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      depth++;
      dropOverlay.hidden = false;
    });
    window.addEventListener('dragleave', function () {
      depth = Math.max(0, depth - 1);
      if (!depth) dropOverlay.hidden = true;
    });
    window.addEventListener('dragover', function (e) { if (!dropOverlay.hidden) e.preventDefault(); });
    window.addEventListener('drop', function (e) {
      if (dropOverlay.hidden) return;
      e.preventDefault();
      depth = 0;
      dropOverlay.hidden = true;
      var files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      onDropFiles(files);
    });

    // Pegar desde el portapapeles: los mayoristas copian fotos de WeChat y
    // WhatsApp todo el rato, no es un extra.
    window.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.files;
      if (!items || !items.length) return;
      onDropFiles(items);
    });

    document.addEventListener('keydown', function (e) {
      var mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === 'z' && !e.shiftKey) { if (LS.store.undo()) { e.preventDefault(); buildNav(); goto(current); } }
      else if ((e.key === 'z' && e.shiftKey) || e.key === 'y') { if (LS.store.redo()) { e.preventDefault(); buildNav(); goto(current); } }
      else if (e.key === 's') { e.preventDefault(); LS.store.saveNow(); U.toast(t('ok.saved')); }
    });

    window.addEventListener('beforeunload', function (e) {
      if (!LS.store.dirty) return;
      LS.store.saveNow();
    });
  }

  /**
   * Reparte las fotos soltadas.
   *
   * Si los nombres de archivo llevan la referencia («VF-1042_2.jpg»), cada foto
   * cae en su prenda: se pueden soltar las 200 de una tacada y quedan
   * colocadas. Es la diferencia entre una tarde de trabajo y dos minutos.
   * Si no hay referencias reconocibles, se comporta como antes y crea una sola
   * prenda con todas las fotos, que es lo correcto al fotografiar un artículo.
   */
  function onDropFiles(files) {
    var p = LS.store.project;
    var reason = LS.license.limitReason(p);
    if (reason) return U.toast(reason, 'warn', { label: t('act.unlock'), fn: licenseModal });

    var grouped = LS.model.groupFilesByRef(files);
    var tokens = Object.keys(grouped.groups);

    var byRef = {};
    p.products.forEach(function (prod) {
      if (prod.ref) byRef[LS.model.refKey(prod.ref)] = prod;
    });
    var known = tokens.filter(function (tk) { return byRef[tk]; });

    // Se usa el reparto solo si al menos una referencia existe de verdad o si
    // hay varios grupos: con un único grupo desconocido es más probable que sea
    // una sesión de fotos de una sola prenda.
    var useGrouping = known.length > 0 || tokens.length > 1;
    if (!useGrouping) {
      var single = LS.model.newProduct({
        order: p.products.length,
        ref: nextFreeRef(p),
        categoryIds: p.categories.length ? [p.categories[0].id] : [],
        sizeCurveId: p.sizeCurves.length ? p.sizeCurves[0].id : null,
        packUnits: p.sizeCurves.length ? p.sizeCurves[0].totalUnits : 8,
      });
      p.products.push(single);
      return LS.panels.ingestPhotos(files, single, function () { goto('products'); });
    }

    var plan = [];
    tokens.forEach(function (tk) {
      var target = byRef[tk];
      if (!target) {
        target = LS.model.newProduct({
          order: p.products.length + plan.length,
          ref: tk,
          categoryIds: p.categories.length ? [p.categories[0].id] : [],
          sizeCurveId: p.sizeCurves.length ? p.sizeCurves[0].id : null,
          packUnits: p.sizeCurves.length ? p.sizeCurves[0].totalUnits : 8,
        });
        p.products.push(target);
      }
      plan.push({ product: target, files: grouped.groups[tk] });
    });
    if (grouped.loose.length) {
      var rest = LS.model.newProduct({
        order: p.products.length,
        ref: nextFreeRef(p),
        categoryIds: p.categories.length ? [p.categories[0].id] : [],
      });
      p.products.push(rest);
      plan.push({ product: rest, files: grouped.loose });
    }

    // Secuencial: en paralelo, decenas de decodificaciones simultáneas de fotos
    // de móvil agotan la memoria de un portátil modesto.
    var chain = Promise.resolve();
    plan.forEach(function (step) {
      chain = chain.then(function () {
        return new Promise(function (done) {
          LS.panels.ingestPhotos(step.files, step.product, done);
        });
      });
    });
    chain.then(function () {
      goto('products');
      U.toast(t('media.matched', { n: plan.length, k: known.length }));
    });
  }

  /** Siguiente referencia libre con el patrón REF-1001. */
  function nextFreeRef(p) {
    var n = 1001;
    var used = {};
    p.products.forEach(function (x) { used[LS.model.refKey(x.ref)] = true; });
    while (used['REF' + n]) n++;
    return 'REF-' + n;
  }

  function saveStateLabel() {
    var el = document.getElementById('saveState');
    if (!el) return;
    el.textContent = LS.store.dirty ? t('save.dirty') : t('save.saved');
  }

  LS.ui = LS.ui || {};
  Object.assign(LS.ui, {
    goto: goto,
    buildNav: buildNav,
    paintScore: paintScore,
    licenseModal: licenseModal,
    refreshLicenceUi: refreshLicenceUi,
    renderPreview: renderPreview,
    schedulePreview: schedulePreview,
    buildPreviewLangs: buildPreviewLangs,
    wireTopBar: wireTopBar,
    saveStateLabel: saveStateLabel,
    get current() { return current; },
  });
})();
