/* ---------------------------------------------------------------------------
   Liquidstand — SEO: datos estructurados, sitemap, robots y auditoria.

   La auditoria no es decoracion. En una visita comercial, ver el numero subir
   mientras se rellenan los campos es lo que convierte «una web bonita» en «una
   web que me va a traer clientes». Por eso cada aviso dice que falta, por que
   importa y en que pestana se arregla.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var L = function (o, lang) { return LS.model.L(o, lang); };

  var HREFLANG = { es: 'es', zh: 'zh-Hans', en: 'en' };

  function trimSlash(u) { return String(u || '').replace(/\/+$/, ''); }

  function urls(baseUrl) {
    var base = trimSlash(baseUrl);
    return {
      home: function (lang) { return base + '/' + lang + '/'; },
      category: function (lang, cat) { return base + '/' + lang + '/c/' + cat.slug + '.html'; },
      product: function (lang, p) { return base + '/' + lang + '/p/' + (p.slug || LS.model.productSlug(p)) + '.html'; },
      image: function (assetId, kind) { return base + '/assets/img/' + assetId + (kind === 'thumb' ? '-thumb' : '') + '.webp'; },
    };
  }

  function ld(obj) {
    return '<script type="application/ld+json">' +
      JSON.stringify(obj).replace(/</g, '\\u003c') +
      '</script>';
  }

  /** Horario libre ("L-V 9:30-19:00") a openingHours de schema.org. */
  function openingHours(text) {
    if (!text) return null;
    var map = { l: 'Mo', m: 'Tu', x: 'We', j: 'Th', v: 'Fr', s: 'Sa', d: 'Su' };
    var out = [];
    String(text).split(/[·,;]/).forEach(function (chunk) {
      var m = /([lmxjvsd])\s*-\s*([lmxjvsd])\s*(\d{1,2}[:.]\d{2})\s*-\s*(\d{1,2}[:.]\d{2})/i.exec(chunk.trim());
      if (m) {
        var days = ['l', 'm', 'x', 'j', 'v', 's', 'd'];
        var i = days.indexOf(m[1].toLowerCase()), j = days.indexOf(m[2].toLowerCase());
        var span = [];
        for (var k = i; k !== (j + 1) % 7 && span.length < 7; k = (k + 1) % 7) span.push(map[days[k]]);
        out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: span,
                   opens: m[3].replace('.', ':'), closes: m[4].replace('.', ':') });
      }
    });
    return out.length ? out : null;
  }

  function shopLd(project, lang, baseUrl) {
    var s = project.shop;
    var u = urls(baseUrl);
    var node = {
      '@context': 'https://schema.org',
      '@type': 'ClothingStore',
      '@id': trimSlash(baseUrl) + '/#shop',
      name: s.name,
      description: L(project.seo.siteDescription, lang),
      url: u.home(lang),
    };
    if (s.legalName) node.legalName = s.legalName;
    if (s.cif) node.taxID = s.cif;
    if (s.phone) node.telephone = s.phone;
    if (s.email) node.email = s.email;
    if (s.logoAssetId) node.logo = u.image(s.logoAssetId);
    if (project.seo.ogAssetId) node.image = u.image(project.seo.ogAssetId);

    var a = s.address || {};
    if (a.street || a.city) {
      node.address = { '@type': 'PostalAddress', addressCountry: a.country || 'ES' };
      if (a.street) node.address.streetAddress = a.street + (s.stand ? ', ' + s.stand : '');
      if (a.city) node.address.addressLocality = a.city;
      if (a.postalCode) node.address.postalCode = a.postalCode;
      if (a.region) node.address.addressRegion = a.region;
    }
    if (s.geo && s.geo.lat != null && s.geo.lng != null) {
      node.geo = { '@type': 'GeoCoordinates', latitude: Number(s.geo.lat), longitude: Number(s.geo.lng) };
    }
    var hours = openingHours(s.hours);
    if (hours) node.openingHoursSpecification = hours;

    var same = [];
    if (s.instagram) same.push('https://instagram.com/' + String(s.instagram).replace(/^@/, ''));
    if (s.website) same.push(s.website);
    if (same.length) node.sameAs = same;

    // Senal de mayorista: es como se distingue de una tienda al detalle.
    node.priceRange = '€€';
    node.currenciesAccepted = (s.b2b && s.b2b.currency) || 'EUR';
    return node;
  }

  function productLd(project, product, lang, baseUrl, opts) {
    opts = opts || {};
    var u = urls(baseUrl);
    var cat = LS.model.categoryOf(project, product);
    var unit = LS.model.unitPrice(product);
    var node = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': u.product(lang, product) + '#product',
      name: L(product.name, lang),
      sku: product.ref,
      url: u.product(lang, product),
    };
    var desc = L(product.description, lang);
    if (desc) node.description = desc;
    if (cat) node.category = L(cat.name, lang);
    if (L(product.material, lang)) node.material = L(product.material, lang);
    if (product.origin) node.countryOfOrigin = product.origin;
    if (project.shop.name) node.brand = { '@type': 'Brand', name: project.shop.name };

    var imgs = (product.images || []).map(function (im) { return u.image(im.assetId); });
    if (imgs.length) node.image = imgs;

    var colors = LS.model.colorsOf(project, product);
    if (colors.length) node.color = colors.map(function (c) { return L(c.name, lang); }).join(', ');

    var curve = LS.model.curveOf(project, product);
    if (curve && curve.sizes.length) {
      node.size = curve.sizes.map(function (s) { return s.size; });
    }

    // Los precios solo se publican si la tienda los muestra en abierto. Si estan
    // cifrados tras el codigo profesional, publicarlos en el JSON-LD los
    // regalaria a cualquiera que mire el codigo fuente.
    if (!opts.hidePrices && unit != null) {
      node.offers = {
        '@type': 'Offer',
        '@id': u.product(lang, product) + '#offer',
        url: u.product(lang, product),
        priceCurrency: (project.shop.b2b && project.shop.b2b.currency) || 'EUR',
        price: unit,
        availability: {
          'in': 'https://schema.org/InStock',
          low: 'https://schema.org/LimitedAvailability',
          out: 'https://schema.org/OutOfStock',
          preorder: 'https://schema.org/PreOrder',
        }[product.stock] || 'https://schema.org/InStock',
        eligibleQuantity: {
          '@type': 'QuantitativeValue',
          value: (product.moq && product.moq.packs || 1) * (product.packUnits || 1),
          unitCode: 'C62',
        },
        seller: { '@id': trimSlash(baseUrl) + '/#shop' },
      };
    }
    return node;
  }

  function itemListLd(project, products, lang, baseUrl) {
    var u = urls(baseUrl);
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.map(function (p, i) {
        return {
          '@type': 'ListItem',
          position: i + 1,
          url: u.product(lang, p),
          name: L(p.name, lang),
        };
      }),
    };
  }

  function breadcrumbLd(trail) {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: trail.map(function (t, i) {
        return { '@type': 'ListItem', position: i + 1, name: t.name, item: t.url };
      }),
    };
  }

  /** hreflang reciproco. Sin esto, Google trata los tres idiomas como duplicados. */
  function alternates(langs, defaultLang, urlFor) {
    var out = langs.map(function (l) {
      return '<link rel="alternate" hreflang="' + (HREFLANG[l] || l) + '" href="' + urlFor(l) + '">';
    });
    out.push('<link rel="alternate" hreflang="x-default" href="' + urlFor(defaultLang) + '">');
    return out.join('');
  }

  function sitemap(project, langs, baseUrl) {
    var u = urls(baseUrl);
    var today = new Date().toISOString().slice(0, 10);
    var entries = [];

    function add(loc, priority, alts) {
      entries.push(
        '  <url>\n' +
        '    <loc>' + escXml(loc) + '</loc>\n' +
        '    <lastmod>' + today + '</lastmod>\n' +
        '    <priority>' + priority + '</priority>\n' +
        (alts || '') +
        '  </url>'
      );
    }

    function altBlock(urlFor) {
      return langs.map(function (l) {
        return '    <xhtml:link rel="alternate" hreflang="' + (HREFLANG[l] || l) +
               '" href="' + escXml(urlFor(l)) + '"/>\n';
      }).join('');
    }

    langs.forEach(function (lang) {
      add(u.home(lang), '1.0', altBlock(function (l) { return u.home(l); }));
      project.categories.forEach(function (c) {
        add(u.category(lang, c), '0.8', altBlock(function (l) { return u.category(l, c); }));
      });
      LS.model.productsOf(project).forEach(function (p) {
        if (p.seo && p.seo.noindex) return;
        add(u.product(lang, p), '0.7', altBlock(function (l) { return u.product(l, p); }));
      });
    });

    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"' +
      ' xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
      entries.join('\n') + '\n</urlset>\n';
  }

  function robots(project, baseUrl) {
    if (project.seo.noindexAll || !project.seo.robotsAllow) {
      return 'User-agent: *\nDisallow: /\n';
    }
    return 'User-agent: *\nAllow: /\n\n' +
      (baseUrl ? 'Sitemap: ' + trimSlash(baseUrl) + '/sitemap.xml\n' : '');
  }

  function escXml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  // ── Auditoria ───────────────────────────────────────────────────────────

  function audit(project) {
    var items = [];
    var langs = project.shop.langs.enabled || ['es'];
    var dl = project.shop.langs.default || 'es';

    function add(level, weight, text, fix, tab) {
      items.push({ level: level, weight: weight, text: text, fix: fix, tab: tab });
    }

    // Sitio
    if (!project.seo.baseUrl) {
      add('err', 12, 'Falta la dirección web del catálogo',
          'Sin una dirección absoluta, Google no puede relacionar los idiomas entre sí ni fiarse de las páginas.', 'seo');
    } else if (!/^https?:\/\/.+\..+/.test(project.seo.baseUrl)) {
      add('err', 12, 'La dirección web no parece válida', 'Debe empezar por https:// e incluir el dominio.', 'seo');
    } else {
      add('ok', 12, 'Dirección web configurada', '', 'seo');
    }

    var title = L(project.seo.siteTitle, dl);
    if (!title) add('err', 10, 'Falta el título del sitio', 'Es el titular azul que sale en Google.', 'seo');
    else if (title.length < 25) add('warn', 10, 'El título del sitio es muy corto (' + title.length + ')', 'Entre 30 y 60 caracteres. Mete la ciudad y el tipo de producto.', 'seo');
    else if (title.length > 65) add('warn', 10, 'El título del sitio es muy largo (' + title.length + ')', 'Google lo corta a partir de unos 60 caracteres.', 'seo');
    else add('ok', 10, 'Título del sitio con buena longitud', '', 'seo');

    var desc = L(project.seo.siteDescription, dl);
    if (!desc) add('err', 9, 'Falta la descripción del sitio', 'Es el texto gris bajo el título en los resultados.', 'seo');
    else if (desc.length < 70) add('warn', 9, 'La descripción es muy corta (' + desc.length + ')', 'Entre 70 y 160 caracteres.', 'seo');
    else if (desc.length > 165) add('warn', 9, 'La descripción es muy larga (' + desc.length + ')', 'Se corta a partir de unos 160 caracteres.', 'seo');
    else add('ok', 9, 'Descripción con buena longitud', '', 'seo');

    // Tienda: SEO local
    if (!project.shop.name) add('err', 8, 'Falta el nombre de la tienda', 'Aparece en el catálogo y en los datos estructurados.', 'shop');
    else add('ok', 8, 'Nombre de la tienda', '', 'shop');

    var a = project.shop.address || {};
    if (!a.city || !a.postalCode) {
      add('warn', 7, 'La dirección está incompleta',
          'Población y código postal son lo que te hace salir en «mayorista ropa Fuenlabrada».', 'shop');
    } else add('ok', 7, 'Dirección completa', '', 'shop');

    if (!project.shop.stand) add('warn', 3, 'Falta la nave y el puesto', 'Es lo primero que pregunta un comprador que va a ir en persona.', 'shop');
    else add('ok', 3, 'Nave y puesto indicados', '', 'shop');

    if (!project.shop.phone && !project.shop.whatsapp) {
      add('err', 7, 'No hay ningún teléfono de contacto', 'Sin WhatsApp no hay pedidos.', 'shop');
    } else add('ok', 7, 'Contacto disponible', '', 'shop');

    if (project.shop.geo.lat == null || project.shop.geo.lng == null) {
      add('warn', 4, 'Faltan las coordenadas', 'Ayudan a aparecer en el mapa y en las búsquedas «cerca de mí».', 'shop');
    } else add('ok', 4, 'Coordenadas indicadas', '', 'shop');

    if (!project.shop.hours) add('warn', 3, 'Falta el horario', 'Google lo muestra directamente en los resultados.', 'shop');
    else add('ok', 3, 'Horario indicado', '', 'shop');

    // Contenido
    if (!project.categories.length) {
      add('err', 8, 'No hay ninguna categoría', 'Cada categoría es una página más que puede posicionar.', 'cats');
    } else {
      add('ok', 8, project.categories.length + ' categorías', '', 'cats');
      var catNoDesc = project.categories.filter(function (c) { return !L(c.description, dl); }).length;
      if (catNoDesc) add('warn', 3, catNoDesc + ' categorías sin descripción', 'Un párrafo por categoría da a Google algo que leer.', 'cats');
    }

    var actives = project.products.filter(function (p) { return p.active; });
    if (actives.length < 3) {
      add('err', 8, 'Hay muy pocos productos (' + actives.length + ')', 'Un catálogo con menos de 3 prendas no posiciona.', 'products');
    } else add('ok', 8, actives.length + ' productos visibles', '', 'products');

    var noImg = actives.filter(function (p) { return !p.images || !p.images.length; });
    if (noImg.length) add('err', 8, noImg.length + ' productos sin foto', 'En moda, un producto sin foto no se vende ni se indexa.', 'products');
    else if (actives.length) add('ok', 8, 'Todos los productos tienen foto', '', 'products');

    var noRef = actives.filter(function (p) { return !p.ref; });
    if (noRef.length) add('warn', 5, noRef.length + ' productos sin referencia', 'La referencia es lo que el comprador dicta al hacer el pedido.', 'products');
    else if (actives.length) add('ok', 5, 'Todas las referencias puestas', '', 'products');

    var refCount = {};
    actives.forEach(function (p) {
      if (!p.ref) return;
      var k = String(p.ref).toUpperCase().replace(/[^A-Z0-9]/g, '');
      refCount[k] = (refCount[k] || 0) + 1;
    });
    var dupRefs = Object.keys(refCount).filter(function (k) { return refCount[k] > 1; });
    if (dupRefs.length) {
      add('err', 6, dupRefs.length + ' referencias repetidas (' + dupRefs.slice(0, 3).join(', ') + ')',
          'Dos prendas con la misma referencia se pisan en la web y el comprador no sabe cuál está pidiendo.', 'products');
    } else if (actives.length) {
      add('ok', 6, 'No hay referencias repetidas', '', 'products');
    }

    var noName = actives.filter(function (p) { return !L(p.name, dl); });
    if (noName.length) add('err', 7, noName.length + ' productos sin nombre', 'Sin nombre no hay título de página ni resultado en Google.', 'products');
    else if (actives.length) add('ok', 7, 'Todos los productos tienen nombre', '', 'products');

    var noDesc = actives.filter(function (p) { return !L(p.description, dl); });
    if (noDesc.length > actives.length * 0.3) {
      add('warn', 6, noDesc.length + ' productos sin descripción', 'La descripción es el texto que Google lee para entender la prenda.', 'products');
    } else if (actives.length) add('ok', 6, 'La mayoría de productos están descritos', '', 'products');

    var noPrice = actives.filter(function (p) { return LS.model.unitPrice(p) == null; });
    if (noPrice.length) add('warn', 4, noPrice.length + ' productos sin precio', 'Sin precio no se puede calcular el pedido.', 'products');
    else if (actives.length) add('ok', 4, 'Todos los productos tienen precio', '', 'products');

    // Idiomas
    var missing = [];
    langs.forEach(function (l) {
      if (l === dl) return;
      var gaps = actives.filter(function (p) { return !L(p.name, l) || p.name[l] === ''; }).length;
      if (gaps > actives.length * 0.5) missing.push(l);
    });
    if (missing.length) {
      add('warn', 5, 'Faltan traducciones en: ' + missing.join(', ').toUpperCase(),
          'Un idioma a medias posiciona peor que no tenerlo. Complétalo o desactívalo.', 'products');
    } else if (langs.length > 1) {
      add('ok', 5, 'Traducciones completas en ' + langs.length + ' idiomas', '', 'products');
    }

    if (!project.seo.ogAssetId && !project.shop.logoAssetId) {
      add('warn', 4, 'Falta la imagen para redes sociales',
          'Es la que se ve al pegar el enlace en WhatsApp. Sin ella sale un recuadro vacío.', 'seo');
    } else add('ok', 4, 'Imagen para redes sociales', '', 'seo');

    if (project.seo.noindexAll) {
      add('warn', 0, 'El catálogo está oculto a los buscadores', 'Quita «Ocultar a los buscadores» cuando esté listo.', 'seo');
    }

    var earned = items.reduce(function (n, i) { return n + (i.level === 'ok' ? i.weight : 0); }, 0);
    var total = items.reduce(function (n, i) { return n + i.weight; }, 0);
    var score = total ? Math.round((earned / total) * 100) : 0;

    var order = { err: 0, warn: 1, ok: 2 };
    items.sort(function (x, y) { return order[x.level] - order[y.level] || y.weight - x.weight; });

    return { score: score, items: items, problems: items.filter(function (i) { return i.level !== 'ok'; }).length };
  }

  LS.seo = {
    HREFLANG: HREFLANG,
    urls: urls,
    ld: ld,
    shopLd: shopLd,
    productLd: productLd,
    itemListLd: itemListLd,
    breadcrumbLd: breadcrumbLd,
    alternates: alternates,
    sitemap: sitemap,
    robots: robots,
    audit: audit,
    escXml: escXml,
    trimSlash: trimSlash,
    openingHours: openingHours,
  };
})();
