/* ---------------------------------------------------------------------------
   Liquidstand — motor de tema del catalogo.

   themeToCss() es la unica fuente de verdad del aspecto: alimenta a la vez la
   vista previa del editor y el sitio exportado. Si el catalogo se ve bien en el
   panel derecho, se ve exactamente igual en el ZIP que se sube al hosting.

   El CSS del catalogo (catalog/catalog.css) esta escrito a mano y solo lee
   variables. Aqui solo se generan unas 60 lineas de :root. Esa separacion es lo
   que permite ofrecer personalizacion profunda sin que el CSS se vuelva
   inmantenible.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  /* Pilas del sistema. Ninguna descarga fuentes: el editor tiene que arrancar
     sin red. Todas llevan reserva CJK o el catalogo en chino sale en tofu. */
  var CJK = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC"';
  var STACKS = {
    system:   { name: 'Sistema',   head: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, ' + CJK + ', sans-serif' },
    grotesk:  { name: 'Grotesca',  head: '"Helvetica Neue", Helvetica, Arial, "Arial Nova", ' + CJK + ', sans-serif' },
    serif:    { name: 'Serif',     head: 'Georgia, "Times New Roman", "Songti SC", "SimSun", ' + CJK + ', serif' },
    didone:   { name: 'Editorial', head: '"Didot", "Bodoni MT", "Playfair Display", Georgia, "Songti SC", ' + CJK + ', serif' },
    rounded:  { name: 'Redondeada',head: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Avenir, ' + CJK + ', sans-serif' },
    mono:     { name: 'Técnica',   head: 'ui-monospace, "SF Mono", Menlo, Consolas, ' + CJK + ', monospace' },
  };

  var SHAPES = { sharp: 0, soft: 8, rounded: 18, pill: 34 };
  var RATIOS = { '3/4': '3 / 4', '2/3': '2 / 3', '1/1': '1 / 1', '4/5': '4 / 5', '9/16': '9 / 16' };

  function hex2rgb(hex) {
    var h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgba(hex, a) {
    var c = hex2rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  /** Luminancia relativa; decide si sobre el acento va texto blanco o negro. */
  function luma(hex) {
    var c = hex2rgb(hex).map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    var l1 = luma(a), l2 = luma(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  /**
   * Color del texto sobre un fondo de acento.
   * Se elige midiendo el contraste real de las dos opciones, no con un umbral
   * de luminancia: con un umbral fijo, acentos medios como el rosa #d4467d o el
   * oro #b58b3c se quedaban en 4.2:1 en blanco cuando en negro daban casi 5:1 y
   * 6,7:1. El boton de «Añadir al pedido» es el que mas se pulsa del catalogo.
   */
  function ink(hex) {
    var soft = '#12131a', light = '#ffffff';
    var best = contrast(hex, soft) >= contrast(hex, light) ? soft : light;
    if (contrast(hex, best) >= 4.5) return best;
    // El gris muy oscuro es mas agradable que el negro puro, pero si no llega al
    // 4.5:1 que exige la norma manda la legibilidad: acentos medios como el rosa
    // #d4467d se quedan en 4,38 contra #12131a y llegan a 4,95 contra negro.
    return contrast(hex, '#000000') >= contrast(hex, light) ? '#000000' : light;
  }

  /** Mejor contraste alcanzable sobre un acento; alimenta el aviso del panel Diseño. */
  function inkContrast(hex) {
    return Math.max(contrast(hex, ink(hex)), contrast(hex, '#ffffff'), contrast(hex, '#000000'));
  }

  function mix(a, b, t) {
    var x = hex2rgb(a), y = hex2rgb(b);
    var r = function (i) { return Math.round(x[i] + (y[i] - x[i]) * t); };
    return '#' + [r(0), r(1), r(2)].map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
  }

  var PRESETS = {
    'rosa-milano': {
      label: 'Rosa Milano',
      accent: '#d4467d', accent2: '#ffb3c9',
      glass: { tint: '#ffffff', opacity: 0.62, blur: 18, saturate: 165, radius: 18, borderIntensity: 0.7, shadow: 'soft', grain: 0.3, realBlurOnCards: false, lens: 0.55, specular: 0.5, sheen: true },
      background: { kind: 'mesh', from: '#ffe3ee', to: '#fff7f2', angle: 150, overlayOpacity: 0 },
      typography: { stack: 'didone', baseSize: 16, scale: 1.28, tracking: -0.01, headWeight: 600 },
      scheme: 'light',
    },
    'cristal-nocturno': {
      label: 'Cristal Nocturno',
      accent: '#7c8cff', accent2: '#54e0d0',
      glass: { tint: '#9fb4ff', opacity: 0.1, blur: 26, saturate: 180, radius: 20, borderIntensity: 0.85, shadow: 'deep', grain: 0.36, realBlurOnCards: false, lens: 0.95, specular: 0.85, sheen: true },
      background: { kind: 'mesh', from: '#0b1024', to: '#161b3a', angle: 160, overlayOpacity: 0 },
      typography: { stack: 'grotesk', baseSize: 16, scale: 1.25, tracking: -0.015, headWeight: 650 },
      scheme: 'dark',
    },
    'minimal-blanco': {
      label: 'Minimal Blanco',
      accent: '#111318', accent2: '#8a8f9c',
      glass: { tint: '#ffffff', opacity: 0.78, blur: 10, saturate: 120, radius: 4, borderIntensity: 0.35, shadow: 'soft', grain: 0.12, realBlurOnCards: false, lens: 0.2, specular: 0.25, sheen: false },
      background: { kind: 'solid', from: '#f6f6f4', to: '#ffffff', angle: 180, overlayOpacity: 0 },
      typography: { stack: 'grotesk', baseSize: 15, scale: 1.2, tracking: 0.01, headWeight: 600 },
      scheme: 'light',
    },
    'denim': {
      label: 'Denim',
      accent: '#3d6ea8', accent2: '#e8c37a',
      glass: { tint: '#dfe9f5', opacity: 0.55, blur: 16, saturate: 150, radius: 12, borderIntensity: 0.6, shadow: 'soft', grain: 0.42, realBlurOnCards: false, lens: 0.6, specular: 0.5, sheen: true },
      background: { kind: 'gradient', from: '#dfe7f1', to: '#b9c9de', angle: 165, overlayOpacity: 0 },
      typography: { stack: 'system', baseSize: 16, scale: 1.22, tracking: 0, headWeight: 640 },
      scheme: 'light',
    },
    'oro-boutique': {
      label: 'Oro Boutique',
      accent: '#b58b3c', accent2: '#e8d7b0',
      glass: { tint: '#f6ecd8', opacity: 0.24, blur: 22, saturate: 155, radius: 2, borderIntensity: 0.75, shadow: 'deep', grain: 0.3, realBlurOnCards: false, lens: 0.85, specular: 0.7, sheen: true },
      background: { kind: 'gradient', from: '#141210', to: '#2c2419', angle: 155, overlayOpacity: 0 },
      typography: { stack: 'didone', baseSize: 16, scale: 1.35, tracking: 0.03, headWeight: 500 },
      scheme: 'dark',
    },
    'verde-salvia': {
      label: 'Verde Salvia',
      accent: '#5d7f66', accent2: '#d9c9a8',
      glass: { tint: '#ffffff', opacity: 0.6, blur: 14, saturate: 140, radius: 22, borderIntensity: 0.55, shadow: 'soft', grain: 0.26, realBlurOnCards: false, lens: 0.45, specular: 0.45, sheen: true },
      background: { kind: 'mesh', from: '#e6ede4', to: '#f8f5ee', angle: 140, overlayOpacity: 0 },
      typography: { stack: 'rounded', baseSize: 16, scale: 1.24, tracking: -0.005, headWeight: 620 },
      scheme: 'light',
    },
    'neon-street': {
      label: 'Neón Street',
      accent: '#c6ff3d', accent2: '#ff3dcb',
      glass: { tint: '#9dff5a', opacity: 0.09, blur: 24, saturate: 200, radius: 26, borderIntensity: 1, shadow: 'deep', grain: 0.5, realBlurOnCards: false, lens: 1, specular: 1, sheen: true },
      background: { kind: 'mesh', from: '#0a0f0a', to: '#141a2b', angle: 200, overlayOpacity: 0 },
      typography: { stack: 'mono', baseSize: 15, scale: 1.3, tracking: 0.02, headWeight: 700 },
      scheme: 'dark',
    },
    'terracota': {
      label: 'Terracota',
      accent: '#b4553a', accent2: '#e0a07c',
      glass: { tint: '#fff4ec', opacity: 0.58, blur: 15, saturate: 150, radius: 14, borderIntensity: 0.6, shadow: 'soft', grain: 0.34, realBlurOnCards: false, lens: 0.5, specular: 0.45, sheen: true },
      background: { kind: 'gradient', from: '#f7e6da', to: '#eccdb8', angle: 160, overlayOpacity: 0 },
      typography: { stack: 'serif', baseSize: 16, scale: 1.26, tracking: 0, headWeight: 600 },
      scheme: 'light',
    },
  };

  function defaults() {
    return preset('rosa-milano');
  }

  /* Valores de cristal que comparten todos los presets. Viven aparte para que
     añadir un control nuevo no obligue a tocar los ocho a mano ni deje a los
     antiguos sin la propiedad. */
  var GLASS_DEFAULTS = {
    tint: '#ffffff', opacity: 0.6, blur: 18, saturate: 160,
    radius: 16, borderIntensity: 0.7, shadow: 'soft', grain: 0.3,
    realBlurOnCards: false,
    lens: 0.7,        // intensidad del canto refractante
    lensWidth: 1.5,   // px de anillo
    specular: 0.55,   // intensidad del reflejo
    sheen: true,      // barrido al pasar el ratón
  };

  function preset(id) {
    var p = PRESETS[id] || PRESETS['rosa-milano'];
    return {
      preset: PRESETS[id] ? id : 'rosa-milano',
      scheme: p.scheme,
      accent: p.accent,
      accent2: p.accent2,
      glass: Object.assign({}, GLASS_DEFAULTS, p.glass),
      background: Object.assign({ assetId: null }, p.background),
      typography: Object.assign({ headStack: p.typography.stack }, p.typography),
      layout: {
        gridMin: 260, gap: 20, cardShape: 'rounded', imageAspect: '3/4',
        cardStyle: 'below', showPrices: true, showCurve: true,
      },
      motion: { animations: true, hoverLift: true, respectReduced: true },
    };
  }

  /**
   * Adapta un color de fondo al esquema activo conservando el tono.
   *
   * Sin esto, un preset claro (Rosa Milano) en modo oscuro se queda con el
   * fondo rosa palido mientras el texto se vuelve blanco: ilegible. Y al reves,
   * un preset oscuro (Cristal Nocturno) al pulsar el interruptor de modo claro
   * se queda negro con texto negro. Como el interruptor esta en la cabecera de
   * todos los catalogos y medio mundo lleva el movil en oscuro, las dos
   * direcciones tienen que funcionar.
   */
  function adaptBg(hex, dark) {
    var l = luma(hex);
    if (dark && l > 0.25) return mix(hex, '#0a0c14', 0.88);
    if (!dark && l < 0.30) return mix(hex, '#ffffff', 0.88);
    return hex;
  }

  /** Paletas base. El usuario controla acento y tinte; esto sostiene el resto. */
  function palette(dark, theme) {
    var acc = theme.accent;
    var base = adaptBg(theme.background.from, dark);
    if (dark) {
      return {
        bg: theme.background.kind === 'solid' ? base : mix(base, '#000000', 0.15),
        fg: '#f2f3f8',
        fgDim: 'rgba(242,243,248,.72)',
        fgFaint: 'rgba(242,243,248,.48)',
        edge: 'rgba(255,255,255,' + (0.10 + 0.16 * theme.glass.borderIntensity).toFixed(3) + ')',
        spec: 'rgba(255,255,255,' + (0.18 + 0.32 * theme.glass.borderIntensity).toFixed(3) + ')',
        specLow: 'rgba(255,255,255,.05)',
        sh1: '0 1px 2px rgba(0,0,0,.5)',
        shSoft: '0 10px 30px -12px rgba(0,0,0,.7)',
        shDeep: '0 28px 70px -22px rgba(0,0,0,.85)',
        onGlass: '#f2f3f8',
        accSoft: rgba(acc, 0.22),
      };
    }
    return {
      bg: theme.background.kind === 'solid' ? base : mix(base, '#ffffff', 0.1),
      fg: '#15171d',
      fgDim: 'rgba(21,23,29,.68)',
      fgFaint: 'rgba(21,23,29,.45)',
      edge: 'rgba(255,255,255,' + (0.35 + 0.5 * theme.glass.borderIntensity).toFixed(3) + ')',
      spec: 'rgba(255,255,255,' + (0.5 + 0.45 * theme.glass.borderIntensity).toFixed(3) + ')',
      specLow: 'rgba(255,255,255,.28)',
      sh1: '0 1px 2px rgba(24,20,30,.10)',
      shSoft: '0 10px 30px -14px rgba(24,20,30,.32)',
      shDeep: '0 26px 60px -20px rgba(24,20,30,.42)',
      onGlass: '#15171d',
      accSoft: rgba(acc, 0.14),
    };
  }

  function backgroundCss(theme, dark, bgUrl) {
    var b = theme.background;
    var from = adaptBg(b.from, dark), to = adaptBg(b.to, dark);
    if (b.kind === 'image' && bgUrl) {
      // En oscuro la foto de fondo necesita mas velo, o el texto claro no se lee.
      var veil = Math.min(0.85, (b.overlayOpacity || 0) + (dark ? 0.35 : 0));
      return 'linear-gradient(rgba(0,0,0,' + veil + '),rgba(0,0,0,' + veil +
        ')), url("' + bgUrl + '") center/cover no-repeat fixed';
    }
    if (b.kind === 'solid') return from;
    if (b.kind === 'gradient') return 'linear-gradient(' + (b.angle || 160) + 'deg,' + from + ',' + to + ')';
    // Malla: varios radiales sobre una base. Da profundidad para que el cristal
    // tenga algo que refractar, que es de donde sale el efecto.
    var a1 = rgba(theme.accent, dark ? 0.34 : 0.28);
    var a2 = rgba(theme.accent2, dark ? 0.3 : 0.26);
    return [
      'radial-gradient(58% 48% at 12% 8%,' + a1 + ',transparent 62%)',
      'radial-gradient(52% 46% at 88% 18%,' + a2 + ',transparent 60%)',
      'radial-gradient(64% 54% at 52% 96%,' + rgba(to, dark ? 0.5 : 0.72) + ',transparent 64%)',
      'linear-gradient(' + (b.angle || 160) + 'deg,' + from + ',' + to + ')',
    ].join(',');
  }

  /**
   * Adapta el cristal al esquema. Mismo problema que el fondo: un tinte blanco
   * al 62 % (Rosa Milano) sobre modo oscuro da una tarjeta casi blanca con el
   * texto tambien blanco. En oscuro, el cristal creible es blanco a MUY poca
   * opacidad sobre un fondo oscuro; en claro es justo al reves.
   */
  function adaptGlass(tint, opacity, dark) {
    var l = luma(tint);
    if (dark && l > 0.45) return { tint: tint, alpha: Math.min(opacity, 0.13) };
    if (!dark && l <= 0.45) return { tint: mix(tint, '#ffffff', 0.75), alpha: Math.max(opacity, 0.5) };
    return { tint: tint, alpha: opacity };
  }

  /** Bloque de variables para un esquema concreto. */
  function vars(theme, dark, bgUrl) {
    var pal = palette(dark, theme);
    var g = theme.glass;
    var gl = adaptGlass(g.tint, g.opacity, dark);
    var shadow = g.shadow === 'none' ? 'none' : (g.shadow === 'deep' ? pal.shDeep : pal.shSoft);
    var radius = Number(g.radius) || 0;
    var cardR = SHAPES[theme.layout.cardShape] != null ? SHAPES[theme.layout.cardShape] : radius;

    return [
      '--c-accent:' + theme.accent,
      '--c-accent-ink:' + ink(theme.accent),
      '--c-accent-2:' + theme.accent2,
      '--c-accent-soft:' + pal.accSoft,
      '--c-bg:' + pal.bg,
      '--c-bg-image:' + backgroundCss(theme, dark, bgUrl),
      '--c-fg:' + pal.fg,
      '--c-fg-dim:' + pal.fgDim,
      '--c-fg-faint:' + pal.fgFaint,
      '--c-glass:' + rgba(gl.tint, gl.alpha),
      '--c-glass-2:' + rgba(gl.tint, Math.min(1, gl.alpha * 1.35)),
      '--c-glass-thin:' + rgba(gl.tint, gl.alpha * 0.55),
      '--c-blur:' + g.blur + 'px',
      '--c-sat:' + g.saturate + '%',
      '--c-edge:' + pal.edge,
      '--c-spec:' + pal.spec,
      '--c-spec-low:' + pal.specLow,
      '--c-shadow:' + shadow,
      '--c-shadow-1:' + pal.sh1,
      '--c-grain-op:' + g.grain,
      '--c-radius:' + radius + 'px',
      '--c-card-radius:' + cardR + 'px',
      '--c-on-glass:' + pal.onGlass,
      '--c-lens:' + g.lens,
      '--c-lens-w:' + g.lensWidth + 'px',
      // En oscuro el reflejo necesita algo más de cuerpo o no se ve.
      '--c-specular:' + Math.min(1, g.specular * (dark ? 1.15 : 1)),
    ].join(';');
  }

  /**
   * Genera el CSS del tema.
   * @param {object} theme
   * @param {object} [opts] - { bgUrl, scope } scope permite acotar a un selector
   *                          cuando el tema se inyecta fuera de un documento propio.
   */
  function themeToCss(theme, opts) {
    opts = opts || {};
    var t = normalize(theme);
    var stack = (STACKS[t.typography.stack] || STACKS.system).head;
    // Titulares con pila propia: poder combinar una serif editorial con una
    // grotesca de texto es la diferencia entre «plantilla» y «marca».
    var headStack = (STACKS[t.typography.headStack] || STACKS[t.typography.stack] || STACKS.system).head;
    var root = opts.scope || ':root';

    var common = [
      '--c-font:' + stack,
      '--c-font-head:' + headStack,
      '--c-fs:' + t.typography.baseSize + 'px',
      '--c-scale:' + t.typography.scale,
      '--c-tracking:' + t.typography.tracking + 'em',
      '--c-head-weight:' + t.typography.headWeight,
      '--c-grid-min:' + t.layout.gridMin + 'px',
      '--c-gap:' + t.layout.gap + 'px',
      '--c-ratio:' + (RATIOS[t.layout.imageAspect] || '3 / 4'),
      '--c-motion:' + (t.motion.animations ? '1' : '0'),
      '--c-dur:' + (t.motion.animations ? '320ms' : '0ms'),
      '--c-lift:' + (t.motion.hoverLift && t.motion.animations ? '-4px' : '0px'),
    ].join(';');

    var out = [];
    var light = vars(t, false, opts.bgUrl);
    var dark = vars(t, true, opts.bgUrl);

    if (t.scheme === 'light') {
      out.push(root + '{color-scheme:light;' + common + ';' + light + '}');
    } else if (t.scheme === 'dark') {
      out.push(root + '{color-scheme:dark;' + common + ';' + dark + '}');
    } else {
      out.push(root + '{color-scheme:light dark;' + common + ';' + light + '}');
      out.push('@media (prefers-color-scheme:dark){' + root + '{' + dark + '}}');
    }
    // El interruptor manual del catalogo tiene que ganar a la consulta de medios.
    out.push('[data-theme="light"]{color-scheme:light;' + light + '}');
    out.push('[data-theme="dark"]{color-scheme:dark;' + dark + '}');

    if (!t.glass.realBlurOnCards) out.push('.c-card{--c-card-blur:0px}');

    /* El barrido solo se emite si el tema lo pide. Va restringido a punteros
       finos: en táctil el «hover» se queda pegado tras el toque y la tarjeta se
       queda con el brillo encendida. */
    if (t.glass.sheen && t.motion.animations) {
      out.push('@media (hover:hover) and (pointer:fine){' +
        '.c-card:hover::before{animation:cSheen 900ms cubic-bezier(.3,.7,.2,1)}}');
    }
    if (!t.motion.animations) {
      out.push('.c-card,.c-btn{transition:none!important}');
      out.push('.c-bg i{animation:none!important}');
    }
    if (t.motion.respectReduced) {
      out.push('@media (prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;transition-duration:.01ms!important}' +
        '.c-bg i{animation:none!important}}');
    }
    return out.join('\n');
  }

  /** Rellena huecos: un tema de una version anterior no debe romper el render. */
  function normalize(theme) {
    var d = defaults();
    var t = Object.assign({}, d, theme || {});
    t.glass = Object.assign({}, d.glass, theme && theme.glass);
    t.background = Object.assign({}, d.background, theme && theme.background);
    t.typography = Object.assign({}, d.typography, theme && theme.typography);
    t.layout = Object.assign({}, d.layout, theme && theme.layout);
    t.motion = Object.assign({}, d.motion, theme && theme.motion);
    return t;
  }

  LS.theme = {
    PRESETS: PRESETS,
    STACKS: STACKS,
    SHAPES: SHAPES,
    RATIOS: RATIOS,
    defaults: defaults,
    preset: preset,
    themeToCss: themeToCss,
    normalize: normalize,
    hex2rgb: hex2rgb,
    rgba: rgba,
    mix: mix,
    ink: ink,
    luma: luma,
    contrast: contrast,
    inkContrast: inkContrast,

    /** Muestra en miniatura para los botones de preset. */
    swatchCss: function (id) {
      var p = PRESETS[id];
      if (!p) return '';
      return 'background:' + backgroundCss(preset(id), p.scheme === 'dark', null);
    },
  };
})();
