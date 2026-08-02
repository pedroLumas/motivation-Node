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
    /* Estilos guardados por el cliente. Una tienda que ya ha afinado su look no
       debería tener que rehacerlo en el siguiente catálogo. */
    var mine = (p.presets || []).map(function (up) {
      return h('button.ls-preset' + (p.theme.preset === up.id ? '.is-on' : ''), {
        onclick: function () {
          p.theme = LS.theme.normalize(JSON.parse(JSON.stringify(up.theme)));
          p.theme.preset = up.id;
          LS.store.touch('theme');
          render(host);
        },
      }, [
        h('span.ls-preset-sw', { style: { background: swatchOf(up.theme) } }),
        h('span.ls-preset-nm', [
          up.name,
          h('span', {
            style: { float: 'right', opacity: '.55' },
            title: t('act.delete'),
            onclick: function (e) {
              e.stopPropagation();
              p.presets = p.presets.filter(function (x) { return x.id !== up.id; });
              LS.store.touch('theme');
              render(host);
            },
          }, '✕'),
        ]),
      ]);
    });

    host.appendChild(U.section(t('des.myPresets'), null, [
      mine.length ? h('div.ls-presets', mine) : h('div.ls-empty', t('des.noPresets')),
      h('button.ls-btn.ls-btn--block', {
        style: { marginTop: '10px' },
        onclick: function () {
          var input = U.input({ placeholder: t('des.presetName') });
          U.modal({
            title: t('des.savePreset'),
            body: U.field(t('des.presetName'), input),
            actions: [
              { label: t('act.cancel') },
              {
                label: t('act.save'), primary: true,
                fn: function () {
                  var name = input.value.trim();
                  if (!name) return false;
                  var id = 'own_' + LS.model.slugify(name) + '_' + Math.random().toString(36).slice(2, 6);
                  p.presets.push({ id: id, name: name, theme: JSON.parse(JSON.stringify(p.theme)) });
                  p.theme.preset = id;
                  LS.store.touch('theme');
                  U.toast(t('des.presetSaved', { name: name }));
                  render(host);
                },
              },
            ],
          });
        },
      }, '+ ' + t('des.savePreset')),
    ]));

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
      U.slider({
        label: t('des.lens'), hint: t('des.lens.hint'),
        min: 0, max: 100, value: Math.round(g.lens * 100), suffix: '%',
        onInput: function (v) { g.lens = v / 100; touch('lens'); },
      }),
      U.slider({
        label: t('des.lensWidth'), min: 0, max: 6, step: 0.5, value: g.lensWidth, suffix: ' px',
        format: function (v) { return Number(v).toFixed(1); },
        onInput: function (v) { g.lensWidth = Number(v); touch('lensw'); },
      }),
      U.slider({
        label: t('des.specular'), hint: t('des.specular.hint'),
        min: 0, max: 100, value: Math.round(g.specular * 100), suffix: '%',
        onInput: function (v) { g.specular = v / 100; touch('specular'); },
      }),
      U.field(t('des.shadow'), h('div.ls-seg', ['none', 'soft', 'deep'].map(function (s) {
        return h('button.ls-seg-btn' + (g.shadow === s ? '.is-on' : ''), {
          onclick: function () { g.shadow = s; touch('shadow'); render(host); },
        }, t('shadow.' + s));
      }))),
      U.switchBox({
        label: t('des.sheen'), hint: t('des.sheen.hint'), value: g.sheen,
        onChange: function (v) { g.sheen = v; touch('sheen'); },
      }),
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
      h('div.ls-grid-2', [
        U.field(t('des.fontHead'), U.select({
          value: ty.headStack || ty.stack,
          options: Object.keys(LS.theme.STACKS).map(function (k) {
            return { value: k, label: LS.theme.STACKS[k].name };
          }),
          onChange: function (v) { ty.headStack = v; touch('fonthead'); },
        })),
        U.field(t('des.fontBody'), U.select({
          value: ty.stack,
          options: Object.keys(LS.theme.STACKS).map(function (k) {
            return { value: k, label: LS.theme.STACKS[k].name };
          }),
          onChange: function (v) { ty.stack = v; touch('font'); },
        })),
      ]),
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
      U.field(t('des.cardStyle'), h('div.ls-seg', ['below', 'overlay', 'minimal'].map(function (cs) {
        return h('button.ls-seg-btn' + ((ly.cardStyle || 'below') === cs ? '.is-on' : ''), {
          onclick: function () { ly.cardStyle = cs; touch('cardstyle'); render(host); },
        }, t('cardstyle.' + cs));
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

    // ── Marca de agua ─────────────────────────────────────────────────────
    var wm = p.watermark;
    host.appendChild(U.section(t('wm.title'), t('wm.sub'), [
      U.switchBox({
        label: t('wm.enabled'), value: wm.enabled,
        onChange: function (v) {
          wm.enabled = v;
          if (v && !wm.text) wm.text = p.shop.name || '';
          LS.store.touch('watermark');
          render(host);
        },
      }),
      wm.enabled ? h('div', { style: { marginTop: '12px' } }, [
        U.field(t('wm.text'), U.input({
          value: wm.text, placeholder: p.shop.name,
          onInput: function (v) { wm.text = v; LS.store.touch('watermark', 'wm.text'); },
        })),
        U.field(t('wm.position'), h('div.ls-seg', ['br', 'bl', 'tr', 'tl', 'center', 'tile'].map(function (pos) {
          return h('button.ls-seg-btn' + (wm.position === pos ? '.is-on' : ''), {
            onclick: function () { wm.position = pos; LS.store.touch('watermark'); render(host); },
          }, t('wm.pos.' + pos));
        }))),
        U.slider({
          label: t('wm.opacity'), min: 5, max: 90, value: Math.round(wm.opacity * 100), suffix: '%',
          onInput: function (v) { wm.opacity = v / 100; LS.store.touch('watermark', 'wm.op'); },
        }),
        U.slider({
          label: t('wm.size'), min: 2, max: 16, value: Math.round(wm.scale * 100),
          format: function (v) { return v + '%'; },
          onInput: function (v) { wm.scale = v / 100; LS.store.touch('watermark', 'wm.scale'); },
        }),
        h('p', { style: { margin: '0', color: 'var(--ls-fg-faint)', fontSize: '12px' } }, t('wm.note')),
      ]) : null,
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

  function swatchBg(id) { return swatchOf(LS.theme.preset(id)); }

  function swatchOf(th) {
    th = LS.theme.normalize(th);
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
