/* ---------------------------------------------------------------------------
   Liquidstand — panel Diseno.
   Personalizacion profunda: es medio argumento de venta. Todo lo que se toca
   aqui repinta la vista previa al instante, porque ver el cambio en el momento
   es lo que convence en una demostracion de cinco minutos.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui, h = U.h;
  var t = function (k, v) { return LS.i18n.t(k, v); };

  function render(host) {
    var p = LS.store.project;
    var th = LS.theme.normalize(p.theme);
    p.theme = th;

    function touch(label) {
      p.theme.preset = 'custom';
      LS.store.touch('theme', 'theme.' + label);
    }

    host.innerHTML = '';
    host.appendChild(h('header.ls-panel-head', [
      h('h1.ls-panel-title', t('des.title')),
      h('p.ls-panel-sub', t('des.sub')),
    ]));

    // ── Presets ───────────────────────────────────────────────────────────
    host.appendChild(U.section(t('des.presets'), null, [
      h('div.ls-presets', Object.keys(LS.theme.PRESETS).map(function (id) {
        var def = LS.theme.PRESETS[id];
        return h('button.ls-preset' + (p.theme.preset === id ? '.is-on' : ''), {
          onclick: function () {
            // Se conserva la composicion: el cliente ya ha ajustado el ancho de
            // tarjeta a su gusto y cambiar de color no deberia deshacerlo.
            var layout = p.theme.layout, motion = p.theme.motion;
            p.theme = LS.theme.preset(id);
            p.theme.layout = layout;
            p.theme.motion = motion;
            LS.store.touch('theme');
            render(host);
          },
        }, [
          h('span.ls-preset-sw', { style: { background: swatchBg(id) } }),
          h('span.ls-preset-nm', def.label),
        ]);
      })),
    ]));

    // ── Color ─────────────────────────────────────────────────────────────
    /* El acento es el fondo del botón «Añadir al pedido», el más pulsado del
       catálogo. Un color medio deja el texto ilegible y el tendero no tiene por
       qué saberlo, así que se le avisa en el momento. */
    var accWarn = h('p', { style: { margin: '0', fontSize: '12px' } });
    function checkAccent() {
      var ratio = LS.theme.inkContrast(p.theme.accent);
      if (ratio >= 4.5) {
        accWarn.textContent = '';
        accWarn.style.display = 'none';
        return;
      }
      accWarn.style.display = '';
      accWarn.style.color = 'var(--ls-warn)';
      accWarn.textContent = '⚠ Con este color, el texto de los botones queda con poco contraste (' +
        ratio.toFixed(1) + ':1, lo recomendable es 4,5:1). Oscurécelo o acláralo un poco.';
    }
    checkAccent();

    host.appendChild(U.section(t('des.sec.color'), null, [
      U.field(t('des.scheme'), h('div.ls-seg', ['light', 'dark', 'auto'].map(function (s) {
        return h('button.ls-seg-btn' + (th.scheme === s ? '.is-on' : ''), {
          onclick: function () { p.theme.scheme = s; touch('scheme'); render(host); },
        }, t('scheme.' + s));
      }))),
      h('div.ls-grid-2', [
        U.colorPicker({
          label: t('des.accent'), value: th.accent,
          onChange: function (v) { p.theme.accent = v; touch('accent'); checkAccent(); },
        }),
        U.colorPicker({ label: t('des.accent2'), value: th.accent2, onChange: function (v) { p.theme.accent2 = v; touch('accent2'); } }),
      ]),
      accWarn,
    ]));

    // ── Cristal ───────────────────────────────────────────────────────────
    var g = th.glass;
    host.appendChild(U.section(t('des.sec.glass'), null, [
      U.colorPicker({ label: t('des.tint'), value: g.tint, onChange: function (v) { g.tint = v; touch('tint'); } }),
      U.slider({
        label: t('des.opacity'), min: 0, max: 100, value: Math.round(g.opacity * 100), suffix: '%',
        onInput: function (v) { g.opacity = v / 100; touch('opacity'); },
      }),
      U.slider({
        label: t('des.blur'), min: 0, max: 48, value: g.blur, suffix: ' px',
        onInput: function (v) { g.blur = v; touch('blur'); },
      }),
      U.slider({
        label: t('des.saturate'), min: 100, max: 250, value: g.saturate, suffix: '%',
        onInput: function (v) { g.saturate = v; touch('sat'); },
      }),
      U.slider({
        label: t('des.radius'), min: 0, max: 40, value: g.radius, suffix: ' px',
        onInput: function (v) { g.radius = v; touch('radius'); },
      }),
      U.slider({
        label: t('des.border'), min: 0, max: 100, value: Math.round(g.borderIntensity * 100), suffix: '%',
        onInput: function (v) { g.borderIntensity = v / 100; touch('border'); },
      }),
      U.slider({
        label: t('des.grain'), min: 0, max: 100, value: Math.round(g.grain * 100), suffix: '%',
        onInput: function (v) { g.grain = v / 100; touch('grain'); },
      }),
      U.field(t('des.shadow'), h('div.ls-seg', ['none', 'soft', 'deep'].map(function (s) {
        return h('button.ls-seg-btn' + (g.shadow === s ? '.is-on' : ''), {
          onclick: function () { g.shadow = s; touch('shadow'); render(host); },
        }, t('shadow.' + s));
      }))),
      U.switchBox({
        label: t('des.realBlur'), hint: t('des.realBlur.hint'), value: g.realBlurOnCards,
        onChange: function (v) { g.realBlurOnCards = v; touch('realblur'); },
      }),
    ]));

    // ── Fondo ─────────────────────────────────────────────────────────────
    var bg = th.background;
    host.appendChild(U.section(t('des.sec.bg'), null, [
      U.field(t('des.bgKind'), h('div.ls-seg', ['mesh', 'gradient', 'solid', 'image'].map(function (k) {
        return h('button.ls-seg-btn' + (bg.kind === k ? '.is-on' : ''), {
          onclick: function () { bg.kind = k; touch('bgkind'); render(host); },
        }, t('bg.' + k));
      }))),
      bg.kind === 'image'
        ? h('div', [
            h('button.ls-btn.ls-btn--block', {
              onclick: function () {
                LS.panels.pickImage(function (id) { bg.assetId = id; touch('bgimg'); render(host); });
              },
            }, bg.assetId ? t('act.edit') : '+ ' + t('des.bgImage')),
            U.slider({
              label: t('des.bgOverlay'), min: 0, max: 90, value: Math.round((bg.overlayOpacity || 0) * 100), suffix: '%',
              onInput: function (v) { bg.overlayOpacity = v / 100; touch('overlay'); },
            }),
          ])
        : h('div', [
            h('div.ls-grid-2', [
              U.colorPicker({ label: t('des.bgFrom'), value: bg.from, onChange: function (v) { bg.from = v; touch('bgfrom'); } }),
              bg.kind !== 'solid'
                ? U.colorPicker({ label: t('des.bgTo'), value: bg.to, onChange: function (v) { bg.to = v; touch('bgto'); } })
                : null,
            ]),
            bg.kind !== 'solid' ? U.slider({
              label: t('des.bgAngle'), min: 0, max: 360, value: bg.angle, suffix: '°',
              onInput: function (v) { bg.angle = v; touch('bgangle'); },
            }) : null,
          ]),
    ]));

    // ── Tipografia ────────────────────────────────────────────────────────
    var ty = th.typography;
    host.appendChild(U.section(t('des.sec.type'), null, [
      U.field(t('des.font'), U.select({
        value: ty.stack,
        options: Object.keys(LS.theme.STACKS).map(function (k) {
          return { value: k, label: LS.theme.STACKS[k].name };
        }),
        onChange: function (v) { ty.stack = v; touch('font'); },
      })),
      U.slider({
        label: t('des.baseSize'), min: 13, max: 20, value: ty.baseSize, suffix: ' px',
        onInput: function (v) { ty.baseSize = v; touch('fs'); },
      }),
      U.slider({
        label: t('des.scale'), min: 105, max: 165, value: Math.round(ty.scale * 100),
        format: function (v) { return (v / 100).toFixed(2); },
        onInput: function (v) { ty.scale = v / 100; touch('scale'); },
      }),
      U.slider({
        label: t('des.tracking'), min: -4, max: 8, value: Math.round(ty.tracking * 100),
        format: function (v) { return (v / 100).toFixed(2) + 'em'; },
        onInput: function (v) { ty.tracking = v / 100; touch('tracking'); },
      }),
      U.slider({
        label: 'Peso de títulos', min: 300, max: 800, step: 50, value: ty.headWeight,
        onInput: function (v) { ty.headWeight = v; touch('weight'); },
      }),
    ]));

    // ── Composicion ───────────────────────────────────────────────────────
    var ly = th.layout;
    host.appendChild(U.section(t('des.sec.layout'), null, [
      U.slider({
        label: t('des.gridMin'), min: 150, max: 400, step: 10, value: ly.gridMin, suffix: ' px',
        onInput: function (v) { ly.gridMin = v; touch('gridmin'); },
      }),
      U.slider({
        label: t('des.gap'), min: 4, max: 48, value: ly.gap, suffix: ' px',
        onInput: function (v) { ly.gap = v; touch('gap'); },
      }),
      U.field(t('des.cardShape'), h('div.ls-seg', ['sharp', 'soft', 'rounded', 'pill'].map(function (s) {
        return h('button.ls-seg-btn' + (ly.cardShape === s ? '.is-on' : ''), {
          onclick: function () { ly.cardShape = s; touch('shape'); render(host); },
        }, t('shape.' + s));
      }))),
      U.field(t('des.aspect'), h('div.ls-seg', Object.keys(LS.theme.RATIOS).map(function (r) {
        return h('button.ls-seg-btn' + (ly.imageAspect === r ? '.is-on' : ''), {
          onclick: function () { ly.imageAspect = r; touch('ratio'); render(host); },
        }, r);
      }))),
      h('div', { style: { display: 'grid', gap: '11px' } }, [
        U.switchBox({ label: t('des.showPrices'), value: ly.showPrices, onChange: function (v) { ly.showPrices = v; touch('showprices'); } }),
        U.switchBox({ label: t('des.showCurve'), value: ly.showCurve, onChange: function (v) { ly.showCurve = v; touch('showcurve'); } }),
      ]),
    ]));

    // ── Movimiento ────────────────────────────────────────────────────────
    var mo = th.motion;
    host.appendChild(U.section(t('des.sec.motion'), null, [
      h('div', { style: { display: 'grid', gap: '11px' } }, [
        U.switchBox({ label: t('des.anim'), value: mo.animations, onChange: function (v) { mo.animations = v; touch('anim'); } }),
        U.switchBox({ label: t('des.lift'), value: mo.hoverLift, onChange: function (v) { mo.hoverLift = v; touch('lift'); } }),
        U.switchBox({ label: t('des.reduced'), value: mo.respectReduced, onChange: function (v) { mo.respectReduced = v; touch('reduced'); } }),
      ]),
    ]));
  }

  function swatchBg(id) {
    var th = LS.theme.preset(id);
    var b = th.background;
    if (b.kind === 'solid') return b.from;
    if (b.kind === 'mesh') {
      return 'radial-gradient(60% 60% at 20% 15%,' + LS.theme.rgba(th.accent, .55) + ',transparent 65%),' +
             'radial-gradient(55% 55% at 85% 25%,' + LS.theme.rgba(th.accent2, .5) + ',transparent 62%),' +
             'linear-gradient(' + b.angle + 'deg,' + b.from + ',' + b.to + ')';
    }
    return 'linear-gradient(' + b.angle + 'deg,' + b.from + ',' + b.to + ')';
  }

  LS.panels = LS.panels || {};
  LS.panels.design = render;
})();
