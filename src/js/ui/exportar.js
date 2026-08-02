/* ---------------------------------------------------------------------------
   Liquidstand — panel Exportar.
   La estimacion de tamano se muestra ANTES de generar. Un archivo unico de
   70 MB no se manda por WhatsApp, y descubrirlo despues de dos minutos de
   proceso, delante del cliente, es la peor forma de enterarse.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui, h = U.h;
  var t = function (k, v) { return LS.i18n.t(k, v); };
  var bytes = function (n) { return LS.model.bytes(n); };

  var quality = 0.72;

  function render(host) {
    var p = LS.store.project;
    var caps = LS.license.caps;

    host.innerHTML = '';
    host.appendChild(h('header.ls-panel-head', [
      h('h1.ls-panel-title', t('exp.title')),
      h('p.ls-panel-sub', t('exp.sub')),
    ]));

    if (LS.license.isDemo) {
      host.appendChild(h('div.ls-card.glass', {
        style: { marginBottom: '18px', boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--ls-warn) 40%, transparent)' },
      }, [
        h('div', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start' } }, [
          h('span', { style: { fontSize: '20px' } }, '🔓'),
          h('div', { style: { flex: '1' } }, [
            h('div', { style: { fontWeight: '650', marginBottom: '3px' } }, t('lic.demo')),
            h('p', { style: { margin: '0 0 10px', color: 'var(--ls-fg-dim)', fontSize: '12.5px' } }, t('lic.demoInfo')),
            h('button.ls-btn.ls-btn--primary.ls-btn--sm', { onclick: function () { LS.ui.licenseModal(); } }, t('act.unlock')),
          ]),
        ]),
      ]));
    }

    var est = LS.exporter.estimateSite(p);
    var singleEst = LS.exporter.estimateSingle(p, quality);

    // ── Sitio web ─────────────────────────────────────────────────────────
    host.appendChild(option({
      icon: '🌐',
      title: t('exp.site'),
      desc: t('exp.site.desc'),
      meta: t('exp.pages', { n: est.pages, i: est.images }) + ' · ' + t('exp.est', { v: bytes(est.bytes) }),
      locked: !caps.siteExport,
      go: function (btn) {
        run(btn, function (onProgress) {
          return LS.exporter.exportSite(p, { onProgress: onProgress }).then(function (r) {
            LS.exporter.download(r.blob, r.filename);
            U.toast(t('exp.done') + ' (' + r.pages + ' páginas, ' + bytes(r.blob.size) + ')');
          });
        });
      },
    }));

    // ── Archivo unico ─────────────────────────────────────────────────────
    var over = singleEst > LS.exporter.SINGLE_BUDGET;
    host.appendChild(option({
      icon: '📄',
      title: t('exp.single'),
      desc: t('exp.single.desc'),
      meta: t('exp.est', { v: bytes(singleEst) }) + (over ? ' ⚠' : ''),
      warn: over ? t('exp.tooBig', { v: bytes(singleEst), max: bytes(LS.exporter.SINGLE_BUDGET) }) : null,
      locked: !caps.singleExport,
      go: function (btn) {
        run(btn, function (onProgress) {
          return LS.exporter.exportSingle(p, { onProgress: onProgress, quality: quality }).then(function (r) {
            LS.exporter.download(r.blob, r.filename);
            U.toast(t('exp.done') + ' (' + bytes(r.size) + ')', r.overBudget ? 'warn' : 'ok');
          });
        });
      },
    }));

    // ── Opciones ──────────────────────────────────────────────────────────
    host.appendChild(U.section(t('exp.sec.opts'), null, [
      U.slider({
        label: t('exp.quality'), min: 40, max: 95, value: Math.round(quality * 100), suffix: '%',
        onInput: function (v) { quality = v / 100; clearTimeout(render.timer); render.timer = setTimeout(function () { render(host); }, 260); },
      }),
      h('p', { style: { margin: '0', color: 'var(--ls-fg-faint)', fontSize: '12px' } },
        'Solo afecta al archivo único. El sitio web usa siempre las fotos en calidad completa.'),
    ]));

    // ── Copia del proyecto ────────────────────────────────────────────────
    host.appendChild(option({
      icon: '💾',
      title: t('exp.bundle'),
      desc: t('exp.bundle.desc'),
      meta: bytes(projectBytes(p)),
      go: function (btn) {
        run(btn, function (onProgress) {
          return LS.exporter.exportBundle(p, { onProgress: onProgress }).then(function (r) {
            LS.exporter.download(r.blob, r.filename);
            U.toast(t('ok.saved'));
          });
        });
      },
    }));

    host.appendChild(option({
      icon: '{ }',
      title: t('exp.json'),
      desc: t('exp.json.desc'),
      meta: bytes(LS.store.footprint()),
      go: function () {
        var r = LS.exporter.exportJson(p);
        LS.exporter.download(r.blob, r.filename);
        U.toast(t('ok.saved'));
      },
    }));

    // ── Almacenamiento ────────────────────────────────────────────────────
    var storage = h('dl.ls-kv');
    LS.media.estimate().then(function (e) {
      storage.innerHTML = '';
      var rows = [
        ['Proyecto', bytes(LS.store.footprint())],
        ['Fotos', String((p.assets || []).length)],
      ];
      if (e) rows.push(['Espacio usado', bytes(e.usage) + ' / ' + bytes(e.quota)]);
      rows.push(['Guardado en', LS.media.durable ? 'este navegador (permanente)' : 'memoria (se pierde al cerrar)']);
      rows.forEach(function (r) {
        storage.appendChild(h('dt', r[0]));
        storage.appendChild(h('dd', r[1]));
      });
    });
    host.appendChild(U.section('Almacenamiento', null, [
      storage,
      !LS.media.durable ? h('p', {
        style: { color: 'var(--ls-warn)', fontSize: '12.5px', marginTop: '10px' },
      }, 'Este navegador no permite guardar las fotos de forma permanente. Descarga la copia del proyecto antes de cerrar.') : null,
    ]));
  }

  function projectBytes(p) {
    var n = LS.store.footprint();
    (p.assets || []).forEach(function (a) { n += (a.bytesFull || 0) + (a.bytesThumb || 0); });
    return n;
  }

  function option(o) {
    var btn = h('button.ls-btn' + (o.locked ? '' : '.ls-btn--primary'), {
      disabled: o.locked,
      onclick: function () { if (!o.locked) o.go(btn); },
    }, o.locked ? '🔒 ' + t('exp.locked') : t('exp.go'));

    return h('div.ls-export-opt', [
      h('span.ls-export-ico', o.icon),
      h('div.ls-export-main', [
        h('div.ls-export-title', [o.title, o.locked ? h('span.ls-badge', t('exp.locked')) : null]),
        h('div.ls-export-desc', o.desc),
        o.meta ? h('div.ls-export-size', o.meta) : null,
        o.warn ? h('div.ls-export-size', { style: { color: 'var(--ls-warn)' } }, o.warn) : null,
      ]),
      o.locked
        ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, [
            btn,
            h('button.ls-btn.ls-btn--sm', { onclick: function () { LS.ui.licenseModal(); } }, t('act.unlock')),
          ])
        : btn,
    ]);
  }

  function run(btn, fn) {
    var label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = t('exp.building'); }
    U.busy(true, t('exp.building'), 0);

    fn(function (pct, stage) {
      U.busy(true, t('exp.building') + (stage === 'img' ? ' (fotos)' : stage === 'zip' ? ' (ZIP)' : ''), pct);
    }).catch(function (e) {
      U.toast(String(e.message || e), 'error');
    }).then(function () {
      U.busy(false);
      if (btn) { btn.disabled = false; btn.textContent = label; }
    });
  }

  LS.panels = LS.panels || {};
  LS.panels.export = render;
})();
