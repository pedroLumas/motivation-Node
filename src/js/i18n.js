/* ---------------------------------------------------------------------------
   Liquidstand — textos del editor en ES / ZH / EN.

   El chino no es un extra: gran parte del comercio mayorista de Cobo Calleja
   es de propietarios chinos y practicamente ningun competidor ofrece la
   herramienta en su idioma. Es el mayor diferenciador comercial del producto.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  var DICT = {
    es: {
      'app.tagline': 'Catálogos de moda mayorista',
      'lang.es': 'Español', 'lang.zh': 'Chino', 'lang.en': 'Inglés',

      'nav.shop': 'Tienda', 'nav.cats': 'Categorías', 'nav.products': 'Productos',
      'nav.design': 'Diseño', 'nav.seo': 'SEO', 'nav.export': 'Exportar',
      'nav.score': 'Puntuación SEO',

      'act.new': 'Nuevo', 'act.open': 'Abrir', 'act.save': 'Guardar', 'act.export': 'Exportar',
      'act.add': 'Añadir', 'act.cancel': 'Cancelar', 'act.close': 'Cerrar',
      'act.delete': 'Eliminar', 'act.duplicate': 'Duplicar', 'act.done': 'Hecho',
      'act.apply': 'Aplicar', 'act.reset': 'Restablecer', 'act.confirm': 'Confirmar',
      'act.edit': 'Editar', 'act.back': 'Volver', 'act.unlock': 'Activar licencia',

      'save.saved': 'Guardado', 'save.saving': 'Guardando…', 'save.dirty': 'Sin guardar',

      // Tienda
      'shop.title': 'Tu tienda', 'shop.sub': 'Estos datos aparecen en el catálogo y alimentan el SEO local. Cuanto más completos, mejor posiciona.',
      'shop.name': 'Nombre comercial', 'shop.legal': 'Razón social', 'shop.cif': 'CIF / NIF',
      'shop.stand': 'Nave y puesto', 'shop.stand.hint': 'Ej.: Nave 12 · Local 4',
      'shop.street': 'Calle', 'shop.city': 'Población', 'shop.zip': 'Código postal',
      'shop.region': 'Provincia', 'shop.country': 'País',
      'shop.geo': 'Coordenadas', 'shop.geo.hint': 'Latitud, longitud. Ayuda a salir en el mapa.',
      'shop.phone': 'Teléfono', 'shop.whatsapp': 'WhatsApp', 'shop.whatsapp.hint': 'Con prefijo internacional, ej.: 34600111222',
      'shop.email': 'Correo', 'shop.web': 'Sitio web', 'shop.instagram': 'Instagram',
      'shop.hours': 'Horario', 'shop.logo': 'Logotipo',
      'shop.langs': 'Idiomas del catálogo', 'shop.deflang': 'Idioma principal',
      'shop.sec.id': 'Identidad', 'shop.sec.addr': 'Dirección', 'shop.sec.contact': 'Contacto',
      'shop.sec.b2b': 'Condiciones mayorista', 'shop.sec.langs': 'Idiomas',

      // B2B
      'b2b.currency': 'Moneda', 'b2b.vat': 'Precios con IVA incluido',
      'b2b.minTotal': 'Pedido mínimo (importe)', 'b2b.minPacks': 'Pedido mínimo (packs)',
      'b2b.hide': 'Ocultar precios al público',
      'b2b.hide.hint': 'Los precios se cifran en el catálogo. Sin el código no existen, ni siquiera en el código fuente.',
      'b2b.code': 'Código profesional', 'b2b.code.hint': 'Se lo das a tus clientes mayoristas.',
      'b2b.showRrp': 'Mostrar PVP recomendado', 'b2b.showUnit': 'Mostrar precio por unidad',
      'b2b.payment': 'Notas de pago y envío',

      // Categorías
      'cats.title': 'Categorías', 'cats.sub': 'Cada categoría genera su propia página indexable. Ponles nombres que la gente busque.',
      'cats.new': 'Nueva categoría', 'cats.name': 'Nombre', 'cats.desc': 'Descripción',
      'cats.gender': 'Público', 'cats.empty': 'Aún no hay categorías. Crea la primera.',
      'cats.cover': 'Imagen de portada',
      'gender.women': 'Mujer', 'gender.men': 'Hombre', 'gender.unisex': 'Unisex', 'gender.kids': 'Niño',

      // Productos
      'prod.title': 'Productos', 'prod.sub': 'Arrastra para reordenar. El orden se respeta en el catálogo.',
      'prod.new': 'Nuevo producto', 'prod.empty': 'Aún no hay productos. Añade el primero o arrastra fotos aquí.',
      'prod.ref': 'Referencia', 'prod.name': 'Nombre', 'prod.desc': 'Descripción',
      'prod.cat': 'Categoría', 'prod.material': 'Tejido', 'prod.care': 'Cuidados',
      'prod.origin': 'Origen', 'prod.season': 'Temporada', 'prod.gender': 'Público',
      'prod.photos': 'Fotos', 'prod.photos.hint': 'La primera es la principal. Arrastra para reordenar.',
      'prod.curve': 'Curva de tallas', 'prod.pack': 'Unidades por pack',
      'prod.pricePack': 'Precio por pack', 'prod.priceUnit': 'Precio por unidad',
      'prod.rrp': 'PVP recomendado', 'prod.moq': 'Mínimo (packs)',
      'prod.colors': 'Colores', 'prod.stock': 'Disponibilidad',
      'prod.featured': 'Destacado', 'prod.active': 'Visible en el catálogo',
      'prod.badges': 'Etiquetas', 'prod.search': 'Buscar por nombre o referencia…',
      'prod.filter.all': 'Todas', 'prod.count': '{n} productos',
      'prod.sec.basic': 'Datos básicos', 'prod.sec.photos': 'Fotos',
      'prod.sec.pricing': 'Packs y precios', 'prod.sec.detail': 'Detalles', 'prod.sec.seo': 'SEO',
      'prod.autoUnit': 'calculado: {v}',
      'stock.in': 'Disponible', 'stock.low': 'Últimas unidades', 'stock.out': 'Agotado', 'stock.preorder': 'Bajo pedido',
      'badge.new': 'Novedad', 'badge.sale': 'Oferta', 'badge.top': 'Más vendido',

      // Curvas y colores
      'curve.title': 'Curvas de tallas', 'curve.sub': 'Defínelas una vez y reutilízalas en todos los productos.',
      'curve.new': 'Nueva curva', 'curve.label': 'Nombre', 'curve.total': '{n} uds/pack',
      'color.title': 'Colores', 'color.new': 'Nuevo color',

      // Diseño
      'des.title': 'Diseño', 'des.sub': 'Todo lo que cambies se ve al instante en la vista previa.',
      'des.presets': 'Estilos predefinidos', 'des.scheme': 'Modo', 'des.custom': 'Personalizado',
      'scheme.light': 'Claro', 'scheme.dark': 'Oscuro', 'scheme.auto': 'Automático',
      'des.sec.color': 'Color', 'des.sec.glass': 'Cristal', 'des.sec.bg': 'Fondo',
      'des.sec.type': 'Tipografía', 'des.sec.layout': 'Composición', 'des.sec.motion': 'Movimiento',
      'des.accent': 'Color principal', 'des.accent2': 'Color secundario',
      'des.tint': 'Tinte del cristal', 'des.opacity': 'Opacidad', 'des.blur': 'Desenfoque',
      'des.saturate': 'Saturación', 'des.radius': 'Redondeo', 'des.border': 'Brillo del borde',
      'des.shadow': 'Sombra', 'des.grain': 'Grano',
      'des.realBlur': 'Cristal real en las tarjetas',
      'des.realBlur.hint': 'Más bonito, pero pesado con muchos productos. Se desactiva solo si hay más de 40 visibles.',
      'des.bgKind': 'Tipo de fondo', 'des.bgFrom': 'Color inicial', 'des.bgTo': 'Color final',
      'des.bgAngle': 'Ángulo', 'des.bgImage': 'Imagen de fondo', 'des.bgOverlay': 'Oscurecer imagen',
      'bg.mesh': 'Malla', 'bg.gradient': 'Degradado', 'bg.solid': 'Liso', 'bg.image': 'Imagen',
      'shadow.none': 'Sin sombra', 'shadow.soft': 'Suave', 'shadow.deep': 'Profunda',
      'des.font': 'Tipografía', 'des.baseSize': 'Tamaño base', 'des.scale': 'Escala de títulos',
      'des.tracking': 'Espaciado', 'des.gridMin': 'Ancho de tarjeta', 'des.gap': 'Separación',
      'des.cardShape': 'Forma de tarjeta', 'des.aspect': 'Formato de foto',
      'shape.rounded': 'Redondeada', 'shape.soft': 'Suave', 'shape.sharp': 'Recta', 'shape.pill': 'Cápsula',
      'des.showPrices': 'Mostrar precios', 'des.showCurve': 'Mostrar curva de tallas',
      'des.anim': 'Animaciones', 'des.lift': 'Elevar al pasar el ratón',
      'des.reduced': 'Respetar «reducir movimiento»',

      // SEO
      'seo.title': 'SEO', 'seo.sub': 'Rellena esto y tu catálogo aparecerá en Google. Es lo que separa una web bonita de una web que vende.',
      'seo.base': 'Dirección web', 'seo.base.hint': 'Ej.: https://modaejemplo.es — imprescindible para posicionar.',
      'seo.siteTitle': 'Título del sitio', 'seo.siteDesc': 'Descripción',
      'seo.og': 'Imagen para redes sociales', 'seo.robots': 'Permitir indexación',
      'seo.noindex': 'Ocultar a los buscadores', 'seo.keywords': 'Palabras clave',
      'seo.preview': 'Así se verá en Google', 'seo.audit': 'Revisión',
      'seo.score': 'Puntuación', 'seo.allgood': 'Todo correcto. Tu catálogo está listo para posicionar.',
      'seo.sec.site': 'Datos del sitio', 'seo.sec.audit': 'Qué falta',
      'seo.chars': '{n} caracteres',

      // Exportar
      'exp.title': 'Exportar', 'exp.sub': 'Dos formatos. El sitio web posiciona en Google; el archivo único se manda por WhatsApp.',
      'exp.site': 'Sitio web para subir a internet',
      'exp.site.desc': 'Carpeta ZIP con páginas por producto, sitemap, datos estructurados y fotos optimizadas. Súbelo a cualquier hosting.',
      'exp.single': 'Catálogo en un solo archivo',
      'exp.single.desc': 'Un HTML que se abre con doble clic y se manda por WhatsApp o correo. Lleva búsqueda, filtros y pedido.',
      'exp.bundle': 'Copia de seguridad del proyecto',
      'exp.bundle.desc': 'Guarda todo (fotos incluidas) en un archivo .liquidstand para seguir otro día o en otro ordenador.',
      'exp.json': 'Solo los datos (JSON)',
      'exp.json.desc': 'Sin fotos. Útil para copias rápidas.',
      'exp.go': 'Generar', 'exp.building': 'Generando…',
      'exp.est': 'Tamaño aproximado: {v}',
      'exp.pages': '{n} páginas · {i} imágenes',
      'exp.locked': 'Requiere licencia',
      'exp.tooBig': 'El archivo único quedaría en {v}, por encima del límite de {max}. Reduce la calidad o marca menos productos como destacados.',
      'exp.quality': 'Calidad de imagen', 'exp.budget': 'Límite de tamaño',
      'exp.langs': 'Idiomas a exportar',
      'exp.done': 'Listo. Revisa tu carpeta de descargas.',
      'exp.sec.opts': 'Opciones',

      // Medios
      'media.drop': 'Suelta las fotos aquí',
      'media.processing': 'Procesando fotos… {i} de {n}',
      'media.added': '{n} fotos añadidas',
      'media.dup': '{n} repetidas, reutilizadas',
      'media.storage': 'Almacenamiento: {used} de {quota}',
      'media.tooMany': 'Se han omitido {n} archivos que no son imágenes.',

      // Licencia
      'lic.title': 'Licencia', 'lic.demo': 'Versión de demostración',
      'lic.demoInfo': 'Puedes montar el catálogo entero y exportarlo en un archivo con marca de agua. La exportación del sitio web se activa con la licencia.',
      'lic.name': 'Nombre del titular', 'lic.name.hint': 'Tal y como aparece en la factura.',
      'lic.key': 'Clave', 'lic.activate': 'Activar',
      'lic.ok': 'Licencia activa: {name}', 'lic.tier': 'Nivel: {tier}',
      'lic.bad': 'La clave no es válida para ese nombre. Revisa que estén escritos igual que en la factura.',
      'lic.limitProducts': 'La versión de demostración permite {n} productos. Activa la licencia para añadir más.',
      'lic.limitCats': 'La versión de demostración permite {n} categorías.',
      'lic.limitLangs': 'Tu licencia incluye {n} idioma(s).',
      'lic.needed': 'Esta función necesita licencia.',
      'tier.demo': 'Demostración', 'tier.basic': 'Básico', 'tier.pro': 'Pro', 'tier.brand': 'Marca',

      // Varios
      'ask.deleteProduct': '¿Eliminar «{name}»?',
      'ask.deleteCat': '¿Eliminar la categoría «{name}»? Los productos no se borran.',
      'ask.reset': '¿Empezar de cero? Se perderá el catálogo actual.',
      'ask.newCatalog': '¿Empezar un catálogo nuevo?',
      'ask.newCatalogInfo': 'Se borrarán las prendas y las fotos actuales. Se conservan las curvas de tallas y los colores. Guarda una copia antes si quieres conservar este catálogo.',
      'ok.newCatalog': 'Catálogo nuevo. Empieza por los datos de la tienda.',
      'ask.irreversible': 'Esta acción no se puede deshacer.',
      'err.open': 'No se ha podido abrir el archivo: {msg}',
      'err.newer': 'Ese proyecto se creó con una versión más nueva de Liquidstand.',
      'ok.saved': 'Proyecto guardado',
      'ok.copied': 'Copiado',
      'undo': 'Deshacer',
      'all': 'Todos', 'none': 'Ninguno', 'optional': 'opcional',
      'lang.of': 'Idioma', 'perLang': 'Se rellena por idioma',
      'auto': 'Automático', 'auto.from': 'Se genera solo a partir de {src}',
    },

    zh: {
      'app.tagline': '时尚批发目录',
      'lang.es': '西班牙语', 'lang.zh': '中文', 'lang.en': '英语',

      'nav.shop': '店铺', 'nav.cats': '分类', 'nav.products': '产品',
      'nav.design': '设计', 'nav.seo': 'SEO', 'nav.export': '导出',
      'nav.score': 'SEO 评分',

      'act.new': '新建', 'act.open': '打开', 'act.save': '保存', 'act.export': '导出',
      'act.add': '添加', 'act.cancel': '取消', 'act.close': '关闭',
      'act.delete': '删除', 'act.duplicate': '复制', 'act.done': '完成',
      'act.apply': '应用', 'act.reset': '重置', 'act.confirm': '确认',
      'act.edit': '编辑', 'act.back': '返回', 'act.unlock': '激活许可证',

      'save.saved': '已保存', 'save.saving': '保存中…', 'save.dirty': '未保存',

      'shop.title': '您的店铺', 'shop.sub': '这些信息会显示在目录中并用于本地 SEO。填写越完整，排名越好。',
      'shop.name': '商号', 'shop.legal': '公司名称', 'shop.cif': '税号',
      'shop.stand': '仓库与档口', 'shop.stand.hint': '例如：12 号仓 · 4 号铺',
      'shop.street': '街道', 'shop.city': '城市', 'shop.zip': '邮编',
      'shop.region': '省份', 'shop.country': '国家',
      'shop.geo': '坐标', 'shop.geo.hint': '纬度，经度。有助于在地图上显示。',
      'shop.phone': '电话', 'shop.whatsapp': 'WhatsApp', 'shop.whatsapp.hint': '需含国际区号，例如：34600111222',
      'shop.email': '邮箱', 'shop.web': '网站', 'shop.instagram': 'Instagram',
      'shop.hours': '营业时间', 'shop.logo': '标志',
      'shop.langs': '目录语言', 'shop.deflang': '主要语言',
      'shop.sec.id': '基本信息', 'shop.sec.addr': '地址', 'shop.sec.contact': '联系方式',
      'shop.sec.b2b': '批发条件', 'shop.sec.langs': '语言',

      'b2b.currency': '货币', 'b2b.vat': '价格含税',
      'b2b.minTotal': '最低订单金额', 'b2b.minPacks': '最低订单件数',
      'b2b.hide': '对公众隐藏价格',
      'b2b.hide.hint': '价格在目录中经过加密。没有密码就不存在，源代码里也看不到。',
      'b2b.code': '专业客户密码', 'b2b.code.hint': '提供给您的批发客户。',
      'b2b.showRrp': '显示建议零售价', 'b2b.showUnit': '显示单件价格',
      'b2b.payment': '付款与运输说明',

      'cats.title': '分类', 'cats.sub': '每个分类都会生成可被搜索引擎收录的页面。请使用客户会搜索的名称。',
      'cats.new': '新建分类', 'cats.name': '名称', 'cats.desc': '描述',
      'cats.gender': '适用人群', 'cats.empty': '还没有分类，先创建一个。',
      'cats.cover': '封面图片',
      'gender.women': '女装', 'gender.men': '男装', 'gender.unisex': '中性', 'gender.kids': '童装',

      'prod.title': '产品', 'prod.sub': '拖动可排序，目录中会保持同样的顺序。',
      'prod.new': '新建产品', 'prod.empty': '还没有产品。添加第一个，或把照片拖到这里。',
      'prod.ref': '货号', 'prod.name': '名称', 'prod.desc': '描述',
      'prod.cat': '分类', 'prod.material': '面料', 'prod.care': '洗涤说明',
      'prod.origin': '产地', 'prod.season': '季节', 'prod.gender': '适用人群',
      'prod.photos': '照片', 'prod.photos.hint': '第一张为主图。拖动可排序。',
      'prod.curve': '尺码配比', 'prod.pack': '每包件数',
      'prod.pricePack': '每包价格', 'prod.priceUnit': '单件价格',
      'prod.rrp': '建议零售价', 'prod.moq': '起订包数',
      'prod.colors': '颜色', 'prod.stock': '库存状态',
      'prod.featured': '推荐', 'prod.active': '在目录中显示',
      'prod.badges': '标签', 'prod.search': '按名称或货号搜索…',
      'prod.filter.all': '全部', 'prod.count': '{n} 个产品',
      'prod.sec.basic': '基本信息', 'prod.sec.photos': '照片',
      'prod.sec.pricing': '包装与价格', 'prod.sec.detail': '详细信息', 'prod.sec.seo': 'SEO',
      'prod.autoUnit': '自动计算：{v}',
      'stock.in': '有货', 'stock.low': '库存不多', 'stock.out': '售罄', 'stock.preorder': '预订',
      'badge.new': '新款', 'badge.sale': '特价', 'badge.top': '热销',

      'curve.title': '尺码配比', 'curve.sub': '设置一次即可在所有产品中重复使用。',
      'curve.new': '新建配比', 'curve.label': '名称', 'curve.total': '{n} 件/包',
      'color.title': '颜色', 'color.new': '新建颜色',

      'des.title': '设计', 'des.sub': '所有修改都会立即显示在预览中。',
      'des.presets': '预设风格', 'des.scheme': '模式', 'des.custom': '自定义',
      'scheme.light': '浅色', 'scheme.dark': '深色', 'scheme.auto': '自动',
      'des.sec.color': '颜色', 'des.sec.glass': '玻璃质感', 'des.sec.bg': '背景',
      'des.sec.type': '字体', 'des.sec.layout': '版式', 'des.sec.motion': '动效',
      'des.accent': '主色', 'des.accent2': '辅助色',
      'des.tint': '玻璃色调', 'des.opacity': '不透明度', 'des.blur': '模糊',
      'des.saturate': '饱和度', 'des.radius': '圆角', 'des.border': '边缘光泽',
      'des.shadow': '阴影', 'des.grain': '颗粒',
      'des.realBlur': '卡片使用真实玻璃效果',
      'des.realBlur.hint': '更好看，但产品多时会卡。超过 40 个可见产品时会自动关闭。',
      'des.bgKind': '背景类型', 'des.bgFrom': '起始颜色', 'des.bgTo': '结束颜色',
      'des.bgAngle': '角度', 'des.bgImage': '背景图片', 'des.bgOverlay': '压暗图片',
      'bg.mesh': '网格渐变', 'bg.gradient': '渐变', 'bg.solid': '纯色', 'bg.image': '图片',
      'shadow.none': '无阴影', 'shadow.soft': '柔和', 'shadow.deep': '浓重',
      'des.font': '字体', 'des.baseSize': '基础字号', 'des.scale': '标题比例',
      'des.tracking': '字距', 'des.gridMin': '卡片宽度', 'des.gap': '间距',
      'des.cardShape': '卡片形状', 'des.aspect': '照片比例',
      'shape.rounded': '圆角', 'shape.soft': '柔和', 'shape.sharp': '直角', 'shape.pill': '胶囊',
      'des.showPrices': '显示价格', 'des.showCurve': '显示尺码配比',
      'des.anim': '动画', 'des.lift': '悬停上浮',
      'des.reduced': '遵循「减少动效」设置',

      'seo.title': 'SEO', 'seo.sub': '填好这里，您的目录才会出现在 Google 上。这是「好看的网站」和「能卖货的网站」之间的区别。',
      'seo.base': '网址', 'seo.base.hint': '例如：https://modaejemplo.es — 排名必需。',
      'seo.siteTitle': '网站标题', 'seo.siteDesc': '网站描述',
      'seo.og': '社交分享图片', 'seo.robots': '允许被搜索引擎收录',
      'seo.noindex': '对搜索引擎隐藏', 'seo.keywords': '关键词',
      'seo.preview': 'Google 上的显示效果', 'seo.audit': '检查',
      'seo.score': '评分', 'seo.allgood': '一切就绪，您的目录已经可以参与排名了。',
      'seo.sec.site': '网站信息', 'seo.sec.audit': '待完善',
      'seo.chars': '{n} 个字符',

      'exp.title': '导出', 'exp.sub': '两种格式：网站用于在 Google 上排名，单文件用于通过 WhatsApp 发送。',
      'exp.site': '可上传的网站',
      'exp.site.desc': 'ZIP 压缩包，含每个产品的页面、站点地图、结构化数据和优化后的图片。可上传到任意主机。',
      'exp.single': '单文件目录',
      'exp.single.desc': '双击即可打开的 HTML，可通过 WhatsApp 或邮件发送。自带搜索、筛选和下单功能。',
      'exp.bundle': '项目备份',
      'exp.bundle.desc': '把所有内容（含照片）保存为 .liquidstand 文件，方便改天或换电脑继续。',
      'exp.json': '仅数据（JSON）',
      'exp.json.desc': '不含照片，适合快速备份。',
      'exp.go': '生成', 'exp.building': '生成中…',
      'exp.est': '预计大小：{v}',
      'exp.pages': '{n} 个页面 · {i} 张图片',
      'exp.locked': '需要许可证',
      'exp.tooBig': '单文件将达到 {v}，超过 {max} 的上限。请降低图片质量或减少推荐产品数量。',
      'exp.quality': '图片质量', 'exp.budget': '大小上限',
      'exp.langs': '要导出的语言',
      'exp.done': '完成，请查看下载文件夹。',
      'exp.sec.opts': '选项',

      'media.drop': '把照片拖到这里',
      'media.processing': '正在处理照片… 第 {i} / {n} 张',
      'media.added': '已添加 {n} 张照片',
      'media.dup': '{n} 张重复，已复用',
      'media.storage': '存储空间：{used} / {quota}',
      'media.tooMany': '已跳过 {n} 个非图片文件。',

      'lic.title': '许可证', 'lic.demo': '演示版',
      'lic.demoInfo': '您可以完整搭建目录并导出带水印的单文件。购买许可证后即可导出网站。',
      'lic.name': '持有人姓名', 'lic.name.hint': '需与发票上完全一致。',
      'lic.key': '密钥', 'lic.activate': '激活',
      'lic.ok': '许可证已激活：{name}', 'lic.tier': '级别：{tier}',
      'lic.bad': '该密钥与此姓名不匹配。请核对是否与发票上完全一致。',
      'lic.limitProducts': '演示版最多 {n} 个产品。激活许可证后可添加更多。',
      'lic.limitCats': '演示版最多 {n} 个分类。',
      'lic.limitLangs': '您的许可证包含 {n} 种语言。',
      'lic.needed': '此功能需要许可证。',
      'tier.demo': '演示', 'tier.basic': '基础版', 'tier.pro': '专业版', 'tier.brand': '品牌版',

      'ask.deleteProduct': '删除「{name}」？',
      'ask.deleteCat': '删除分类「{name}」？产品不会被删除。',
      'ask.reset': '重新开始？当前目录将会丢失。',
      'ask.newCatalog': '要新建一个目录吗？',
      'ask.newCatalogInfo': '当前的商品和照片将被删除，尺码配比和颜色会保留。如需保存当前目录，请先导出备份。',
      'ok.newCatalog': '已新建目录。请先填写店铺信息。',
      'ask.irreversible': '此操作无法撤销。',
      'err.open': '无法打开文件：{msg}',
      'err.newer': '该项目由更新版本的 Liquidstand 创建。',
      'ok.saved': '项目已保存',
      'ok.copied': '已复制',
      'undo': '撤销',
      'all': '全部', 'none': '无', 'optional': '选填',
      'lang.of': '语言', 'perLang': '按语言分别填写',
      'auto': '自动', 'auto.from': '根据{src}自动生成',
    },

    en: {
      'app.tagline': 'Wholesale fashion catalogues',
      'lang.es': 'Spanish', 'lang.zh': 'Chinese', 'lang.en': 'English',

      'nav.shop': 'Shop', 'nav.cats': 'Categories', 'nav.products': 'Products',
      'nav.design': 'Design', 'nav.seo': 'SEO', 'nav.export': 'Export',
      'nav.score': 'SEO score',

      'act.new': 'New', 'act.open': 'Open', 'act.save': 'Save', 'act.export': 'Export',
      'act.add': 'Add', 'act.cancel': 'Cancel', 'act.close': 'Close',
      'act.delete': 'Delete', 'act.duplicate': 'Duplicate', 'act.done': 'Done',
      'act.apply': 'Apply', 'act.reset': 'Reset', 'act.confirm': 'Confirm',
      'act.edit': 'Edit', 'act.back': 'Back', 'act.unlock': 'Activate licence',

      'save.saved': 'Saved', 'save.saving': 'Saving…', 'save.dirty': 'Unsaved',

      'shop.title': 'Your shop', 'shop.sub': 'This information appears in the catalogue and feeds local SEO. The more complete, the better you rank.',
      'shop.name': 'Trading name', 'shop.legal': 'Legal name', 'shop.cif': 'Tax ID',
      'shop.stand': 'Unit and stand', 'shop.stand.hint': 'e.g. Unit 12 · Stand 4',
      'shop.street': 'Street', 'shop.city': 'City', 'shop.zip': 'Post code',
      'shop.region': 'Province', 'shop.country': 'Country',
      'shop.geo': 'Coordinates', 'shop.geo.hint': 'Latitude, longitude. Helps you appear on the map.',
      'shop.phone': 'Phone', 'shop.whatsapp': 'WhatsApp', 'shop.whatsapp.hint': 'With country code, e.g. 34600111222',
      'shop.email': 'Email', 'shop.web': 'Website', 'shop.instagram': 'Instagram',
      'shop.hours': 'Opening hours', 'shop.logo': 'Logo',
      'shop.langs': 'Catalogue languages', 'shop.deflang': 'Main language',
      'shop.sec.id': 'Identity', 'shop.sec.addr': 'Address', 'shop.sec.contact': 'Contact',
      'shop.sec.b2b': 'Wholesale terms', 'shop.sec.langs': 'Languages',

      'b2b.currency': 'Currency', 'b2b.vat': 'Prices include VAT',
      'b2b.minTotal': 'Minimum order (amount)', 'b2b.minPacks': 'Minimum order (packs)',
      'b2b.hide': 'Hide prices from the public',
      'b2b.hide.hint': 'Prices are encrypted in the catalogue. Without the code they do not exist, not even in the source.',
      'b2b.code': 'Trade access code', 'b2b.code.hint': 'You give this to your wholesale customers.',
      'b2b.showRrp': 'Show recommended retail price', 'b2b.showUnit': 'Show unit price',
      'b2b.payment': 'Payment and shipping notes',

      'cats.title': 'Categories', 'cats.sub': 'Each category gets its own indexable page. Name them the way people search.',
      'cats.new': 'New category', 'cats.name': 'Name', 'cats.desc': 'Description',
      'cats.gender': 'Audience', 'cats.empty': 'No categories yet. Create the first one.',
      'cats.cover': 'Cover image',
      'gender.women': 'Women', 'gender.men': 'Men', 'gender.unisex': 'Unisex', 'gender.kids': 'Kids',

      'prod.title': 'Products', 'prod.sub': 'Drag to reorder. The catalogue keeps the same order.',
      'prod.new': 'New product', 'prod.empty': 'No products yet. Add the first one, or drag photos here.',
      'prod.ref': 'Reference', 'prod.name': 'Name', 'prod.desc': 'Description',
      'prod.cat': 'Category', 'prod.material': 'Fabric', 'prod.care': 'Care',
      'prod.origin': 'Origin', 'prod.season': 'Season', 'prod.gender': 'Audience',
      'prod.photos': 'Photos', 'prod.photos.hint': 'The first one is the main image. Drag to reorder.',
      'prod.curve': 'Size curve', 'prod.pack': 'Units per pack',
      'prod.pricePack': 'Price per pack', 'prod.priceUnit': 'Price per unit',
      'prod.rrp': 'Recommended retail price', 'prod.moq': 'Minimum (packs)',
      'prod.colors': 'Colours', 'prod.stock': 'Availability',
      'prod.featured': 'Featured', 'prod.active': 'Visible in the catalogue',
      'prod.badges': 'Labels', 'prod.search': 'Search by name or reference…',
      'prod.filter.all': 'All', 'prod.count': '{n} products',
      'prod.sec.basic': 'Basics', 'prod.sec.photos': 'Photos',
      'prod.sec.pricing': 'Packs and pricing', 'prod.sec.detail': 'Details', 'prod.sec.seo': 'SEO',
      'prod.autoUnit': 'calculated: {v}',
      'stock.in': 'In stock', 'stock.low': 'Low stock', 'stock.out': 'Sold out', 'stock.preorder': 'To order',
      'badge.new': 'New', 'badge.sale': 'Sale', 'badge.top': 'Best seller',

      'curve.title': 'Size curves', 'curve.sub': 'Define once, reuse across every product.',
      'curve.new': 'New curve', 'curve.label': 'Name', 'curve.total': '{n} units/pack',
      'color.title': 'Colours', 'color.new': 'New colour',

      'des.title': 'Design', 'des.sub': 'Everything you change shows up instantly in the preview.',
      'des.presets': 'Presets', 'des.scheme': 'Mode', 'des.custom': 'Custom',
      'scheme.light': 'Light', 'scheme.dark': 'Dark', 'scheme.auto': 'Auto',
      'des.sec.color': 'Colour', 'des.sec.glass': 'Glass', 'des.sec.bg': 'Background',
      'des.sec.type': 'Typography', 'des.sec.layout': 'Layout', 'des.sec.motion': 'Motion',
      'des.accent': 'Primary colour', 'des.accent2': 'Secondary colour',
      'des.tint': 'Glass tint', 'des.opacity': 'Opacity', 'des.blur': 'Blur',
      'des.saturate': 'Saturation', 'des.radius': 'Corner radius', 'des.border': 'Edge glow',
      'des.shadow': 'Shadow', 'des.grain': 'Grain',
      'des.realBlur': 'Real glass on cards',
      'des.realBlur.hint': 'Prettier, but heavy with many products. Switches off automatically above 40 visible cards.',
      'des.bgKind': 'Background type', 'des.bgFrom': 'Start colour', 'des.bgTo': 'End colour',
      'des.bgAngle': 'Angle', 'des.bgImage': 'Background image', 'des.bgOverlay': 'Darken image',
      'bg.mesh': 'Mesh', 'bg.gradient': 'Gradient', 'bg.solid': 'Solid', 'bg.image': 'Image',
      'shadow.none': 'None', 'shadow.soft': 'Soft', 'shadow.deep': 'Deep',
      'des.font': 'Typeface', 'des.baseSize': 'Base size', 'des.scale': 'Heading scale',
      'des.tracking': 'Letter spacing', 'des.gridMin': 'Card width', 'des.gap': 'Gap',
      'des.cardShape': 'Card shape', 'des.aspect': 'Photo ratio',
      'shape.rounded': 'Rounded', 'shape.soft': 'Soft', 'shape.sharp': 'Square', 'shape.pill': 'Pill',
      'des.showPrices': 'Show prices', 'des.showCurve': 'Show size curve',
      'des.anim': 'Animations', 'des.lift': 'Lift on hover',
      'des.reduced': 'Respect "reduce motion"',

      'seo.title': 'SEO', 'seo.sub': 'Fill this in and your catalogue shows up on Google. It is what separates a pretty site from one that sells.',
      'seo.base': 'Web address', 'seo.base.hint': 'e.g. https://example.com — required for ranking.',
      'seo.siteTitle': 'Site title', 'seo.siteDesc': 'Site description',
      'seo.og': 'Social sharing image', 'seo.robots': 'Allow indexing',
      'seo.noindex': 'Hide from search engines', 'seo.keywords': 'Keywords',
      'seo.preview': 'How it looks on Google', 'seo.audit': 'Checks',
      'seo.score': 'Score', 'seo.allgood': 'All good. Your catalogue is ready to rank.',
      'seo.sec.site': 'Site details', 'seo.sec.audit': "What's missing",
      'seo.chars': '{n} characters',

      'exp.title': 'Export', 'exp.sub': 'Two formats. The website ranks on Google; the single file goes out over WhatsApp.',
      'exp.site': 'Website ready to upload',
      'exp.site.desc': 'ZIP with per-product pages, sitemap, structured data and optimised photos. Upload it to any host.',
      'exp.single': 'Single-file catalogue',
      'exp.single.desc': 'One HTML that opens on double-click and sends over WhatsApp or email. Includes search, filters and ordering.',
      'exp.bundle': 'Project backup',
      'exp.bundle.desc': 'Saves everything, photos included, in a .liquidstand file so you can carry on another day or on another computer.',
      'exp.json': 'Data only (JSON)',
      'exp.json.desc': 'No photos. Handy for quick backups.',
      'exp.go': 'Generate', 'exp.building': 'Generating…',
      'exp.est': 'Approximate size: {v}',
      'exp.pages': '{n} pages · {i} images',
      'exp.locked': 'Licence required',
      'exp.tooBig': 'The single file would be {v}, above the {max} limit. Lower the quality or mark fewer products as featured.',
      'exp.quality': 'Image quality', 'exp.budget': 'Size limit',
      'exp.langs': 'Languages to export',
      'exp.done': 'Done. Check your downloads folder.',
      'exp.sec.opts': 'Options',

      'media.drop': 'Drop the photos here',
      'media.processing': 'Processing photos… {i} of {n}',
      'media.added': '{n} photos added',
      'media.dup': '{n} duplicates, reused',
      'media.storage': 'Storage: {used} of {quota}',
      'media.tooMany': 'Skipped {n} files that are not images.',

      'lic.title': 'Licence', 'lic.demo': 'Demo version',
      'lic.demoInfo': 'You can build the whole catalogue and export a watermarked single file. Website export unlocks with the licence.',
      'lic.name': 'Licence holder', 'lic.name.hint': 'Exactly as it appears on the invoice.',
      'lic.key': 'Key', 'lic.activate': 'Activate',
      'lic.ok': 'Licence active: {name}', 'lic.tier': 'Tier: {tier}',
      'lic.bad': 'That key is not valid for this name. Check both match the invoice exactly.',
      'lic.limitProducts': 'The demo allows {n} products. Activate your licence to add more.',
      'lic.limitCats': 'The demo allows {n} categories.',
      'lic.limitLangs': 'Your licence includes {n} language(s).',
      'lic.needed': 'This feature needs a licence.',
      'tier.demo': 'Demo', 'tier.basic': 'Basic', 'tier.pro': 'Pro', 'tier.brand': 'Brand',

      'ask.deleteProduct': 'Delete "{name}"?',
      'ask.deleteCat': 'Delete the category "{name}"? Products are kept.',
      'ask.reset': 'Start over? The current catalogue will be lost.',
      'ask.newCatalog': 'Start a new catalogue?',
      'ask.newCatalogInfo': 'The current garments and photos will be deleted. Size curves and colours are kept. Save a backup first if you want to keep this catalogue.',
      'ok.newCatalog': 'New catalogue. Start with the shop details.',
      'ask.irreversible': 'This cannot be undone.',
      'err.open': 'Could not open the file: {msg}',
      'err.newer': 'That project was created with a newer version of Liquidstand.',
      'ok.saved': 'Project saved',
      'ok.copied': 'Copied',
      'undo': 'Undo',
      'all': 'All', 'none': 'None', 'optional': 'optional',
      'lang.of': 'Language', 'perLang': 'Filled in per language',
      'auto': 'Automatic', 'auto.from': 'Generated automatically from {src}',
    },
  };

  var current = 'es';

  LS.i18n = {
    langs: ['es', 'zh', 'en'],
    dict: DICT,

    get lang() { return current; },

    set: function (lang) {
      if (DICT[lang]) current = lang;
      document.documentElement.lang = current === 'zh' ? 'zh-Hans' : current;
      return current;
    },

    /** Traduce. Cae al espanol y luego a la propia clave, nunca a vacio. */
    t: function (key, vars) {
      var s = DICT[current][key];
      if (s == null) s = DICT.es[key];
      if (s == null) return key;
      if (vars) {
        s = s.replace(/\{(\w+)\}/g, function (m, k) {
          return vars[k] != null ? vars[k] : m;
        });
      }
      return s;
    },

    /** Nombre nativo del idioma, para los selectores. */
    native: function (lang) {
      return { es: 'Español', zh: '中文', en: 'English' }[lang] || lang;
    },

    /** Rellena todo [data-i18n] dentro de un arbol. */
    apply: function (root) {
      var scope = root || document;
      scope.querySelectorAll('[data-i18n]').forEach(function (el) {
        el.textContent = LS.i18n.t(el.getAttribute('data-i18n'));
      });
      scope.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
        el.placeholder = LS.i18n.t(el.getAttribute('data-i18n-ph'));
      });
      scope.querySelectorAll('[data-i18n-title]').forEach(function (el) {
        el.title = LS.i18n.t(el.getAttribute('data-i18n-title'));
      });
    },
  };
})();
