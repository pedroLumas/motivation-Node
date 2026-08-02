/* ---------------------------------------------------------------------------
   Liquidstand — panel SEO.
   La vista previa del resultado de Google y la puntuacion en vivo son lo que
   hace vendible el SEO: el tendero no entiende «datos estructurados», pero
   entiende perfectamente ver su tienda dibujada como saldra en el buscador.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui, h = U.h;
  var t = function (k, v) { return LS.i18n.t(k, v); };
  var L = function (o, l) { return LS.model.L(o, l); };

  function render(host) {
    var p = LS.store.project;
    var langs = p.shop.langs.enabled;
    var dl = p.shop.langs.default;

    host.innerHTML = '';
    host.appendChild(h('header.ls-panel-head', [
      h('h1.ls-panel-title', t('seo.title')),
      h('p.ls-panel-sub', t('seo.sub')),
    ]));

    var serp = h('div.ls-serp');
    function paintSerp() {
      var base = p.seo.baseUrl || 'https://tu-dominio.es';
      var title = L(p.seo.siteTitle, dl) || p.shop.name || 'Tu catálogo';
      var desc = L(p.seo.siteDescription, dl) || 'Añade una descripción para controlar este texto.';
      serp.innerHTML = '';
      serp.appendChild(h('div.ls-serp-crumb', base.replace(/^https?:\/\//, '') + ' › ' + dl));
      serp.appendChild(h('div.ls-serp-title', title.length > 62 ? title.slice(0, 60) + '…' : title));
      serp.appendChild(h('div.ls-serp-desc', desc.length > 165 ? desc.slice(0, 163) + '…' : desc));
    }
    paintSerp();

    host.appendChild(U.section(t('seo.sec.site'), null, [
      U.field(t('seo.base'), U.input({
        value: p.seo.baseUrl, placeholder: 'https://modalin.es', spellcheck: false,
        onInput: function (v) {
          p.seo.baseUrl = v.trim();
          LS.store.touch('seo', 'seo.base');
          paintSerp();
          paintAudit();
        },
      }), t('seo.base.hint')),
      U.mlField({
        label: t('seo.siteTitle'), langs: langs, value: p.seo.siteTitle, ideal: [30, 65],
        onChange: function () { LS.store.touch('seo', 'seo.title'); paintSerp(); paintAudit(); },
      }),
      U.mlField({
        label: t('seo.siteDesc'), langs: langs, value: p.seo.siteDescription, multiline: true, ideal: [70, 165],
        onChange: function () { LS.store.touch('seo', 'seo.desc'); paintSerp(); paintAudit(); },
      }),
      U.mlField({
        label: t('seo.keywords'), langs: langs, value: p.seo.keywords,
        onChange: function () { LS.store.touch('seo', 'seo.kw'); },
      }),
      h('div.ls-field', [
        U.label(t('seo.preview')),
        serp,
      ]),
      h('div.ls-row', { style: { alignItems: 'flex-end' } }, [
        h('div.ls-field', [
          U.label(t('seo.og')),
          h('button.ls-btn', {
            onclick: function () {
              LS.panels.pickImage(function (id) { p.seo.ogAssetId = id; LS.store.touch('seo'); render(host); });
            },
          }, p.seo.ogAssetId ? t('act.edit') : '+ ' + t('act.add')),
        ]),
      ]),
      h('div', { style: { display: 'grid', gap: '11px', marginTop: '6px' } }, [
        U.switchBox({
          label: t('seo.noindex'),
          hint: 'Actívalo mientras montas el catálogo; desactívalo al publicarlo.',
          value: p.seo.noindexAll,
          onChange: function (v) { p.seo.noindexAll = v; LS.store.touch('seo'); paintAudit(); },
        }),
      ]),
    ]));

    var auditBox = h('div.ls-audit');
    var meter = h('div.ls-meter', [
      h('span.ls-meter-bar', [h('i')]),
      h('span.ls-meter-val'),
    ]);

    function paintAudit() {
      var r = LS.seo.audit(p);
      var bar = meter.querySelector('i');
      var val = meter.querySelector('.ls-meter-val');
      bar.style.width = r.score + '%';
      bar.style.background = r.score >= 80 ? 'var(--ls-ok)' : r.score >= 50 ? 'var(--ls-warn)' : 'var(--ls-danger)';
      val.textContent = r.score + ' / 100';

      auditBox.innerHTML = '';
      if (!r.problems) {
        auditBox.appendChild(h('div.ls-audit-row', { 'data-lvl': 'ok' }, [
          h('span.ls-audit-ico', '✓'),
          h('span.ls-audit-txt', t('seo.allgood')),
        ]));
      }
      r.items.forEach(function (item) {
        if (item.level === 'ok' && r.problems) return;   // con problemas pendientes, solo se listan esos
        auditBox.appendChild(h('div.ls-audit-row', { 'data-lvl': item.level }, [
          h('span.ls-audit-ico', item.level === 'ok' ? '✓' : item.level === 'warn' ? '!' : '✕'),
          h('div.ls-audit-txt', [
            h('div', item.text),
            item.fix ? h('div.ls-audit-fix', item.fix) : null,
          ]),
          item.level !== 'ok' && item.tab
            ? h('button.ls-btn.ls-btn--sm', { onclick: function () { LS.ui.goto(item.tab); } }, '→')
            : null,
        ]));
      });
      LS.ui.paintScore(r.score);
    }
    paintAudit();

    host.appendChild(U.section(t('seo.sec.audit'), null, [meter, auditBox]));

    // Lo que se genera. No es relleno: es lo que justifica el precio frente a
    // «mi sobrino me hace una web».
    host.appendChild(U.section('Qué se genera automáticamente', null, [
      h('ul', { style: { margin: '0', paddingLeft: '18px', color: 'var(--ls-fg-dim)', fontSize: '13px', lineHeight: '1.8' } }, [
        h('li', 'Una página por producto y por idioma, con su título y descripción propios'),
        h('li', 'Datos estructurados de Google: ficha de tienda, productos, precios y migas de pan'),
        h('li', 'sitemap.xml y robots.txt listos para Search Console'),
        h('li', 'Etiquetas hreflang recíprocas entre ' + langs.length + ' idioma(s)'),
        h('li', 'Open Graph para que el enlace se vea bien al pegarlo en WhatsApp'),
        h('li', 'Texto alternativo en todas las fotos, generado a partir del nombre y la categoría'),
        h('li', 'Fotos convertidas a WebP y redimensionadas'),
      ]),
    ]));
  }

  LS.panels = LS.panels || {};
  LS.panels.seo = render;
})();
