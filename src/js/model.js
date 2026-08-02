/* ---------------------------------------------------------------------------
   Liquidstand — esquema del proyecto, valores por defecto y catalogo de demo.

   Regla que sostiene todo lo demas: el proyecto NUNCA contiene pixeles, solo
   identificadores de imagen. Los bytes viven en IndexedDB. Asi el JSON del
   proyecto se mide en kilobytes aunque el catalogo tenga 200 prendas.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  var SCHEMA = 1;

  function uid(prefix) {
    return (prefix || 'i') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  /* Transliteracion a ASCII. Las rutas del sitio exportado tienen que ser ASCII
     puro: evita URLs con porcentajes en el sitemap y hace que el hreflang de
     los tres idiomas se calcule con la misma cadena. */
  var TRANSLIT = {
    'á':'a','à':'a','ä':'a','â':'a','ã':'a','å':'a','é':'e','è':'e','ë':'e','ê':'e',
    'í':'i','ì':'i','ï':'i','î':'i','ó':'o','ò':'o','ö':'o','ô':'o','õ':'o',
    'ú':'u','ù':'u','ü':'u','û':'u','ñ':'n','ç':'c','ý':'y','ÿ':'y','œ':'oe','æ':'ae','ß':'ss',
  };

  function slugify(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[À-ɏ]/g, function (c) { return TRANSLIT[c] || c; })
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  /**
   * Un unico slug por producto, compartido por los tres idiomas y con la
   * referencia al final. Un nombre solo en chino se queda sin slug al pasar por
   * slugify, de ahi la reserva a la referencia: si no, todos los productos
   * chinos colisionarian en la misma ruta.
   */
  function productSlug(p) {
    var base = slugify(p.name && (p.name.es || p.name.en || '')) || 'ref';
    return base + '-' + slugify(p.ref || p.id);
  }

  /** Texto localizado con reserva en cascada; nunca devuelve indefinido. */
  function L(obj, lang, fallback) {
    if (obj == null) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj[fallback || 'es'] || obj.es || obj.en || obj.zh || '';
  }

  function ml(es, zh, en) { return { es: es || '', zh: zh || '', en: en || '' }; }

  function money(v, currency, lang) {
    if (v == null || v === '' || isNaN(v)) return '';
    var loc = { es: 'es-ES', zh: 'zh-CN', en: 'en-GB' }[lang] || 'es-ES';
    try {
      return new Intl.NumberFormat(loc, {
        style: 'currency', currency: currency || 'EUR', minimumFractionDigits: 2,
      }).format(Number(v));
    } catch (e) {
      return Number(v).toFixed(2) + ' ' + (currency || 'EUR');
    }
  }

  function bytes(n) {
    if (!n) return '0 kB';
    var u = ['B', 'kB', 'MB', 'GB'], i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (i === 0 ? n : n.toFixed(n < 10 ? 1 : 0)) + ' ' + u[i];
  }

  // ── Fabricas ────────────────────────────────────────────────────────────

  function newProduct(over) {
    var p = {
      id: uid('p'),
      ref: '',
      slug: '',
      order: 0,
      active: true,
      featured: false,
      categoryIds: [],
      name: ml(), description: ml(), material: ml(), care: ml(),
      gender: 'women',
      season: '',
      origin: '',
      sizeCurveId: null,
      packUnits: 8,
      colorIds: [],
      price: { perPack: null, perUnit: null, rrp: null },
      moq: { packs: 1 },
      stock: 'in',
      images: [],
      badges: [],
      seo: { title: ml(), description: ml(), noindex: false },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    return Object.assign(p, over || {});
  }

  function newCategory(over) {
    return Object.assign({
      id: uid('c'), slug: '', order: 0,
      name: ml(), description: ml(),
      gender: 'women', coverAssetId: null,
    }, over || {});
  }

  function newCurve(over) {
    return Object.assign({ id: uid('cv'), label: '', sizes: [], totalUnits: 0 }, over || {});
  }

  function curveTotal(curve) {
    return (curve.sizes || []).reduce(function (n, s) { return n + (Number(s.qty) || 0); }, 0);
  }

  function curveLabel(curve) {
    if (!curve || !curve.sizes || !curve.sizes.length) return '';
    var qtys = curve.sizes.map(function (s) { return Number(s.qty) || 0; });
    var same = qtys.every(function (q) { return q === qtys[0]; });
    var names = curve.sizes.map(function (s) { return s.size; }).join('-');
    return same ? names + ' ×' + qtys[0] : curve.sizes.map(function (s) { return s.size + '×' + s.qty; }).join(' ');
  }

  function defaults() {
    return {
      app: 'liquidstand',
      schemaVersion: SCHEMA,
      meta: { id: uid('prj'), name: 'Mi catálogo', createdAt: Date.now(), updatedAt: Date.now() },
      shop: {
        name: '', legalName: '', cif: '', logoAssetId: null, stand: '',
        address: { street: '', city: '', postalCode: '', region: '', country: 'ES' },
        geo: { lat: null, lng: null },
        phone: '', whatsapp: '', email: '', website: '', instagram: '',
        hours: '',
        langs: { default: 'es', enabled: ['es'] },
        b2b: {
          currency: 'EUR', vatIncluded: false,
          minOrderTotal: null, minOrderPacks: null,
          pricesHidden: false, accessCodeHash: '', accessCodePlain: '',
          showRrp: true, showUnit: true,
          paymentNotes: ml(),
        },
      },
      theme: LS.theme ? LS.theme.defaults() : {},
      seo: {
        baseUrl: '',
        siteTitle: ml(), siteDescription: ml(), keywords: ml(),
        ogAssetId: null, robotsAllow: true, noindexAll: false,
      },
      /* Marca de agua para las fotos exportadas. Se aplica al exportar, nunca
         al guardar: quemarla en el original sería irreversible. */
      watermark: {
        enabled: false, text: '', opacity: 0.3,
        position: 'br', scale: 0.06,
      },
      /* Estilos guardados por el propio cliente. */
      presets: [],
      categories: [],
      sizeCurves: [],
      colors: [],
      products: [],
      assets: [],
    };
  }

  // ── Migraciones ─────────────────────────────────────────────────────────

  var MIGRATIONS = {
    // 1 -> 2 ira aqui. Cada paso muta el proyecto en el sitio y sube schemaVersion.
  };

  function migrate(p) {
    if (!p || p.app !== 'liquidstand') throw new Error('not-liquidstand');
    if (p.schemaVersion > SCHEMA) throw new Error('newer-version');
    while (p.schemaVersion < SCHEMA) {
      var step = MIGRATIONS[p.schemaVersion];
      if (!step) { p.schemaVersion = SCHEMA; break; }
      step(p);
      p.schemaVersion++;
    }
    // Rellena huecos que hayan podido aparecer entre versiones.
    var base = defaults();
    p.shop = Object.assign({}, base.shop, p.shop);
    p.shop.b2b = Object.assign({}, base.shop.b2b, p.shop.b2b);
    p.shop.address = Object.assign({}, base.shop.address, p.shop.address);
    p.shop.langs = Object.assign({}, base.shop.langs, p.shop.langs);
    p.seo = Object.assign({}, base.seo, p.seo);
    p.watermark = Object.assign({}, base.watermark, p.watermark);
    p.theme = Object.assign({}, base.theme, p.theme);
    p.assets = p.assets || [];
    p.colors = p.colors || [];
    p.sizeCurves = p.sizeCurves || [];
    p.presets = p.presets || [];
    return p;
  }

  // ── Ilustraciones de demo ───────────────────────────────────────────────

  /* La app tiene que verse espectacular en el primer segundo: en una nave no
     hay tiempo de subir fotos antes de que el tendero se aburra. Estas siluetas
     son SVG generados en el momento, sin ningun archivo externo. */
  /* Cada prenda tiene que distinguirse de un vistazo: si el vestido, el jersey y
     la camisa salen igual, la demo parece rota en vez de parecer un catalogo.
     `body` es la silueta rellena; `detail` son las costuras que se dibujan
     encima solo con linea (cuello, cartera, canesu). */
  var SILHOUETTES = {
    dress: {
      body: 'M44 16 L60 23 L76 16 L93 27 L85 45 L74 41 L74 57 L91 141 L29 141 L46 57 L46 41 L35 45 L27 27 Z',
      detail: 'M46 57 L74 57',
    },
    top: {
      body: 'M44 18 L60 25 L76 18 L94 29 L86 47 L77 43 L77 80 L43 80 L43 43 L34 47 L26 29 Z',
      detail: 'M50 22 Q60 32 70 22',
    },
    pants: {
      body: 'M39 16 L81 16 L85 41 L79 142 L63 142 L60 68 L57 142 L41 142 L35 41 Z',
      detail: 'M39 27 L81 27 M60 68 L60 30',
    },
    coat: {
      body: 'M43 14 L60 31 L77 14 L97 27 L89 49 L79 45 L79 118 L41 118 L41 45 L31 49 L23 27 Z',
      detail: 'M60 31 L60 118 M43 14 L57 34 M77 14 L63 34',
    },
    knit: {
      body: 'M41 17 L60 24 L79 17 L99 31 L92 54 L81 49 L81 99 L39 99 L39 49 L28 54 L21 31 Z',
      detail: 'M39 90 L81 90 M50 21 Q60 30 70 21',
    },
    shirt: {
      body: 'M45 15 L54 20 L60 31 L66 20 L75 15 L93 26 L86 45 L78 42 L78 94 L42 94 L42 42 L34 45 L27 26 Z',
      detail: 'M60 31 L60 94 M45 15 L57 27 M75 15 L63 27',
    },
  };

  /**
   * Genera una ilustracion de producto como SVG. Se pasa por el mismo canal de
   * ingesta que una foto real, asi que el modo demo ejercita el pipeline
   * completo en vez de un atajo.
   */
  function demoArt(kind, from, to, label) {
    var s = SILHOUETTES[kind] || SILHOUETTES.top;
    var gid = 'g' + Math.random().toString(36).slice(2, 7);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 120 160">' +
      '<defs>' +
        '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="' + from + '"/><stop offset="1" stop-color="' + to + '"/>' +
        '</linearGradient>' +
        '<radialGradient id="' + gid + 'v" cx=".5" cy=".34" r=".78">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".34"/>' +
          '<stop offset="1" stop-color="#000" stop-opacity=".22"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<rect width="120" height="160" fill="url(#' + gid + ')"/>' +
      '<rect width="120" height="160" fill="url(#' + gid + 'v)"/>' +
      '<path d="' + s.body + '" fill="#fff" fill-opacity=".92"/>' +
      '<path d="' + s.body + '" fill="none" stroke="#000" stroke-opacity=".10" stroke-width="1.2"/>' +
      (s.detail ? '<path d="' + s.detail + '" fill="none" stroke="#000" stroke-opacity=".16"' +
        ' stroke-width="1" stroke-linecap="round"/>' : '') +
      (label ? '<text x="60" y="152" text-anchor="middle" font-family="Helvetica,Arial" font-size="5.5"' +
        ' font-weight="700" fill="#fff" fill-opacity=".82" letter-spacing="1.2">' + label + '</text>' : '') +
      '</svg>';
  }

  var DEMO_PALETTE = [
    ['#2b3a67', '#5c6bc0'], ['#8e4b6f', '#d98cae'], ['#1f4d46', '#4e9c8f'],
    ['#7a3b2e', '#c9765a'], ['#3a3a44', '#8b8b98'], ['#5b4a86', '#a48fd4'],
    ['#8a6d3b', '#d4b483'], ['#274060', '#6a8fb8'],
  ];

  /**
   * Catalogo de demostracion: una mayorista ficticia de Cobo Calleja con los
   * campos rellenos como los rellenaria un cliente real. Sirve de plantilla y
   * de argumento de venta a la vez.
   */
  function demoProject() {
    var p = defaults();
    p.meta.name = 'Catálogo Ejemplo · Primavera Verano';
    p.shop = Object.assign(p.shop, {
      name: 'Moda Lin',
      legalName: 'Textiles Lin Hermanos S.L.',
      cif: 'B87654321',
      stand: 'Nave 12 · Local 4',
      address: { street: 'Calle del Río Guadiana 8', city: 'Fuenlabrada', postalCode: '28947', region: 'Madrid', country: 'ES' },
      geo: { lat: 40.2735, lng: -3.8188 },
      phone: '+34 916 000 000',
      whatsapp: '34600111222',
      email: 'pedidos@modalin.example',
      website: '',
      instagram: 'modalin',
      hours: 'L-V 9:30-19:00 · S 9:30-14:00',
      langs: { default: 'es', enabled: ['es', 'zh', 'en'] },
    });
    p.shop.b2b = Object.assign(p.shop.b2b, {
      minOrderTotal: 150, minOrderPacks: 3,
      pricesHidden: true, accessCodePlain: 'MAYORISTA',
      paymentNotes: ml(
        'Pago al contado o transferencia. Envíos a península en 24-48 h.',
        '现金或转账付款。西班牙本土 24-48 小时送达。',
        'Cash or bank transfer. Mainland delivery in 24-48 h.'
      ),
    });
    p.seo = Object.assign(p.seo, {
      baseUrl: 'https://modalin.example',
      siteTitle: ml(
        'Moda Lin · Ropa de mujer al por mayor en Cobo Calleja',
        'Moda Lin · 科沃卡耶哈女装批发',
        'Moda Lin · Wholesale womenswear in Cobo Calleja'
      ),
      siteDescription: ml(
        'Mayorista de moda femenina en el polígono Cobo Calleja, Fuenlabrada. Vestidos, punto, denim y prendas de temporada por packs. Nave 12, Local 4.',
        '位于富恩拉夫拉达科沃卡耶哈工业区的女装批发商。连衣裙、针织、牛仔及当季服装，整包批发。12 号仓 4 号铺。',
        'Womenswear wholesaler in the Cobo Calleja estate, Fuenlabrada. Dresses, knitwear, denim and seasonal garments by the pack. Unit 12, Stand 4.'
      ),
      keywords: ml(
        'ropa mujer por mayor, mayorista Cobo Calleja, moda fast fashion Fuenlabrada, vestidos al por mayor',
        '女装批发, 科沃卡耶哈批发, 富恩拉夫拉达服装, 连衣裙批发',
        'wholesale womenswear, Cobo Calleja wholesaler, Fuenlabrada fashion, dresses wholesale'
      ),
    });

    p.sizeCurves = [
      newCurve({ label: 'S-M-L-XL ×2', sizes: [{ size: 'S', qty: 2 }, { size: 'M', qty: 2 }, { size: 'L', qty: 2 }, { size: 'XL', qty: 2 }], totalUnits: 8 }),
      newCurve({ label: 'S-M-L ×2', sizes: [{ size: 'S', qty: 2 }, { size: 'M', qty: 2 }, { size: 'L', qty: 2 }], totalUnits: 6 }),
      newCurve({ label: '36-38-40-42 ×1', sizes: [{ size: '36', qty: 1 }, { size: '38', qty: 1 }, { size: '40', qty: 1 }, { size: '42', qty: 1 }], totalUnits: 4 }),
      newCurve({ label: 'Talla única ×6', sizes: [{ size: 'TU', qty: 6 }], totalUnits: 6 }),
    ];

    p.colors = [
      { id: uid('co'), name: ml('Negro', '黑色', 'Black'), hex: '#1c1c1e' },
      { id: uid('co'), name: ml('Crudo', '米白', 'Ecru'), hex: '#efe7d8' },
      { id: uid('co'), name: ml('Rosa empolvado', '藕粉', 'Dusty pink'), hex: '#d9a3ae' },
      { id: uid('co'), name: ml('Verde salvia', '鼠尾草绿', 'Sage'), hex: '#9aab8e' },
      { id: uid('co'), name: ml('Azul denim', '牛仔蓝', 'Denim blue'), hex: '#4a6b96' },
      { id: uid('co'), name: ml('Camel', '驼色', 'Camel'), hex: '#c19a6b' },
      { id: uid('co'), name: ml('Burdeos', '酒红', 'Burgundy'), hex: '#6d2637' },
    ];

    p.categories = [
      newCategory({ slug: 'vestidos', order: 0, gender: 'women',
        name: ml('Vestidos', '连衣裙', 'Dresses'),
        description: ml('Vestidos de temporada por packs de talla surtida.', '当季连衣裙，按尺码配比整包批发。', 'Seasonal dresses in assorted size packs.') }),
      newCategory({ slug: 'punto', order: 1, gender: 'women',
        name: ml('Punto y jerséis', '针织与毛衣', 'Knitwear'),
        description: ml('Jerséis, cárdigans y punto fino de mujer.', '女式毛衣、开衫及细针织。', "Jumpers, cardigans and fine knits."), }),
      newCategory({ slug: 'denim', order: 2, gender: 'women',
        name: ml('Denim', '牛仔', 'Denim'),
        description: ml('Vaqueros y prendas denim de mujer.', '女式牛仔裤及牛仔单品。', "Women's jeans and denim pieces.") }),
      newCategory({ slug: 'tops-camisas', order: 3, gender: 'women',
        name: ml('Tops y camisas', '上衣与衬衫', 'Tops & shirts'),
        description: ml('Blusas, camisas y tops de mujer.', '女式衬衫、上衣。', "Blouses, shirts and tops.") }),
      newCategory({ slug: 'abrigos', order: 4, gender: 'women',
        name: ml('Abrigos y chaquetas', '外套与夹克', 'Coats & jackets'),
        description: ml('Abrigos, chaquetas y sobrecamisas.', '大衣、夹克及衬衫外套。', 'Coats, jackets and overshirts.') }),
      newCategory({ slug: 'hombre', order: 5, gender: 'men',
        name: ml('Hombre', '男装', 'Men'),
        description: ml('Selección de prendas de hombre.', '男装精选。', 'A selection of menswear.') }),
    ];

    var cat = {};
    p.categories.forEach(function (c) { cat[c.slug] = c.id; });
    var curve = p.sizeCurves;
    var col = p.colors;

    var items = [
      ['VF-1042', 'dress', 'vestidos', ml('Vestido midi satinado', '缎面中长连衣裙', 'Satin midi dress'),
       ml('Vestido midi de tejido satinado con tirante fino y espalda cruzada. Caída fluida, sin forro.', '缎面细吊带中长连衣裙，后背交叉设计。垂坠感佳，无衬里。', 'Satin midi dress with fine straps and crossed back. Fluid drape, unlined.'),
       ml('95% poliéster, 5% elastano', '95% 涤纶，5% 氨纶', '95% polyester, 5% elastane'), 0, 44, 5.5, 19.95, [0, 2, 6], ['new'], true],
      ['VF-1043', 'dress', 'vestidos', ml('Vestido camisero de lino', '亚麻衬衫式连衣裙', 'Linen shirt dress'),
       ml('Vestido camisero en mezcla de lino con cinturón a juego y bolsillos de plastrón.', '亚麻混纺衬衫式连衣裙，配同色腰带及贴袋。', 'Linen-blend shirt dress with matching belt and patch pockets.'),
       ml('55% lino, 45% viscosa', '55% 亚麻，45% 粘纤', '55% linen, 45% viscose'), 0, 52, 6.5, 24.95, [1, 3, 5], [], true],
      ['VF-1051', 'dress', 'vestidos', ml('Vestido punto canalé', '罗纹针织连衣裙', 'Ribbed knit dress'),
       ml('Vestido ajustado de punto canalé con manga larga y cuello alto.', '修身罗纹针织长袖高领连衣裙。', 'Fitted ribbed knit dress with long sleeves and high neck.'),
       ml('70% viscosa, 30% poliamida', '70% 粘纤，30% 锦纶', '70% viscose, 30% polyamide'), 1, 33, 5.5, 19.95, [0, 3, 6], [], false],
      ['PJ-2201', 'knit', 'punto', ml('Jersey oversize canalé', '宽松罗纹毛衣', 'Oversized ribbed jumper'),
       ml('Jersey oversize de punto canalé con hombros caídos y bajo acanalado.', '落肩宽松罗纹毛衣，下摆罗纹收口。', 'Oversized ribbed jumper with dropped shoulders and ribbed hem.'),
       ml('60% acrílico, 40% algodón', '60% 腈纶，40% 棉', '60% acrylic, 40% cotton'), 1, 39, 6.5, 22.95, [1, 3, 5], ['top'], true],
      ['PJ-2208', 'knit', 'punto', ml('Cárdigan botones joya', '珠扣开衫', 'Jewel-button cardigan'),
       ml('Cárdigan corto de punto fino con botones metálicos dorados.', '细针织短款开衫，配金色金属扣。', 'Cropped fine-knit cardigan with gold metal buttons.'),
       ml('80% viscosa, 20% poliéster', '80% 粘纤，20% 涤纶', '80% viscose, 20% polyester'), 1, 36, 6, 21.95, [0, 1, 2], [], false],
      ['DN-3310', 'pants', 'denim', ml('Vaquero wide leg', '阔腿牛仔裤', 'Wide-leg jeans'),
       ml('Vaquero de tiro alto y pernera ancha en denim rígido con lavado medio.', '高腰阔腿硬牛仔，中度水洗。', 'High-rise wide-leg jeans in rigid denim with a mid wash.'),
       ml('100% algodón', '100% 棉', '100% cotton'), 2, 31.6, 7.9, 29.95, [4], ['top'], true],
      ['DN-3315', 'pants', 'denim', ml('Vaquero mom fit', 'Mom 牛仔裤', 'Mom-fit jeans'),
       ml('Vaquero mom de tiro alto con lavado claro y bajo deshilachado.', '高腰 Mom 牛仔，浅色水洗，毛边裤脚。', 'High-rise mom jeans with a light wash and frayed hem.'),
       ml('98% algodón, 2% elastano', '98% 棉，2% 氨纶', '98% cotton, 2% elastane'), 2, 30, 7.5, 27.95, [4], [], false],
      ['TC-4402', 'shirt', 'tops-camisas', ml('Camisa popelín oversize', '宽松府绸衬衫', 'Oversized poplin shirt'),
       ml('Camisa oversize de popelín de algodón con bolsillo en el pecho.', '纯棉府绸宽松衬衫，胸前口袋。', 'Oversized cotton poplin shirt with a chest pocket.'),
       ml('100% algodón', '100% 棉', '100% cotton'), 0, 34, 4.25, 15.95, [1, 4], [], false],
      ['TC-4410', 'top', 'tops-camisas', ml('Top cuello halter', '挂脖上衣', 'Halter-neck top'),
       ml('Top de cuello halter en tejido acanalado con espalda descubierta.', '罗纹挂脖上衣，露背设计。', 'Halter-neck top in ribbed fabric with an open back.'),
       ml('92% poliéster, 8% elastano', '92% 涤纶，8% 氨纶', '92% polyester, 8% elastane'), 3, 21, 3.5, 12.95, [0, 2, 3], ['sale'], false],
      ['TC-4418', 'top', 'tops-camisas', ml('Blusa estampada floral', '碎花衬衫', 'Floral print blouse'),
       ml('Blusa de manga abullonada con estampado floral y cuello mao.', '泡泡袖碎花衬衫，立领设计。', 'Puff-sleeve blouse with floral print and mandarin collar.'),
       ml('100% viscosa', '100% 粘纤', '100% viscose'), 0, 38, 4.75, 17.95, [2, 3], ['new'], false],
      ['AB-5502', 'coat', 'abrigos', ml('Sobrecamisa acolchada', '绗缝衬衫外套', 'Quilted overshirt'),
       ml('Sobrecamisa acolchada con cierre de botones y dos bolsillos de plastrón.', '绗缝衬衫外套，纽扣开合，双贴袋。', 'Quilted overshirt with button fastening and two patch pockets.'),
       ml('Exterior 100% poliéster', '面料 100% 涤纶', 'Shell 100% polyester'), 1, 57, 9.5, 34.95, [3, 5], [], true],
      ['AB-5509', 'coat', 'abrigos', ml('Abrigo paño largo', '长款毛呢大衣', 'Long wool-blend coat'),
       ml('Abrigo largo de paño con solapa de pico y forro interior.', '长款毛呢大衣，戗驳领，内衬。', 'Long wool-blend coat with peak lapels and full lining.'),
       ml('70% poliéster, 30% lana', '70% 涤纶，30% 羊毛', '70% polyester, 30% wool'), 1, 89, 14.85, 54.95, [0, 5], [], false],
      ['HM-6601', 'shirt', 'hombre', ml('Camisa lino hombre', '男式亚麻衬衫', "Men's linen shirt"),
       ml('Camisa de manga larga en mezcla de lino, corte regular.', '男式亚麻混纺长袖衬衫，常规版型。', 'Long-sleeve linen-blend shirt, regular fit.'),
       ml('55% lino, 45% algodón', '55% 亚麻，45% 棉', '55% linen, 45% cotton'), 0, 36, 4.5, 16.95, [1, 4], [], false],
      ['HM-6608', 'knit', 'hombre', ml('Jersey cuello caja', '男式圆领毛衣', "Men's crew-neck jumper"),
       ml('Jersey de punto medio con cuello caja y puños acanalados.', '男式中厚针织圆领毛衣，罗纹袖口。', 'Mid-weight crew-neck jumper with ribbed cuffs.'),
       ml('50% algodón, 50% acrílico', '50% 棉，50% 腈纶', '50% cotton, 50% acrylic'), 0, 40, 5, 18.95, [0, 5], [], false],
    ];

    p.products = items.map(function (it, i) {
      // Se nombran las columnas antes de usarlas: una tabla posicional de trece
      // huecos es justo donde se cuelan los desfases de indice.
      var ref = it[0], art = it[1], catSlug = it[2];
      var name = it[3], description = it[4], material = it[5];
      var curveIdx = it[6], pricePack = it[7], priceUnit = it[8], rrp = it[9];
      var colorIdx = it[10], badges = it[11], featured = it[12];

      var pal = DEMO_PALETTE[i % DEMO_PALETTE.length];
      var cv = curve[curveIdx];
      var prod = newProduct({
        ref: ref,
        order: i,
        categoryIds: [cat[catSlug]],
        name: name, description: description, material: material,
        gender: catSlug === 'hombre' ? 'men' : 'women',
        season: 'PV26',
        origin: 'España',
        sizeCurveId: cv.id,
        packUnits: cv.totalUnits,
        price: { perPack: pricePack, perUnit: priceUnit, rrp: rrp },
        colorIds: colorIdx.map(function (n) { return col[n].id; }),
        badges: badges,
        featured: featured,
        stock: i === 8 ? 'low' : 'in',
      });
      prod.slug = productSlug(prod);
      // La ilustracion se sustituye por un id real cuando la ingiere media.js.
      prod.__art = demoArt(art, pal[0], pal[1], ref);
      return prod;
    });

    p.theme = LS.theme.preset('rosa-milano');
    return p;
  }

  LS.model = {
    SCHEMA: SCHEMA,
    uid: uid,
    slugify: slugify,
    productSlug: productSlug,
    L: L,
    ml: ml,
    money: money,
    bytes: bytes,
    defaults: defaults,
    migrate: migrate,
    newProduct: newProduct,
    newCategory: newCategory,
    newCurve: newCurve,
    curveTotal: curveTotal,
    curveLabel: curveLabel,
    demoProject: demoProject,
    demoArt: demoArt,

    /** Productos visibles de una categoria, respetando el orden manual. */
    productsOf: function (project, catId) {
      return project.products
        .filter(function (p) { return p.active && (!catId || p.categoryIds.indexOf(catId) >= 0); })
        .sort(function (a, b) { return a.order - b.order; });
    },

    categoryOf: function (project, product) {
      var id = product.categoryIds && product.categoryIds[0];
      return project.categories.filter(function (c) { return c.id === id; })[0] || null;
    },

    curveOf: function (project, product) {
      return project.sizeCurves.filter(function (c) { return c.id === product.sizeCurveId; })[0] || null;
    },

    colorsOf: function (project, product) {
      var ids = product.colorIds || [];
      return project.colors.filter(function (c) { return ids.indexOf(c.id) >= 0; });
    },

    /** Precio unitario efectivo: el explicito manda, si no se deriva del pack. */
    unitPrice: function (product) {
      if (product.price.perUnit != null && product.price.perUnit !== '') return Number(product.price.perUnit);
      var pack = Number(product.price.perPack), units = Number(product.packUnits);
      if (!pack || !units) return null;
      return Math.round((pack / units) * 100) / 100;
    },

    /**
     * Extrae la referencia del nombre de archivo de una foto.
     * En una nave las fotos se llaman «VF-1042.jpg», «VF1042_2.jpg» o
     * «IMG_VF-1042 (1).jpg». Reconocerlo permite soltar 200 fotos de golpe y
     * que cada una caiga en su prenda, en vez de asignarlas a mano una a una.
     * Devuelve { token, order } o null.
     */
    refToken: function (filename) {
      var base = String(filename || '').replace(/\.[a-z0-9]+$/i, '');
      // Una referencia son 1-4 letras y 2-6 cifras, con o sin separador.
      var m = /([A-Za-z]{1,4})[\s._-]?(\d{2,6})/.exec(base);
      if (!m) return null;
      // Sufijo de orden: «_2», «-2», « (2)» al final del nombre.
      var ord = /[_\-\s(]\s*(\d{1,2})\s*\)?$/.exec(base);
      return {
        token: (m[1] + m[2]).toUpperCase(),
        order: ord ? Number(ord[1]) : 0,
      };
    },

    /** Normaliza una referencia para comparar: «VF-1042» y «vf1042» son la misma. */
    refKey: function (ref) {
      return String(ref || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    },

    /**
     * Agrupa archivos por la referencia deducida del nombre.
     * Devuelve { groups: { TOKEN: [files] }, loose: [files] }.
     */
    groupFilesByRef: function (files) {
      var groups = {}, loose = [];
      Array.prototype.forEach.call(files, function (f) {
        var t = LS.model.refToken(f.name);
        if (!t) return void loose.push(f);
        (groups[t.token] = groups[t.token] || []).push({ file: f, order: t.order });
      });
      Object.keys(groups).forEach(function (k) {
        groups[k].sort(function (a, b) { return a.order - b.order; });
        groups[k] = groups[k].map(function (x) { return x.file; });
      });
      return { groups: groups, loose: loose };
    },

    /** Texto alternativo automatico. Es una plantilla, no "IA": funciona sin red. */
    autoAlt: function (project, product, lang, index) {
      var cat = LS.model.categoryOf(project, product);
      var bits = [
        L(product.name, lang),
        cat ? L(cat.name, lang) : '',
        project.shop.name,
      ].filter(Boolean);
      var s = bits.join(' · ');
      return index ? s + ' (' + (index + 1) + ')' : s;
    },
  };
})();
