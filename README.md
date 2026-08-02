# Liquidstand

Generador de catálogos «liquid glass» para **moda mayorista**, pensado para venderse
puerta a puerta en los polígonos de **Cobo Calleja (Fuenlabrada)** a tiendas de moda
rápida de mujer, con algo de hombre.

El cliente típico tiene nave y puesto, enseña la ropa con fotos sueltas por WhatsApp y no
tiene ninguna presencia web. Liquidstand le genera dos cosas:

1. **Un sitio web optimizado para SEO**, listo para subir a cualquier hosting.
2. **Un archivo HTML único** que abre con doble clic y manda por WhatsApp o correo.

Todo ocurre en el navegador del cliente. Sin servidor, sin base de datos, sin cuentas y
**sin conexión a internet**: se demuestra desde un USB en una nave sin wifi.

---

## Puesta en marcha

```bash
npm install      # solo para las pruebas (Playwright); la app no tiene dependencias
npm run build    # genera dist/
npm test         # ZIP + humo + extremo a extremo (necesita Chromium)
```

`node build.js --watch` reconstruye al guardar. Para desarrollar, abre
`dist/liquidstand.html` directamente desde `file://`: es exactamente el mismo archivo que
recibe el cliente, así que nunca se escapa un fallo que solo exista en la versión
construida.

### Qué genera el build

| Archivo | Para qué |
|---|---|
| `dist/liquidstand.html` | **El producto.** Un solo archivo, doble clic y funciona. |
| `dist/venta.html` | Página de venta con los tres precios. |
| `dist/licencias.html` | **Uso interno.** Generador de claves. No se entrega. |

---

## Antes de vender: cambia el secreto

Abre `src/js/license.js` y sustituye `SALT_PARTS` por un secreto tuyo:

```js
var SALT_PARTS = ['CAMBIA', '-', 'ESTO', '-liquidstand-v1'];
```

Mientras siga el marcador, cualquiera que lea el código puede fabricarse licencias.
Después vuelve a ejecutar `node build.js`: el editor y el generador de claves comparten
el mismo fuente, así que quedan sincronizados solos.

**Sobre la protección, sin engañarse:** el programa entero viaja en un HTML legible.
Quien sepa abrir las herramientas del navegador se salta la licencia en un minuto. Esto
es un disuasorio y un contrato social, no un DRM. Lo que protege el ingreso de verdad es
que el comprador es un tendero que le ha pagado a una persona que se plantó en su nave, y
que el soporte y las actualizaciones vienen de esa persona. Por eso el nombre del titular
aparece en el pie de cada catálogo exportado: esa vinculación vale más que cualquier
ofuscación.

### Niveles

| Nivel | Precio | Incluye |
|---|---|---|
| Demostración | — | 20 productos, 8 categorías, 1 idioma, archivo único con marca de agua |
| Básico | 149 € | Ilimitado, 1 idioma, web con portada y categorías |
| Pro | 299 € | + ES/ZH/EN + una página por producto (lo que de verdad posiciona) |
| Marca | 490 € | + sin la mención a Liquidstand en el pie |

La demostración **sí exporta** el archivo único, con marca de agua. Es el mecanismo de
venta: el tendero se va de la reunión con su catálogo real ya montado en el móvil,
queriendo la versión limpia. Lo que se reserva a la licencia es la exportación del sitio
web, que es la función que se cobra.

---

## Arquitectura

Los fuentes son modulares; `build.js` los inlina en un único HTML. No hay bundler ni
dependencias, y el orden de los módulos es una lista explícita en `build.js`.

```
src/
  index.html          armazón con los marcadores <!--@css--> y <!--@js-->
  css/                tokens · glass · app     (cromo del editor)
  catalog/            catalog.css · catalog.js (el catálogo generado)
  js/
    sha256.js         SHA-256 y HMAC a mano
    i18n.js           textos del editor en ES/ZH/EN
    model.js          esquema, migraciones y catálogo de demostración
    media.js          IndexedDB + redimensionado por canvas
    store.js          estado, autoguardado y deshacer
    theme.js          presets y themeToCss()
    license.js        validación offline
    zip.js            escritor y lector ZIP
    csv.js            importación masiva desde Excel
    seo.js            JSON-LD, sitemap, robots y auditoría
    render.js         renderizador del catálogo
    exporter.js       las cuatro exportaciones
    ui/               paneles del editor
  sales/ tools/       página de venta y generador de claves
```

### Decisiones que conviene conocer antes de tocar nada

**Sin módulos ES.** `<script type="module">` está bloqueado por CORS bajo `file://`. Todo
el código son scripts clásicos que cuelgan de un único global `LS`, concatenados en el
orden declarado en `build.js`. No es un apaño: es lo único que funciona al abrir el
archivo con doble clic.

**Las fotos van a IndexedDB, nunca al JSON.** `localStorage` (~5 MB) no da ni para diez
fotos. El proyecto guarda solo identificadores, así que un catálogo de 200 prendas en tres
idiomas ronda los 300 kB y el autoguardado es instantáneo. Comprobado con
`npm run probe`: IndexedDB **sí** funciona bajo `file://` (≈827 MB de cuota).

**Un solo renderizador para las dos salidas.** `render.js` alimenta a la vez la vista
previa del editor y el sitio exportado. Lo único que cambia entre modos es `ctx.asset()`:
rutas relativas para el sitio, data URIs para el archivo único. Si hubiera dos
implementaciones, divergirían a la tercera semana y el cliente vería una cosa en la vista
previa y otra en lo que sube.

**El cristal, por capas.** Un cristal creíble necesita cuatro cosas, no una: desenfoque
del fondo, tinte propio, canto especular y grano. Encima de eso, `.c-glass::after` monta un
**canto refractante**: un anillo con su propio `backdrop-filter`, recortado con
`mask-composite: exclude`, que desenfoca y aclara más justo en el filo, como el vidrio real.
El reflejo sigue al puntero mediante `--mx`/`--my`, declaradas con `@property` para que
puedan *interpolarse* (sin eso el brillo salta en vez de deslizarse) y animadas en un
barrido al pasar por encima.

**Pero el cristal de verdad solo en cuatro sitios.** `backdrop-filter` sobre 200 tarjetas
deja un portátil de tienda por debajo de 10 fps. Las tarjetas llevan cristal falso y el
desenfoque real se reserva para la cabecera, la barra de filtros, el visor y los paneles.
El seguimiento del puntero es una sola escucha delegada que ilumina un elemento cada vez,
agrupada en `requestAnimationFrame`, y limitada a punteros finos: en táctil el «hover» se
queda pegado tras el toque.

**Los precios van cifrados, no ocultos con CSS.** `display:none` es teatro: el competidor
abre el código fuente. Los importes se cifran con una clave derivada del código
profesional, de modo que sin el código no hay nada que revelar porque no están en el
archivo. Hay una prueba que lo verifica contra los valores reales del proyecto.

**El tema se adapta a los dos esquemas.** El interruptor claro/oscuro está en la cabecera
de todos los catálogos y mucha gente lleva el móvil en oscuro, así que un preset claro
acabará viéndose en oscuro sí o sí. `adaptBg()` y `adaptGlass()` conservan el tono y
ajustan la luminosidad; hay una prueba que mide el contraste de las 16 combinaciones de
preset × esquema.

---

## Qué sabe hacer

**Crear.** Importación masiva desde el Excel que el mayorista ya tiene: `csv.js` traga
punto y coma, decimales con coma, miles con punto y el BOM que antepone Excel, reconoce
alias de columna en tres idiomas y crea de paso las categorías, curvas y colores que
falten. Reimportar el mismo archivo **actualiza y conserva las fotos**, que es el caso real
de «cambio precios y lo vuelvo a subir». También se pueden soltar 200 fotos de golpe: si el
nombre lleva la referencia (`VF-1042_2.jpg`), cada una cae en su prenda. Y hay selección
múltiple con edición por lotes, incluida una subida o bajada de precios en porcentaje.

**Personalizar.** Ocho estilos de partida más los que el cliente guarde como suyos;
tipografía de titulares y de texto por separado; tres disposiciones de tarjeta (texto
debajo, superpuesto o mínimo); control del canto, el reflejo y el destello del cristal; y
marca de agua sobre las fotos al exportar —solo al exportar: quemarla en el original sería
irreversible— con posición, tamaño, transparencia y modo repetido en diagonal.

## Pruebas

```bash
npm run test:zip      # conformidad del ZIP contra unzip, zipinfo y python zipfile
npm run test:csv      # importación: formatos de Excel español, curvas, alias, errores
npm run test:smoke    # el editor arranca desde file:// sin errores
npm run test:e2e      # licencia, exportaciones, SEO, contraste y capturas
npm run probe         # qué APIs hay disponibles bajo file://
```

La prueba que más vale de todas es la de **cero peticiones externas**: se aplica al
editor, al sitio exportado y al archivo único. Es la regresión que arruinaría una
demostración en una nave sin wifi, y es trivial de automatizar.

También se comprueba que las **333 claves de interfaz existen en los tres idiomas**: una
que falte no rompe nada, cae al español y pasa desapercibida hasta que un cliente chino se
encuentra media herramienta en un idioma que no lee, que es justo el diferencial del
producto.

El ZIP se valida con extractores de verdad, no con el propio lector: `unzip -t`,
`zipinfo -v` y `zipfile.testzip()` de Python, incluyendo archivos de 0 bytes, nombres
CJK, 1000 entradas (aritmética de desplazamientos) y un reloj de 1970 (portátil con la
pila de la BIOS gastada).

## Límites conocidos

- **Sin ZIP64.** Un catálogo no se acerca a los 4 GB; si se superara, se lanza un error
  claro en vez de emitir un archivo corrupto.
- **El archivo único no escala a catálogos enormes.** El presupuesto son 12 MB, que dan
  para unas 60-80 prendas. Por encima, la respuesta honesta es «manda el enlace al sitio
  web», y el editor avisa del tamaño *antes* de generar.
- **Sin AVIF.** Chrome dice que lo codifica y devuelve un PNG; se usa WebP con reserva a
  JPEG.
- **Categorías planas.** Sin anidamiento, que duplicaría la lógica de sitemap y migas de
  pan a cambio de poco.

---

`MONO.html` y `BILLCO` son artefactos anteriores del repositorio y no tienen relación con
Liquidstand.
