/* ---------------------------------------------------------------------------
   Liquidstand — renderizador del catalogo.

   Una sola implementacion alimenta las dos salidas. Si hubiera dos, se
   separarian a la tercera semana y el cliente veria una cosa en la vista previa
   y otra en lo que sube a internet.

   La unica diferencia entre modos es ctx.asset():
     site   -> '../assets/img/xxx.webp'  (rutas relativas segun la profundidad)
     single -> 'data:image/webp;base64,…' (todo incrustado)
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var L = function (o, lang) { return LS.model.L(o, lang); };

  /* Textos del catalogo publico. Aparte de los del editor: aqui hablamos al
     comprador mayorista, no al tendero. */
  var STR = {
    es: {
      add: 'Añadir al pedido', inOrder: 'En el pedido ({n})', remove: 'Quitar',
      units: 'uds', unit: 'ud', packs: 'Packs', pack: 'pack', perPack: 'por pack',
      total: 'Total', rrp: 'PVP', cartEmpty: 'Aún no has añadido nada.',
      cartSummary: '{p} packs · {u} unidades', order: 'Tu pedido',
      orderTitle: 'PEDIDO', sendWa: 'Enviar pedido por WhatsApp',
      minPacks: 'Pedido mínimo: {n} packs', minTotal: 'Mínimo: {v}',
      tradeOnly: 'Precios solo para profesionales', enterCode: 'Tengo un código',
      gateTitle: 'Acceso profesional', gateText: 'Introduce el código que te ha dado la tienda para ver los precios de mayorista.',
      gateWrong: 'Código incorrecto', gateGo: 'Ver precios',
      search: 'Buscar prenda o referencia…', showing: '{n} artículos', noResults: 'No hay prendas que coincidan.',
      all: 'Todo', home: 'Inicio', catalogue: 'Catálogo', contact: 'Contacto',
      material: 'Tejido', composition: 'Composición', origin: 'Origen', season: 'Temporada',
      curve: 'Curva de tallas', colours: 'Colores', sizes: 'Tallas',
      'flag.new': 'Novedad', 'flag.sale': 'Oferta', 'flag.top': 'Más vendido',
      'stock.low': 'Últimas unidades', 'stock.out': 'Agotado', 'stock.preorder': 'Bajo pedido',
      wholesale: 'Venta al por mayor', visitUs: 'Visítanos', hours: 'Horario',
      madeWith: 'Catálogo creado con Liquidstand',
    },
    zh: {
      add: '加入订单', inOrder: '已加入（{n}）', remove: '移除',
      units: '件', unit: '件', packs: '包数', pack: '包', perPack: '每包',
      total: '合计', rrp: '建议零售价', cartEmpty: '订单还是空的。',
      cartSummary: '{p} 包 · {u} 件', order: '您的订单',
      orderTitle: '订单', sendWa: '通过 WhatsApp 发送订单',
      minPacks: '最低起订：{n} 包', minTotal: '最低金额：{v}',
      tradeOnly: '价格仅对批发客户开放', enterCode: '我有密码',
      gateTitle: '专业客户入口', gateText: '请输入店家提供的密码以查看批发价。',
      gateWrong: '密码错误', gateGo: '查看价格',
      search: '搜索商品或货号…', showing: '{n} 件商品', noResults: '没有符合条件的商品。',
      all: '全部', home: '首页', catalogue: '产品目录', contact: '联系我们',
      material: '面料', composition: '成分', origin: '产地', season: '季节',
      curve: '尺码配比', colours: '颜色', sizes: '尺码',
      'flag.new': '新款', 'flag.sale': '特价', 'flag.top': '热销',
      'stock.low': '库存不多', 'stock.out': '售罄', 'stock.preorder': '预订',
      wholesale: '批发', visitUs: '到店参观', hours: '营业时间',
      madeWith: '本目录由 Liquidstand 制作',
    },
    en: {
      add: 'Add to order', inOrder: 'In order ({n})', remove: 'Remove',
      units: 'pcs', unit: 'pc', packs: 'Packs', pack: 'pack', perPack: 'per pack',
      total: 'Total', rrp: 'RRP', cartEmpty: 'Nothing added yet.',
      cartSummary: '{p} packs · {u} units', order: 'Your order',
      orderTitle: 'ORDER', sendWa: 'Send order on WhatsApp',
      minPacks: 'Minimum order: {n} packs', minTotal: 'Minimum: {v}',
      tradeOnly: 'Trade prices only', enterCode: 'I have a code',
      gateTitle: 'Trade access', gateText: 'Enter the code the shop gave you to see wholesale prices.',
      gateWrong: 'Wrong code', gateGo: 'Show prices',
      search: 'Search garment or reference…', showing: '{n} items', noResults: 'No garments match.',
      all: 'All', home: 'Home', catalogue: 'Catalogue', contact: 'Contact',
      material: 'Fabric', composition: 'Composition', origin: 'Origin', season: 'Season',
      curve: 'Size curve', colours: 'Colours', sizes: 'Sizes',
      'flag.new': 'New', 'flag.sale': 'Sale', 'flag.top': 'Best seller',
      'stock.low': 'Low stock', 'stock.out': 'Sold out', 'stock.preorder': 'To order',
      wholesale: 'Wholesale', visitUs: 'Visit us', hours: 'Opening hours',
      madeWith: 'Catalogue built with Liquidstand',
    },
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function attr(s) { return esc(s); }

  function T(ctx, k) { return (STR[ctx.lang] || STR.es)[k] || (STR.es[k] || k); }

  function money(v, currency, lang) { return LS.model.money(v, currency, lang); }

  // ── Componentes ─────────────────────────────────────────────────────────

  function header(ctx) {
    var p = ctx.project, s = p.shop;
    var logo = s.logoAssetId ? ctx.asset(s.logoAssetId, 'thumb') : '';
    var cats = p.categories.slice().sort(function (a, b) { return a.order - b.order; });

    var nav = cats.map(function (c) {
      var href = ctx.mode === 'single' ? '#/' : ctx.link.category(c);
      var current = ctx.currentCat === c.id ? ' aria-current="page"' : '';
      var single = ctx.mode === 'single' ? ' data-cat="' + attr(c.id) + '" aria-pressed="false"' : '';
      return '<a href="' + attr(href) + '"' + current + single + '>' + esc(L(c.name, ctx.lang)) + '</a>';
    }).join('');

    var langSwitch = '';
    if (ctx.langs.length > 1) {
      langSwitch = '<nav class="c-lang" aria-label="Idioma">' + ctx.langs.map(function (l) {
        var label = { es: 'ES', zh: '中文', en: 'EN' }[l] || l.toUpperCase();
        var cur = l === ctx.lang ? ' aria-current="true"' : '';
        return ctx.mode === 'single'
          ? '<a href="#" data-lang-btn="' + attr(l) + '"' + cur + '>' + label + '</a>'
          : '<a href="' + attr(ctx.link.self(l)) + '" hreflang="' + attr(LS.seo.HREFLANG[l] || l) + '"' + cur + '>' + label + '</a>';
      }).join('') + '</nav>';
    }

    return '<header class="c-header c-glass c-blur">' +
      '<div class="c-wrap c-header-in">' +
        '<a class="c-logo" href="' + attr(ctx.mode === 'single' ? '#/' : ctx.link.home()) + '">' +
          (logo ? '<img src="' + attr(logo) + '" alt="' + attr(s.name) + '">' : '') +
          '<span class="c-logo-name">' + esc(s.name || 'Catálogo') +
            (s.stand ? '<span class="c-logo-stand">' + esc(s.stand) + '</span>' : '') +
          '</span>' +
        '</a>' +
        (nav ? '<nav class="c-nav" aria-label="' + attr(T(ctx, 'catalogue')) + '">' +
          (ctx.mode === 'single' ? '<a href="#/" data-cat="" aria-pressed="true">' + esc(T(ctx, 'all')) + '</a>' : '') +
          nav + '</nav>' : '') +
        '<div class="c-tools">' +
          langSwitch +
          '<button class="c-icon-btn" id="cTheme" aria-label="Modo claro u oscuro">☾</button>' +
          '<span class="c-cart-wrap">' +
            '<button class="c-icon-btn" id="cCartBtn" aria-label="' + attr(T(ctx, 'order')) + '">🛒' +
              '<span class="c-count" id="cCount" style="display:none"></span>' +
            '</button>' +
          '</span>' +
        '</div>' +
      '</div>' +
    '</header>';
  }

  function footer(ctx) {
    var p = ctx.project, s = p.shop, a = s.address || {};
    var addr = [a.street, s.stand, [a.postalCode, a.city].filter(Boolean).join(' '), a.region]
      .filter(Boolean).map(esc).join('<br>');

    var contact = [];
    if (s.phone) contact.push('<li><a href="tel:' + attr(s.phone.replace(/\s/g, '')) + '">' + esc(s.phone) + '</a></li>');
    if (s.whatsapp) contact.push('<li><a href="https://wa.me/' + attr(String(s.whatsapp).replace(/\D/g, '')) + '" rel="noopener">WhatsApp</a></li>');
    if (s.email) contact.push('<li><a href="mailto:' + attr(s.email) + '">' + esc(s.email) + '</a></li>');
    if (s.instagram) contact.push('<li><a href="https://instagram.com/' + attr(String(s.instagram).replace(/^@/, '')) + '" rel="noopener">Instagram</a></li>');

    var terms = [];
    var b = s.b2b || {};
    if (b.minOrderTotal) terms.push(T(ctx, 'minTotal').replace('{v}', money(b.minOrderTotal, b.currency, ctx.lang)));
    if (b.minOrderPacks) terms.push(T(ctx, 'minPacks').replace('{n}', b.minOrderPacks));
    if (L(b.paymentNotes, ctx.lang)) terms.push(L(b.paymentNotes, ctx.lang));

    return '<footer class="c-footer c-glass c-blur">' +
      '<div class="c-wrap">' +
        '<div class="c-footer-in">' +
          '<div><h3>' + esc(T(ctx, 'visitUs')) + '</h3><p>' + (addr || '') + '</p>' +
            (s.hours ? '<p>' + esc(s.hours) + '</p>' : '') + '</div>' +
          (contact.length ? '<div><h3>' + esc(T(ctx, 'contact')) + '</h3><ul>' + contact.join('') + '</ul></div>' : '') +
          (terms.length ? '<div><h3>' + esc(T(ctx, 'wholesale')) + '</h3>' +
            terms.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : '') +
        '</div>' +
        '<div class="c-colophon">' +
          '<span>© ' + new Date().getFullYear() + ' ' + esc(s.legalName || s.name) +
            (s.cif ? ' · ' + esc(s.cif) : '') + '</span>' +
          (ctx.branding ? '<span>' + esc(T(ctx, 'madeWith')) +
            (ctx.licenceName ? ' · ' + esc(ctx.licenceName) : '') + '</span>' : '') +
        '</div>' +
      '</div>' +
    '</footer>';
  }

  function drawer(ctx) {
    var b = ctx.project.shop.b2b || {};
    return '<div class="c-scrim" id="cScrim"></div>' +
      '<aside class="c-drawer c-glass c-blur" id="cDrawer" aria-label="' + attr(T(ctx, 'order')) + '">' +
        '<div class="c-drawer-head">' +
          '<h2>' + esc(T(ctx, 'order')) + '</h2>' +
          '<button class="c-icon-btn" data-close-drawer aria-label="Cerrar">✕</button>' +
        '</div>' +
        '<div class="c-drawer-body" id="cLines"></div>' +
        '<div class="c-drawer-foot">' +
          '<div class="c-total" id="cTotal"></div>' +
          '<div class="c-moq" id="cMoq"></div>' +
          '<div class="c-moq" id="cSummary" style="margin-bottom:.7rem"></div>' +
          '<button class="c-btn c-btn--wa" id="cWa">' + esc(T(ctx, 'sendWa')) + '</button>' +
        '</div>' +
      '</aside>' +
      '<div class="c-lightbox" id="cLightbox"><img src="" alt=""></div>' +
      (b.pricesHidden ? gate(ctx) : '');
  }

  function gate(ctx) {
    return '<div class="c-gate" id="cGate">' +
      '<form class="c-gate-card c-glass" id="cGateForm">' +
        '<h2>' + esc(T(ctx, 'gateTitle')) + '</h2>' +
        '<p>' + esc(T(ctx, 'gateText')) + '</p>' +
        '<input id="cGateInput" autocomplete="off" spellcheck="false" aria-label="' + attr(T(ctx, 'gateTitle')) + '">' +
        '<div class="c-gate-err" id="cGateErr"></div>' +
        '<button class="c-btn" type="submit">' + esc(T(ctx, 'gateGo')) + '</button>' +
        '<button class="c-btn c-btn--ghost" type="button" data-gate-close style="margin-top:.5rem">Cerrar</button>' +
      '</form>' +
    '</div>';
  }

  function rail(ctx, opts) {
    opts = opts || {};
    var p = ctx.project;
    var cats = p.categories.slice().sort(function (a, b) { return a.order - b.order; });
    var sizes = {};
    LS.model.productsOf(p).forEach(function (prod) {
      var cv = LS.model.curveOf(p, prod);
      if (cv) cv.sizes.forEach(function (s) { sizes[s.size] = true; });
    });

    var catChips = '';
    if (opts.showCats !== false) {
      catChips = '<button class="c-chip" data-cat="" aria-pressed="true">' + esc(T(ctx, 'all')) + '</button>' +
        cats.map(function (c) {
          return '<button class="c-chip" data-cat="' + attr(c.id) + '" aria-pressed="false">' +
            esc(L(c.name, ctx.lang)) + '</button>';
        }).join('');
    }

    var sizeChips = Object.keys(sizes).sort().map(function (s) {
      return '<button class="c-chip" data-size="' + attr(s) + '" aria-pressed="false">' + esc(s) + '</button>';
    }).join('');

    return '<div class="c-rail c-glass c-blur">' +
      catChips +
      (sizeChips ? '<span style="width:1px;height:20px;background:var(--c-edge)"></span>' + sizeChips : '') +
      '<input class="c-search" id="cSearch" type="search" placeholder="' + attr(T(ctx, 'search')) + '" aria-label="' + attr(T(ctx, 'search')) + '">' +
      '<span class="c-rail-count" id="cShown"></span>' +
    '</div>';
  }

  /** Ficha de la rejilla. En modo sitio es HTML estatico: es lo que indexa Google. */
  function card(ctx, prod) {
    var p = ctx.project;
    var b = p.shop.b2b || {};
    var imgs = (prod.images || []);
    var main = imgs[0] ? ctx.asset(imgs[0].assetId, 'thumb') : '';
    var alt2 = imgs[1] ? ctx.asset(imgs[1].assetId, 'thumb') : '';
    var lqip = imgs[0] ? ctx.lqip(imgs[0].assetId) : '';
    var curve = LS.model.curveOf(p, prod);
    var colors = LS.model.colorsOf(p, prod);
    var unit = LS.model.unitPrice(prod);
    var href = ctx.mode === 'single' ? '#/p/' + encodeURIComponent(prod.ref) : ctx.link.product(prod);
    var alt = (prod.images[0] && L(prod.images[0].alt, ctx.lang)) || LS.model.autoAlt(p, prod, ctx.lang);

    var flags = (prod.badges || []).map(function (f) {
      return '<span class="c-flag">' + esc(T(ctx, 'flag.' + f)) + '</span>';
    });
    if (prod.stock && prod.stock !== 'in') {
      flags.push('<span class="c-flag c-flag--muted">' + esc(T(ctx, 'stock.' + prod.stock)) + '</span>');
    }

    var priceHtml;
    if (b.pricesHidden) {
      priceHtml = '<span class="c-locked">🔒 ' + esc(T(ctx, 'tradeOnly')) + '</span>';
    } else if (prod.price.perPack != null) {
      priceHtml = '<span class="c-price">' + esc(money(prod.price.perPack, b.currency, ctx.lang)) + '</span>' +
        (b.showUnit && unit != null ? '<span class="c-price-unit">' + esc(money(unit, b.currency, ctx.lang)) + '/' + esc(T(ctx, 'unit')) + '</span>' : '') +
        (b.showRrp && prod.price.rrp != null ? '<span class="c-price-rrp">' + esc(T(ctx, 'rrp')) + ' ' + esc(money(prod.price.rrp, b.currency, ctx.lang)) + '</span>' : '');
    } else priceHtml = '';

    return '<article class="c-card c-glass" data-p="' + attr(prod.id) + '">' +
      '<a class="c-shot" href="' + attr(href) + '"' +
        (lqip ? ' style="background-image:url(' + attr(lqip) + ')"' : '') + '>' +
        (flags.length ? '<span class="c-flags">' + flags.join('') + '</span>' : '') +
        (main ? '<img src="' + attr(main) + '" alt="' + attr(alt) + '" loading="lazy" decoding="async" width="480" height="640">' : '') +
        (alt2 ? '<img class="c-alt" src="' + attr(alt2) + '" alt="" loading="lazy" decoding="async">' : '') +
      '</a>' +
      '<div class="c-card-body">' +
        (prod.ref ? '<span class="c-ref">' + esc(prod.ref) + '</span>' : '') +
        '<h3 class="c-name"><a href="' + attr(href) + '">' + esc(L(prod.name, ctx.lang)) + '</a></h3>' +
        (curve && ctx.theme.layout.showCurve
          ? '<span class="c-meta">' + esc(LS.model.curveLabel(curve)) + ' · ' + (prod.packUnits || 0) + ' ' + esc(T(ctx, 'units')) + '</span>' : '') +
        (colors.length ? '<span class="c-swatches">' + colors.map(function (c) {
          return '<i class="c-sw" style="background:' + attr(c.hex) + '" title="' + attr(L(c.name, ctx.lang)) + '"></i>';
        }).join('') + '</span>' : '') +
        (ctx.theme.layout.showPrices ? '<div class="c-price-row">' + priceHtml + '</div>' : '') +
        '<button class="c-add" data-add="' + attr(prod.id) + '">' + esc(T(ctx, 'add')) + '</button>' +
      '</div>' +
    '</article>';
  }

  function grid(ctx, products) {
    if (!products.length) {
      return '<p style="color:var(--c-fg-faint);padding:2rem 0">' + esc(T(ctx, 'noResults')) + '</p>';
    }
    return '<div class="c-grid" id="cGrid" data-style="' + attr(ctx.theme.layout.cardStyle || 'below') + '">' +
      products.map(function (p) { return card(ctx, p); }).join('') + '</div>';
  }

  function hero(ctx, title, text) {
    var p = ctx.project, s = p.shop, b = s.b2b || {};
    var pills = [];
    if (s.stand) pills.push('<span class="c-pill">📍 <strong>' + esc(s.stand) + '</strong></span>');
    if (s.address && s.address.city) pills.push('<span class="c-pill">' + esc(s.address.city) + '</span>');
    if (b.minOrderPacks) pills.push('<span class="c-pill">' + esc(T(ctx, 'minPacks').replace('{n}', b.minOrderPacks)) + '</span>');
    if (b.minOrderTotal) pills.push('<span class="c-pill">' + esc(T(ctx, 'minTotal').replace('{v}', money(b.minOrderTotal, b.currency, ctx.lang))) + '</span>');
    if (s.hours) pills.push('<span class="c-pill">🕘 ' + esc(s.hours) + '</span>');

    return '<section class="c-hero c-glass c-blur">' +
      '<h1>' + esc(title) + '</h1>' +
      (text ? '<p>' + esc(text) + '</p>' : '') +
      (pills.length ? '<div class="c-hero-meta">' + pills.join('') + '</div>' : '') +
    '</section>';
  }

  // ── Datos para el script del catalogo ───────────────────────────────────

  function payload(ctx, products) {
    var p = ctx.project;
    var b = p.shop.b2b || {};
    var full = ctx.mode === 'single';

    var list = products.map(function (prod) {
      var curve = LS.model.curveOf(p, prod);
      var imgs = prod.images || [];
      var row = {
        id: prod.id,
        ref: prod.ref,
        name: full ? prod.name : L(prod.name, ctx.lang),
        cats: prod.categoryIds || [],
        sizes: curve ? curve.sizes.map(function (s) { return s.size; }) : [],
        packUnits: prod.packUnits || 0,
        img: imgs[0] ? ctx.asset(imgs[0].assetId, 'thumb') : '',
      };
      if (full) {
        row.description = prod.description;
        row.material = prod.material;
        row.alt = imgs[0] ? imgs[0].alt : null;
        row.origin = prod.origin;
        row.season = prod.season;
        row.curve = curve ? LS.model.curveLabel(curve) : '';
        row.curveSizes = curve ? curve.sizes : [];
        row.colors = LS.model.colorsOf(p, prod).map(function (c) { return c.hex; });
        row.flags = prod.badges || [];
        row.img2 = imgs[1] ? ctx.asset(imgs[1].assetId, 'thumb') : '';
        row.gallery = imgs.map(function (im) { return ctx.asset(im.assetId, ctx.galleryKind || 'full'); });
      }
      return row;
    });

    var data = {
      id: p.meta.id,
      mode: ctx.mode,
      lang: ctx.lang,
      defaultLang: p.shop.langs.default,
      langs: ctx.langs,
      currency: b.currency || 'EUR',
      pricesHidden: !!b.pricesHidden,
      showUnit: !!b.showUnit,
      showRrp: !!b.showRrp,
      whatsapp: p.shop.whatsapp || '',
      shop: { name: p.shop.name, stand: p.shop.stand },
      moq: { packs: b.minOrderPacks || 0, total: b.minOrderTotal || 0 },
      products: list,
      t: STR[ctx.lang] || STR.es,
      cardStyle: ctx.theme.layout.cardStyle || 'below',
      sentFrom: ctx.sentFrom || '',
    };
    if (full) data.i18n = STR;

    if (b.pricesHidden) {
      data.salt = ctx.priceSalt || '';
      data.priceBlob = ctx.priceBlob || '';
    } else {
      var prices = {};
      products.forEach(function (prod) {
        prices[prod.id] = {
          perPack: prod.price.perPack,
          perUnit: LS.model.unitPrice(prod),
          rrp: prod.price.rrp,
        };
      });
      data.prices = prices;
    }
    return data;
  }

  // ── Documento ───────────────────────────────────────────────────────────

  function doc(ctx, opts) {
    var p = ctx.project;
    var head = [];
    head.push('<meta charset="utf-8">');
    head.push('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
    head.push('<title>' + esc(opts.title) + '</title>');
    if (opts.description) head.push('<meta name="description" content="' + attr(opts.description) + '">');
    var kw = L(p.seo.keywords, ctx.lang);
    if (kw) head.push('<meta name="keywords" content="' + attr(kw) + '">');
    head.push('<meta name="generator" content="Liquidstand' + (ctx.watermark ? ' DEMO' : '') + '">');

    if (p.seo.noindexAll || opts.noindex) head.push('<meta name="robots" content="noindex,nofollow">');
    else head.push('<meta name="robots" content="index,follow,max-image-preview:large">');

    if (ctx.mode === 'site') {
      if (opts.canonical) head.push('<link rel="canonical" href="' + attr(opts.canonical) + '">');
      if (opts.alternates) head.push(opts.alternates);
    }

    // Open Graph: es lo que decide si el enlace pegado en WhatsApp se ve bien.
    head.push('<meta property="og:type" content="website">');
    head.push('<meta property="og:site_name" content="' + attr(p.shop.name) + '">');
    head.push('<meta property="og:title" content="' + attr(opts.title) + '">');
    if (opts.description) head.push('<meta property="og:description" content="' + attr(opts.description) + '">');
    if (opts.canonical) head.push('<meta property="og:url" content="' + attr(opts.canonical) + '">');
    head.push('<meta property="og:locale" content="' + attr({ es: 'es_ES', zh: 'zh_CN', en: 'en_GB' }[ctx.lang] || 'es_ES') + '">');
    if (opts.ogImage) {
      head.push('<meta property="og:image" content="' + attr(opts.ogImage) + '">');
      head.push('<meta name="twitter:card" content="summary_large_image">');
    } else {
      head.push('<meta name="twitter:card" content="summary">');
    }

    head.push('<link rel="icon" href="' + attr(ctx.favicon || faviconUri(ctx)) + '">');

    var themeCss = LS.theme.themeToCss(p.theme, { bgUrl: ctx.bgUrl });
    if (ctx.mode === 'single') {
      head.push('<style>' + themeCss + '\n' + LS.EMBED.catalogCss + '</style>');
    } else {
      head.push('<style>' + themeCss + '</style>');
      head.push('<link rel="stylesheet" href="' + attr(ctx.rel + 'assets/css/catalogo.css') + '">');
    }

    (opts.jsonld || []).forEach(function (node) { head.push(LS.seo.ld(node)); });

    var data = 'window.LSDATA=' + JSON.stringify(opts.data).replace(/</g, '\\u003c') + ';';
    var script = ctx.mode === 'single'
      ? '<script>' + data + '</script><script>' + LS.EMBED.catalogJs + '</script>'
      : '<script>' + data + '</script><script src="' + attr(ctx.rel + 'assets/js/catalogo.js') + '" defer></script>';

    return '<!doctype html>\n<html lang="' + attr(LS.seo.HREFLANG[ctx.lang] || ctx.lang) + '"' +
      (p.theme.scheme !== 'auto' ? ' data-theme="' + attr(p.theme.scheme) + '"' : '') + '>\n' +
      '<head>\n' + head.join('\n') + '\n</head>\n' +
      // Las masas de luz solo aportan sobre un fondo generado: encima de una
      // foto de fondo estorban y le comen contraste.
      '<body>\n<div class="c-bg">' +
        (p.theme.background.kind !== 'image' && p.theme.motion.animations ? '<i></i><i></i>' : '') +
      '</div>\n' +
      opts.body +
      (ctx.watermark ? '<div class="c-demo" data-label="Liquidstand · DEMO"></div>' : '') +
      '\n' + script + '\n</body>\n</html>\n';
  }

  /** Favicon generado desde el acento: sin archivo externo y sin peticion. */
  function faviconUri(ctx) {
    var a = ctx.project.theme.accent;
    var letter = esc((ctx.project.shop.name || 'L').trim().charAt(0).toUpperCase());
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
      '<rect width="32" height="32" rx="8" fill="' + a + '"/>' +
      '<text x="16" y="22" text-anchor="middle" font-family="Helvetica,Arial" font-size="17" font-weight="700" fill="' +
      LS.theme.ink(a) + '">' + letter + '</text></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  // ── Paginas ─────────────────────────────────────────────────────────────

  function indexPage(ctx) {
    var p = ctx.project;
    var products = LS.model.productsOf(p);
    var title = L(p.seo.siteTitle, ctx.lang) || p.shop.name;
    var desc = L(p.seo.siteDescription, ctx.lang);
    var jsonld = [LS.seo.shopLd(p, ctx.lang, ctx.baseUrl)];
    if (ctx.mode === 'site') jsonld.push(LS.seo.itemListLd(p, products, ctx.lang, ctx.baseUrl));

    var body = header(ctx) +
      '<main class="c-wrap">' +
        hero(ctx, title, desc) +
        rail(ctx) +
        '<div id="cHome">' + grid(ctx, products) + '</div>' +
        (ctx.mode === 'single' ? '<div id="cView" hidden></div>' : '') +
      '</main>' +
      footer(ctx) + drawer(ctx);

    return doc(ctx, {
      title: title,
      description: desc,
      canonical: ctx.mode === 'site' ? ctx.link.homeAbs(ctx.lang) : '',
      alternates: ctx.mode === 'site' ? LS.seo.alternates(ctx.langs, p.shop.langs.default, function (l) { return ctx.link.homeAbs(l); }) : '',
      ogImage: ctx.ogImage,
      jsonld: jsonld,
      data: payload(ctx, products),
      body: body,
    });
  }

  function categoryPage(ctx, cat) {
    var p = ctx.project;
    var products = LS.model.productsOf(p, cat.id);
    var name = L(cat.name, ctx.lang);
    var title = name + ' · ' + p.shop.name;
    var desc = L(cat.description, ctx.lang) || L(p.seo.siteDescription, ctx.lang);

    ctx.currentCat = cat.id;
    var body = header(ctx) +
      '<main class="c-wrap">' +
        '<nav class="c-crumbs"><a href="' + attr(ctx.link.home()) + '">' + esc(T(ctx, 'home')) + '</a> / ' + esc(name) + '</nav>' +
        hero(ctx, name, L(cat.description, ctx.lang)) +
        rail(ctx, { showCats: false }) +
        grid(ctx, products) +
      '</main>' +
      footer(ctx) + drawer(ctx);
    ctx.currentCat = null;

    return doc(ctx, {
      title: title,
      description: desc,
      canonical: ctx.link.categoryAbs(ctx.lang, cat),
      alternates: LS.seo.alternates(ctx.langs, p.shop.langs.default, function (l) { return ctx.link.categoryAbs(l, cat); }),
      ogImage: ctx.ogImage,
      jsonld: [
        LS.seo.itemListLd(p, products, ctx.lang, ctx.baseUrl),
        LS.seo.breadcrumbLd([
          { name: T(ctx, 'home'), url: ctx.link.homeAbs(ctx.lang) },
          { name: name, url: ctx.link.categoryAbs(ctx.lang, cat) },
        ]),
      ],
      data: payload(ctx, products),
      body: body,
    });
  }

  function productPage(ctx, prod) {
    var p = ctx.project;
    var b = p.shop.b2b || {};
    var cat = LS.model.categoryOf(p, prod);
    var curve = LS.model.curveOf(p, prod);
    var colors = LS.model.colorsOf(p, prod);
    var unit = LS.model.unitPrice(prod);
    var name = L(prod.name, ctx.lang);
    var title = L(prod.seo && prod.seo.title, ctx.lang) || (name + ' · ' + prod.ref + ' · ' + p.shop.name);
    var desc = L(prod.seo && prod.seo.description, ctx.lang) || L(prod.description, ctx.lang) ||
               (name + ' — ' + (cat ? L(cat.name, ctx.lang) + ' · ' : '') + p.shop.name);

    var imgs = prod.images || [];
    var gallery = imgs.map(function (im, i) {
      return '<button data-gal="' + i + '"' + (i === 0 ? ' aria-current="true"' : '') + '>' +
        '<img src="' + attr(ctx.asset(im.assetId, 'thumb')) + '" alt="" loading="lazy"></button>';
    }).join('');

    var specs = [];
    if (L(prod.material, ctx.lang)) specs.push([T(ctx, 'material'), L(prod.material, ctx.lang)]);
    if (prod.origin) specs.push([T(ctx, 'origin'), prod.origin]);
    if (prod.season) specs.push([T(ctx, 'season'), prod.season]);
    if (curve) specs.push([T(ctx, 'curve'), LS.model.curveLabel(curve) + ' · ' + prod.packUnits + ' ' + T(ctx, 'units')]);
    if (colors.length) specs.push([T(ctx, 'colours'), colors.map(function (c) { return L(c.name, ctx.lang); }).join(', ')]);

    var priceBlock;
    if (b.pricesHidden) {
      priceBlock = '<p class="c-locked">🔒 ' + esc(T(ctx, 'tradeOnly')) + '</p>' +
        '<button class="c-btn c-btn--ghost" data-gate>' + esc(T(ctx, 'enterCode')) + '</button>';
    } else {
      priceBlock = '<div class="c-buy-price">' +
        (prod.price.perPack != null ? '<span class="c-price">' + esc(money(prod.price.perPack, b.currency, ctx.lang)) + '</span>' +
          '<span class="c-price-unit">' + esc(T(ctx, 'perPack')) + '</span>' : '') +
        (b.showUnit && unit != null ? '<span class="c-price-unit">' + esc(money(unit, b.currency, ctx.lang)) + '/' + esc(T(ctx, 'unit')) + '</span>' : '') +
        (b.showRrp && prod.price.rrp != null ? '<span class="c-price-rrp">' + esc(T(ctx, 'rrp')) + ' ' + esc(money(prod.price.rrp, b.currency, ctx.lang)) + '</span>' : '') +
      '</div>';
    }

    var alt = (imgs[0] && L(imgs[0].alt, ctx.lang)) || LS.model.autoAlt(p, prod, ctx.lang);

    var body = header(ctx) +
      '<main class="c-wrap">' +
        '<nav class="c-crumbs">' +
          '<a href="' + attr(ctx.link.home()) + '">' + esc(T(ctx, 'home')) + '</a> / ' +
          (cat ? '<a href="' + attr(ctx.link.category(cat)) + '">' + esc(L(cat.name, ctx.lang)) + '</a> / ' : '') +
          esc(name) +
        '</nav>' +
        '<div class="c-detail">' +
          '<div class="c-gallery">' +
            '<div class="c-gallery-main c-glass" data-zoom>' +
              (imgs[0] ? '<img src="' + attr(ctx.asset(imgs[0].assetId, 'full')) + '" alt="' + attr(alt) + '" width="1200" height="1600">' : '') +
            '</div>' +
            (imgs.length > 1 ? '<div class="c-thumbs">' + gallery + '</div>' : '') +
          '</div>' +
          '<div class="c-info c-glass c-blur">' +
            (prod.ref ? '<span class="c-ref">' + esc(prod.ref) + '</span>' : '') +
            '<h1>' + esc(name) + '</h1>' +
            (L(prod.description, ctx.lang) ? '<p class="c-desc">' + esc(L(prod.description, ctx.lang)) + '</p>' : '') +
            (curve ? '<div class="c-curve">' + curve.sizes.map(function (s) {
              return '<span class="c-size">' + esc(s.size) + '<i>×' + esc(s.qty) + '</i></span>';
            }).join('') + '</div>' : '') +
            (specs.length ? '<dl class="c-specs">' + specs.map(function (s) {
              return '<dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd>';
            }).join('') + '</dl>' : '') +
            '<div class="c-buy">' + priceBlock +
              '<div class="c-qty">' +
                '<label>' + esc(T(ctx, 'packs')) + '</label>' +
                '<button data-q="-1" data-id="' + attr(prod.id) + '">−</button>' +
                '<input type="number" min="0" value="0" data-qty="' + attr(prod.id) + '">' +
                '<button data-q="1" data-id="' + attr(prod.id) + '">+</button>' +
              '</div>' +
              '<button class="c-btn" data-add="' + attr(prod.id) + '">' + esc(T(ctx, 'add')) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</main>' +
      footer(ctx) + drawer(ctx);

    return doc(ctx, {
      title: title,
      description: desc,
      noindex: prod.seo && prod.seo.noindex,
      canonical: ctx.link.productAbs(ctx.lang, prod),
      alternates: LS.seo.alternates(ctx.langs, p.shop.langs.default, function (l) { return ctx.link.productAbs(l, prod); }),
      ogImage: imgs[0] ? ctx.absAsset(imgs[0].assetId, 'full') : ctx.ogImage,
      jsonld: [
        LS.seo.productLd(p, prod, ctx.lang, ctx.baseUrl, { hidePrices: b.pricesHidden }),
        LS.seo.breadcrumbLd([
          { name: T(ctx, 'home'), url: ctx.link.homeAbs(ctx.lang) },
        ].concat(cat ? [{ name: L(cat.name, ctx.lang), url: ctx.link.categoryAbs(ctx.lang, cat) }] : [])
         .concat([{ name: name, url: ctx.link.productAbs(ctx.lang, prod) }])),
      ],
      data: payload(ctx, [prod].concat(LS.model.productsOf(p).filter(function (x) { return x.id !== prod.id; }).slice(0, 40))),
      body: body,
    });
  }

  /** Puerta de entrada: reparte por idioma y deja el x-default apuntando bien. */
  function rootRedirect(project, langs) {
    var def = project.shop.langs.default;
    var target = def + '/';
    return '<!doctype html>\n<html lang="' + (LS.seo.HREFLANG[def] || def) + '">\n<head>\n' +
      '<meta charset="utf-8">\n' +
      '<meta http-equiv="refresh" content="0; url=' + target + '">\n' +
      '<link rel="canonical" href="' + target + '">\n' +
      langs.map(function (l) {
        return '<link rel="alternate" hreflang="' + (LS.seo.HREFLANG[l] || l) + '" href="' + l + '/">';
      }).join('\n') + '\n' +
      '<link rel="alternate" hreflang="x-default" href="' + target + '">\n' +
      '<title>' + esc(project.shop.name) + '</title>\n' +
      '<meta name="robots" content="noindex,follow">\n' +
      '</head>\n<body><p><a href="' + target + '">' + esc(project.shop.name) + '</a></p></body>\n</html>\n';
  }

  LS.render = {
    STR: STR,
    esc: esc,
    doc: doc,
    indexPage: indexPage,
    categoryPage: categoryPage,
    productPage: productPage,
    rootRedirect: rootRedirect,
    payload: payload,
    faviconUri: faviconUri,
    catalogCss: function () { return LS.EMBED.catalogCss; },
    catalogJs: function () { return LS.EMBED.catalogJs; },
  };
})();
