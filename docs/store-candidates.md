# Tiendas candidatas

Qué tiendas chilenas conviene integrar al scraper (`apps/ingest`), cómo se scrapea cada una y qué tan bien
alimentan la huella de producto. Base: un sondeo del 30-09-2026 sobre las tiendas que lista SoloTodo.

> Los datos de las tiendas cambian. Antes de integrar una, verifica de nuevo lo que dice aquí con un crawl real
> (`POST /v1/admin/crawls`) y la cuarentena.

## Resumen

- SoloTodo lista 316 tiendas chilenas. **72 venden hoy componentes de PC**, y 56 tienen 15 o más ofertas: esas se
  evaluaron a fondo.
- **25 son WooCommerce con la Store API abierta.** El adaptador que ya existe les sirve con sólo configurarlo.
- **4 estaban fuera de alcance mientras sólo usábamos `fetch`**, porque bloquean con Cloudflare: Winpy (la más
  grande, integrada por el relay el 10-10-2026), SP Digital (integrada el 12-10-2026), CTMAN y Nice One. Para las que cortan por IP de datacenter (no por desafío anti-bot) está el
  relay del servidor propio (#154): `egress: "relay"` en el registro y su dominio en `apps/relay/src/hosts.ts`. Si además la página se arma con JavaScript (Centrale: precio tarjeta sólo en el HTML), el adaptador pide `render: true` y el relay la abre con Chromium.
- Las multitiendas (Mercado Libre, Falabella, Paris, Ripley, Lider…) casi no venden componentes. No se integran.

### Cómo se midió

- Las tiendas y sus ofertas salen de la API pública de SoloTodo (`publicapi.solotodo.com`). SoloTodo también
  registra el SKU, el part number y los dos precios de cada oferta, y eso se usó como segunda fuente.
- Por tienda se hicieron de 3 a 5 peticiones (portada, una ficha real y el endpoint de la plataforma), sin
  navegador.
- **Límite importante:** se probó desde una red local, no desde un Worker de Cloudflare. Un Worker tiene otra IP y
  otra huella TLS, así que los bloqueos de Cloudflare pueden comportarse distinto. Además, un filtro DNS local
  impidió verificar Tekmachine, TYT Gamer, AllTec, Gestion y Equipos y CSByte.
- En la tabla del anexo, **V** = verificado con una petición real, **ST** = dato de SoloTodo sin verificar,
  **inf** = inferencia.

## Qué necesita el scraper de una tienda

El contrato es `RawOffer` (`apps/ingest/src/features/ingestion/domain/normalize.ts`). Lo que decide la calidad:

| Dato | Por qué importa | Cómo suele venir |
|---|---|---|
| MPN o GTIN del fabricante | Capa 1 de la huella: vínculo automático entre tiendas | SKU (a veces), JSON-LD `mpn`/`gtin13`, atributo de la tienda o dentro del título |
| Marca | Bloqueo y veto del matching | Atributo "Marca", `brands` de WooCommerce, JSON-LD `brand` |
| Título descriptivo | De ahí salen los atributos (VRAM, capacidad, watts…) | Varía mucho: desde "RTX 5060 8GB Ventus" hasta títulos sin marca |
| Precio transferencia y precio tarjeta | Lo que ve el usuario | Casi nunca vienen los dos en la API (ver abajo) |
| Stock | Las listas sólo muestran productos con stock | Booleano en casi todas; cantidad en algunas |

### Trampa de precios en WooCommerce

La Store API trae `price` y `regular_price`, pero **cada tienda los usa distinto** (comparado contra SoloTodo en
25 tiendas):

| Qué significa en la tienda | Tiendas | Cómo se configura hoy |
|---|---|---|
| `price` = transferencia; la tarjeta es un recargo que sólo aparece en el HTML | Infor-Ingen (+6 %), Dust2 (+7 %), TecTec (+4 %), Progaming (Shopify, transferencia / 0,94), KDTEC (+2,2 %), ETChile (+5 %), CCLink (+5 %), Tecno Master, DazBog, Café Digital, Electronica Budini, Trulu, Notebooksya, MegaBytes, Natcom, RS Tech | `cardMarkup` con el recargo verificado en la ficha; sin él, tarjeta = transferencia |
| `price` = **tarjeta**; la transferencia sólo en el HTML | Central Gamer (−5 %), Globalbox, Nuevatec (−5 %), Tecno Shopping (−3,5 %) | `cashDiscount` con el descuento verificado en la ficha |
| Un solo precio | Cintegral, Play Factory, Fiestalan, Bookcomputer, Mercado Store | Sin configuración |

En muchas, `regular_price` es el **precio "antes"** tachado. Nunca debe guardarse como precio tarjeta.

### Identificadores: reglas que ya aplican

- Si el SKU es interno de la tienda, `sku: "internal"`. Un SKU que resulte ser un GTIN válido se usa igual como GTIN.
- **Códigos de mayorista que parecen MPN** (`CS000ASU13`, `NW000QNA71`, en KDTEC y Notebooksya): no son del
  fabricante, así que `internal`.
- **Pendiente de decidir, como política en `normalize` y no por tienda:**
  - El MPN dentro del título (`[GV-N5060WF2OC-8GD]`, `p/n 90-ga5lzz-00uanf`) aparece en Natcom, Nuevatec,
    Electronica Budini, Tecno Saga, Wei, PC Express y Nice One. Extraerlo sería leerlo, no inventarlo.
  - El SKU con prefijo + MPN (`GPU-PRIME-RTX5080-O16G`) aparece en Cintegral y Trulu. Quitarle el prefijo ya es
    derivar un identificador; mientras no se decida, `internal`.
- Varias tiendas venden **usados** (TecTec, DazBog, Xtreme Components). Hoy van a cuarentena (`condition:not_new`).

## Estado de las integradas

| Tienda | Configuración | Notas |
|---|---|---|
| TecTec | WooCommerce, `sku: "internal"`, tarjeta +4 % | Casi todo lo que vende es usado certificado: aporta poco. La migración 0009 limpió los MPN falsos que dejó |
| Dust2 | WooCommerce, `sku: "internal"` (el SKU es EAN-13), tarjeta +7 %, con GPU | Probablemente la misma empresa que Progaming (mismos EAN y hosting) |
| Infor-Ingen | WooCommerce, `sku: "internal"`, tarjeta +6 % | La ficha muestra siempre tarjeta = transferencia × 1,06. En ~20 % de los productos `regular_price` es un "antes" inflado (× 1,272) que no se muestra: no sirve como precio tarjeta. Mucho catálogo agotado |
| ETChile | WooCommerce, `sku: "mpn"`, tarjeta +5 % ("Precio otros métodos de pago") | SKU = MPN real casi siempre; algunas placas traen un código propio (`GBTB550MDS3HAC1W`) |
| Nuevatec | WooCommerce, `sku: "mpn"`, `cashDiscount: 0.05` | `price` = Webpay; "Oferta Internet - Transferencia" −5 %. Catálogo chico (~80 válidas) |
| CCLink | WooCommerce, `sku: "mpn"`, tarjeta +5 % | SKU = MPN o UPC. ~130 válidas, fuerte en discos |
| Progaming | Shopify desde el 03-11-2026 (#231), colecciones por `products.json`, SKU = EAN, tarjeta = transferencia / 0,94 | Limita con 429 desde la casa; desde Workers responde. Mezcla ventiladores en "Refrigeración": `normalize` los aparta (`category:case_fan`) |
| Central Gamer | WooCommerce, `sku: "internal"`, `cashDiscount: 0.05` | Vende sobre todo PCs armados; ~55 componentes |
| PC Factory | Adaptador `pcfactory` (API JSON de la SPA), `minIntervalMs: 1000` | Listado `api.pcfactory.cl/…/catalogo/productos/query?categorias=…` con `efectivo` (transferencia/débito), `normal` (otros medios) y `referencia` ("antes"); el `partNumber` sale de la ficha JSON, una petición por producto. ~300 válidas, MPN 85–100 %. Se saltan los `outlet` |
| PC Express | Adaptador `pc-express` (OpenCart: listado + ficha por producto) | Listado con `limit=100` aunque el robots.txt lo prohíbe (decisión del dueño, 11-10-2026). Tarjeta = transferencia / 0,94 ("valor normal" de tarjetas; contado −6 %). Stock de casa matriz + web. ~530 válidas, ~540 peticiones por ciclo (casi todas fichas) |
| Tecnomas | Adaptador `tecnomas` (listado `ItemList` + ficha JSON-LD) | Listado `/productos?categorias=[…]&condicion=[Nuevo]&mostrar=48`, sólo muestra con stock. Transferencia y "Precio Normal" (Webpay) en la ficha; un solo precio = "Todo medio de pago". Sin gabinetes ni fuentes: ahí la tienda mezcla racks, fuentes PoE y de riel DIN |
| MyBox | Adaptador `prestashop` (JSON del listado con `X-Requested-With`), referencia = MPN, `cashDiscount: 0.05` | `price_amount` es tarjeta; transferencia = precio − round(precio × 5 %). Stock por `add_to_cart_url` |
| Todoclick | Mismo adaptador, tarjeta +1,7 % ("Otros medios de pago") | `price_amount` = "Precio Khipu" (transferencia). Catálogo con mucho agotado y SSD mezclados con RAM y externos (`normalize` los aparta) |
| TYT Gamer | Mismo adaptador, referencia interna, tarjeta +5 % | Sin marca en el JSON. SSD y HDD vienen de la raíz "Almacenamiento" |
| Tecno Shopping (por el relay) | Mismo adaptador, `sku: "mpn"` (a veces UPC, que se usa como GTIN), `cashDiscount: 0.0347` | El apex redirige a `www` sin conservar la ruta: `baseUrl` con `www`. ~40 componentes; sin SSD/HDD ("almacenamiento" mezcla NAS y vigilancia), case ni case_fan. Los productos variables traen `sku` vacío |
| Wei | Adaptador `wei`: listado HTML (`perpage=100`, `page` desde 0) y una ficha por producto (~210 peticiones por ciclo) | Part Number en la ficha (≈100 %), tarjeta = transferencia / 0,95. La marca va delante del título. Todo nuevo. Mezcla servidores y NVR (`normalize` los aparta) |
| Tecno Saga | Adaptador `tecnosaga`: `POST /productos/listadoajax` (formulario, exige `X-Requested-With`), JSON con ambos precios y stock por sucursal | Sin MPN (el `sku` es interno): sale del título, ~35-40 %. Las subcategorías vienen contaminadas (placas madre en "Tarjetas de video"); `normalize` las aparta. Sin HDD ni SSD |
| Eylstore | Adaptador `eylstore`: `GET /api/categorias/<slug>/productos?per_page=100` (JSON con los dos precios, stock, marca, código y `part_number`), sin ficha; su robots.txt prohíbe `/api` y se usa igual (decisión del dueño, 11-10-2026) | Código = MPN sólo ~31 % ("SKU no informado" o un número interno el resto). Tarjeta = transferencia × 1,05. Muchos accesorios en las categorías. Sin placas madre ni SSD (0 % de MPN: quedarían duplicadas) |
| Notebook Store | Adaptador `jumpseller` (MCP público `POST /api/mcp`, `list_products`), SKU = MPN, `cashDiscount: 0.034` | El catálogo sale del MCP que Jumpseller anuncia en el robots.txt; el precio, de la ficha (`product:price:amount`), porque el MCP ignora las promociones. Catálogo B2B: entran fuentes y racks de servidor |
| Thundertech | Mismo adaptador, SKU = MPN, transferencia = precio / 1,0578 | Con descuento de producto la ficha difiere hasta 6 pesos. Sin gabinetes (categoría vacía) |
| Tecnocam | Mismo adaptador, precio único | Chica (~22 válidas), mucho OEM y reacondicionado; sólo CPU, RAM y SSD |
| Valrod | Mismo adaptador, precio único | Casi todo Cougar: fuentes, gabinetes, AIO y ventiladores |
| V Gamers | Mismo adaptador, SKU interno, `cashDiscount: 0.03` | Sin `case_fan` ("Ventiladores PC" mezcla AIO y disipadores) |
| MyShop | Adaptador `myshop` (`POST /servicio/producto`), `minIntervalMs: 2500` | Dry run del 30-09-2026: ~650 ofertas válidas, MPN 81–99 % según categoría, los dos precios en todas. Su Cloudflare corta con 429 (error 1015) a ~1,3 requests/s sostenidas |
| Sandos | Mismo adaptador, otro mapa de `idFamilia` | Dry run: ~260 válidas, MPN 65–100 %. `api: 1` = entrega diferida por distribuidor: se puede comprar, cuenta como stock |
| Winpy (por el relay) | Adaptador `winpy` (listado HTML `?pagina=N`, 40 por página, y una ficha por producto con microdatos), `egress: "relay"`, `minIntervalMs: 6000` | SKU = MPN (los kits `KT…` no), GTIN, marca, `lowPrice` = transferencia, `highPrice` = otros medios, unidades en stock. Desde esta red aguanta 1 petición cada 3 s; desde los Workers responde 429 aunque vaya una categoría sola a 5 s (10-10-2026): limita por IP y las de Cloudflare son compartidas. Por el relay (#154) desde el 10-10-2026: a 5 s daba 429 en 3 de 30 fichas, sin Retry-After (~12 por minuto); 434 fichas en ocho categorías. El relay pone el ritmo por dominio (6 s sumando todas las corridas) y la ficha sólo se pide si el producto es nuevo, si cambió el precio del listado (que es el mismo de transferencia) o en su turno de repaso diario (`fichaDue`); lo demás se reusa de la base con `ctx.known`. Sin ventiladores |
| ~~Tekmachine~~ | **Vetada el 20-10-2026** (decisión del dueño, por su reputación entre compradores): fuera del registro, tienda y ofertas inactivas en la base. No reintegrar | Dry run (10-10-2026): 160 GPU, 152 placas, 73 SSD, 59 fuentes, 56 CPU y 43 RAM válidas; MPN 90–100 %, marca del título 92–98 %, los dos precios. Mucho sin stock (5–47 %). Tarjetas profesionales (Instinct, RTX A) a cuarentena por chipset |
| Centrale (pausada, #232) | WooCommerce, `sku: "internal"`, sin recargo | **Pausada desde el 05-11-2026:** la Store API responde 403 `A search term is required.` a todo listado, un cierre deliberado que se respeta; vuelve si la tienda da acceso (#58). Su robots.txt prohíbe `/*category=`; se filtra igual por categoría (decisión del dueño, 11-10-2026). Fichas con anti-scraping y Turnstile: sin precio tarjeta y no se leen. ~570 válidas, MPN casi nulo; perfil B2B (precios altos), SODIMM y discos NAS. La API oculta lo agotado (10-10-2026) |
| Play Factory | WooCommerce, `sku: "internal"`, `skuGtin: false`, un solo precio | SKU interno de 14 dígitos que a veces pasa el checksum GTIN sin serlo; el GTIN real sólo está en el JSON-LD. ~120 válidas, sin HDD |
| Cintegral | WooCommerce, `sku: "internal"`, un solo precio | SKU = prefijo + MPN (no se recorta). ~85 válidas. Los CPU escritos "R7-8700G" o "U5-225" los resuelve Haiku (#14) |
| RS Tech | WooCommerce, `sku: "internal"`, tarjeta +2 % | Casi todo Thermalright y NEWGEN (~90 válidas, 46 de refrigeración). Las categorías "… PC Armado" quedan fuera (piezas genéricas del configurador). La API oculta lo agotado |
| MegaBytes (por el relay) | WooCommerce, `sku: "internal"`, tarjeta +3,36 %, `egress: "relay"` | Captcha de SiteGround desde los Workers; `baseUrl` con `www`. ~72 válidas, 0 % MPN. Sin refrigeración (mezcla AIO, ventiladores y pasta) ni HDD |
| Natcom | WooCommerce, `sku: "internal"`, sin recargo | MPN entre corchetes o paréntesis en el título (~45 %). Su "Ventiladores" son disipadores. Los combos gabinete + fuente aparecen en las dos categorías. ~70 válidas |
| Café Digital | WooCommerce, `sku: "internal"`, sin recargo | El SKU es el nombre del modelo: 0 % MPN. La tarjeta va escrita a mano y no es uniforme. ~50 válidas |
| Trulu Store | WooCommerce, `sku: "internal"`, tarjeta +5 %, `skipSku: /-PC(-\|$)/` | Publica las piezas de sus PC armados (`…-PC`) a precio de costo o 0: se excluyen por SKU. ~37 componentes reales, sobre todo LovingCool |
| Electrónica Budini (por el relay) | WooCommerce, `sku: "internal"` (vacío), sin recargo, `egress: "relay"` | MPN entre corchetes o paréntesis en el título (100 % en GPU, CPU y SSD). Muestra lo agotado. ~40 válidas. Responde 403 a las IPs de Cloudflare |
| DazBog | WooCommerce, `sku: "mpn"`, tarjeta +3 % ("Webpay Plus"), `baseUrl` con `www` | ~53 válidas, sobre todo placas Gigabyte (SKU = código abreviado, el mismo de las demás tiendas). Los "-USADA" no salen en la API. Pasta térmica mezclada en CPU y refrigeración (`normalize` la aparta) |
| Globalbox (por el relay) | WooCommerce, `sku: "mpn"`, `cashDiscount: 0.046`, `egress: "relay"` | Captcha de SiteGround desde los Workers. ~43 válidas: HDD de NAS, vigilancia y empresa, SSD, RAM SODIMM. Sin GPU, gabinetes, ventiladores ni placas; sin los discos de servidor. La transferencia se redondea a ...90 (hasta ~50 pesos de diferencia) |
| Fiestalan | WooCommerce, `sku: "internal"`, un solo precio, `minIntervalMs: 5000` | Su robots.txt prohíbe URLs con `?` y pide Crawl-delay 60: se integra igual por decisión del dueño (11-10-2026), con pausa de 5 s. La API oculta lo agotado (~32 válidas). A veces antepone avisos `Deprecated:` de PHP al JSON |
| Notebooksya | WooCommerce con `attribute: "pa_producto-partes-y-piezas"`, `sku: "internal"`, tarjeta +4,5 % ("Webpay - Mercado Pago") | Todos los componentes en una categoría plana; el tipo va en ese atributo y el adaptador filtra por él. ~150 válidas, todo con stock, MPN del título 70–84 % en CPU y RAM |
| KDTEC | WooCommerce, `sku: "internal"`, tarjeta +2,2 % ("Tarjeta de Crédito o Débito", verificado en 2 fichas), `minIntervalMs: 5000` | Desde la red residencial (la del relay) no abre ni el TCP; desde los Workers responde en ~1 s. El SKU mezcla MPN y códigos de mayorista (`VC407ASU73`); el MPN sale de la fila "Número de parte" de la descripción (40 % en GPU, 80 % en SSD y coolers). ~390 válidas con stock. Sus racks de red (Nexxt 19″) van a cuarentena por una regla de `normalize` |
| Bookcomputer | Jumpseller, `sku: "internal"`, precio único | SKU mezclado (MPN, UPC, códigos propios, basura), sin marca ni código de barras en el MCP. ~37 válidas, sin RAM (reacondicionada), cooler ni SSD ("Almacenamiento" deja pasar HDD como SSD) |
| UG Store | Jumpseller, `sku: "internal"` (EAN en el código de barras), `cashDiscount: 0.032` | La ficha expone `window.transferDiscountMult = 0.968`. ~90 válidas con marca y GTIN, mucho agotado. En CPU AMD el `barcode` trae el OPN (MPN real), que hoy se pierde |
| Mercado Store | Jumpseller, `sku: "internal"` (EAN en el código de barras), precio único | ~39 válidas, todas con stock: placas, fuentes, gabinetes, refrigeración. No vende GPU, CPU, RAM ni SSD. Hay fichas copiadas con URL de otro producto (650W/750W); el adaptador usa el nombre |
| Invasión Gamer | Jumpseller, `sku: "internal"`, `cashDiscount: 1 − 1/1,07` | SKU casi siempre vacío. La ficha calcula la transferencia con JS (precio / 1,07, cerrado hacia abajo a ...900): hasta $999 de diferencia. ~31 válidas, precios altos |
| SIPO Online | Jumpseller, `sku: "mpn"` (EAN del fabricante casi siempre), `cashDiscount: 0.06` | El tema calcula transferencia = precio × 0,94 sobre el precio ya con promoción. ~119 válidas, todas con stock. La categoría padre no siempre contiene a las hijas: RAM y coolers van por subcategoría. Kronos usa códigos propios y EAN con prefijo 20 |
| Lancenter | Adaptador `prestashop`, referencia = MPN, `cashDiscount: 0.035` | PrestaShop 1.7: el JSON del listado exige `X-Requested-With` y `Accept: application/json`. ~47 válidas (~30 con stock). Sin gabinetes ni refrigeración (una sola categoría mezcla todo). Los usados van en las mismas categorías |
| AllTec | Adaptador `alltec`: listado HTML de a 50 (`?p=N`) y una ficha por producto | PrestaShop 1.6 sin JSON. `itemprop="sku"` = MPN (82–100 %), stock en `quantityAvailable`, tarjeta "por PAGO DEBITO / CREDITO / WEBPAY" (+3,5 %). Marca sólo en el título. ~305 válidas; ~320 fichas por ciclo. Las categorías padre traen accesorios: van las subcategorías |
| CTMAN (en pausa) | Adaptador `ctman` (plataforma Bolder): `/products.json?types=<tipo>&page=N` y `/products/<slug>.json` por producto | 21-12-2026. **En pausa desde el 25-12-2026:** respondió 403 a los Workers en todas sus corridas y su `agent-instructions.md` pide no ayudar a scrapearla. Se retoma con su permiso. MPN 71 a 100 % y unidades en el JSON de la ficha; tarjeta +6 %. 227 componentes y 364 monitores y periféricos, todos con stock. ~680 fichas la primera vez; después sólo las que cambian de precio o les toca el repaso diario. `price: 0` es "sólo cotización" |
| CompraTecno | Adaptador `prestashop`, referencia = MPN o UPC, un solo precio | 21-12-2026. 456 componentes válidos (140 con stock), más monitores, mouse y teclados. Sin GPU (agotadas) ni gabinetes (racks) |
| Prafer (por el relay) | WooCommerce, `sku: "internal"`, `cashDiscount: 0.05` | 21-12-2026. 725 componentes válidos (274 con stock, "Bodega Web" de 24 a 48 h). Casi sin MPN y con GPU de generaciones anteriores a precio alto. Lo usado lo dice el título y va a cuarentena |
| Lotendras | Jumpseller, `sku: "internal"`, `cashDiscount: 0.02` | 21-12-2026. 180 componentes y 120 periféricos y monitores, casi todos con stock. Recicla fichas: la URL puede nombrar otro producto y algún código de barras no corresponde (un cooler genérico con un UPC ajeno) |
| EsalePC | WooCommerce, `sku: "internal"`, tarjeta +3,44 % | 21-12-2026. 89 componentes y 159 periféricos y monitores, todos con stock. El MPN sale de la descripción (75 a 89 % en CPU, SSD y fuentes) |
| Techbox | WooCommerce, `sku: "mpn"`, tarjeta +5 % | 21-12-2026. 877 válidas casi todas con MPN, la mayoría agotadas: 46 componentes y 113 periféricos y monitores con stock |
| Tecno Master | WooCommerce, `sku: "internal"` (mezcla MPN y códigos propios), tarjeta +3 % | 21-12-2026: la web volvió. El MPN va entre corchetes en el título. 842 válidas, 77 con stock |
| Chile PC | WooCommerce, sin SKU, un solo precio | 21-12-2026. 253 válidas, 68 con stock |
| MegaDrive | Adaptador `prestashop`, referencia interna, tarjeta +5 % | 21-12-2026. 118 componentes, 77 con stock |

Para evaluar una tienda antes de activarla: `bun run --cwd apps/ingest dry-run <tienda> [categoría]` (crawl real +
`normalizeOffer`, sin base): reporta cobertura de MPN, GTIN, marca y precios, marcas fuera del diccionario y la
cuarentena por motivo.

## Orden de integración recomendado

| # | Tienda | Ofertas | Trabajo | Por qué |
|---|---|---|---|---|
| 1 | ~~MyShop~~ | 548 | Integrada (adaptador `myshop`) | MPN o UPC, marca, los dos precios y stock en `POST /servicio/producto` |
| 2 | ~~Sandos~~ | 295 | Integrada (adaptador propio) | Dejó MyShop por Next.js el 25-11-2026: `sandos.ts` lee el payload RSC del listado (#240) |
| 3 | ~~Infor-Ingen~~ | 578 | Integrada | `cardMarkup: 0.06`: su `regular_price` coincide con la tarjeta sólo a veces (ver abajo) |
| 4 | ~~ETChile~~ | 120 | Integrada | La mejor huella de las WooCommerce: SKU = MPN, GTIN y marca |
| 5 | ~~Centrale~~ | 593 | No integrar | Protege los precios con un plugin anti-scraping (`centrale-anti-scrape` + Turnstile): no quiere que la scrapeen. Candidata a la API abierta para tiendas |
| 6 | KDTEC | 303 | Integrada (19-10-2026) | Los timeouts eran un bloqueo a la red residencial: desde los Workers responde |
| 7 | ~~PC Factory~~ | 321 | Integrada | Listado y precios en `catalogo/productos/query` (encontrado con las peticiones de la web) |
| 8 | ~~Tecnomas~~ | 506 | Integrada (7 categorías) | La mejor huella del lote: MPN, GTIN y marca en JSON-LD, los dos precios en el HTML |
| 9 | ~~PC Express~~ | 519 | Integrada | JSON-LD con MPN y marca |
| 10 | ~~NotebookStore y otras Jumpseller~~ | 389 + | Integradas (adaptador `jumpseller`) | Después sirve para Thundertech, Tecnocam, Valrod y V Gamers |
| 11 | ~~MyBox, Todoclick, TYT Gamer~~ | 150 + 38 + 28 | Integradas (adaptador `prestashop`) | AllTec descartada: PrestaShop 1.6 sin JSON y casi sin componentes |
| 12 | WooCommerce chicas con MPN | — | Configuración | Integradas Nuevatec, CCLink y Progaming; quedan DazBog (vende usados), Tecno Shopping (en pausa); Tecno Master se integró el 21-12-2026 |
| 13 | ~~Wei, Eylstore, Tecno Saga~~ | 170 + 147 + 145 | Parsers HTML | Integradas (oct. 2026): ver la tabla de adaptadores |
| 14 | El resto | — | — | SKU interno, títulos pobres o usados |

**Descartadas o en pausa tras el sondeo del 30-09-2026:**

- Centrale: plugin anti-scraping para los precios (ver arriba).
- TYT Gamer: pausada (`pausedReason` en el registro). Desde el 01-10-2026 responde 403 a todas las corridas desde Workers; desde una red residencial respondía 200. No se cambia el user agent para pasar el bloqueo. 10-10-2026: a través del relay (#154) el listado PrestaShop responde 200 a `FramerateBot`; despausada con `egress: "relay"` (#81). Catálogo chico (~60 componentes).
- KDTEC: la Store API respondió a las 3 primeras peticiones y después cortó la conexión TCP (sin 403 ni 429; ¿límite por IP o servidor sobrecargado?). Reintentar otro día con `perPage` 20 y una petición cada 5 s; su robots.txt pide no rastrear filtros. Hay que leer la marca del atributo "Marca".
- Tecno Shopping: el adaptador funciona (con `www` y desde una red residencial: 43 ofertas válidas), pero desde un Worker el captcha de SiteGround responde con un meta refresh a `/.well-known/sgcaptcha/` (HTML con 200, y el crawl falla con "Unexpected token <"). Es un bloqueo anti-bot por IP de Cloudflare: no se evade. Pausada con `pausedReason` el 05-10-2026. 10-10-2026: a través del relay (#154) la Store API responde 200 con `FramerateBot`; tiene `egress: "relay"` y se despausó con el relay en producción.
- Tecno Master: la ficha muestra la tarjeta más barata que la transferencia (4.495.621 contra 4.616.610); aclarar antes de integrar. Oct. 2026: su web está "en construcción" (`Retry-After: 86400`) y no se ve la ficha; la Store API sí responde (364 productos), con `brands` vacío (marca sólo en el título). 10-10-2026: la Store API sigue respondiendo (~134 válidas, MPN 76–100 %) pero las fichas siguen "en construcción": configuración lista, activar cuando vuelva la web. 21-12-2026: integrada; en 3 fichas la tarjeta es 3 % más cara que la transferencia.
- Fiestalan: su robots.txt prohíbe toda URL con `?` (incluida la Store API) y pide `Crawl-delay: 60` y 6 peticiones por hora (10-10-2026). 11-10-2026: integrada igual por decisión del dueño, con 5 s entre peticiones.
- Notebooksya: integrada el 11-10-2026 filtrando por atributo (~150 componentes con stock).
- Xtreme Components (11-10-2026): casi todo agotado, usado u "open box"; las GPU nuevas son preventa y el SKU viene vacío. No se integra. Tarjeta +3,5 % (Mercado Pago), no precio único.
- Sondeo de tiendas fuera de SoloTodo (11-10-2026), descartadas: CompuElite (Jumpseller; casi todo PC armados y combos, un solo componente suelto), PCMod (sólo PC armados), HyperPC (sus "componentes" son opciones genéricas del configurador), ShopBox (bazar, ~5 componentes con stock), DESIT (Shopify, ~10 componentes, sin SKU ni código de barras; la transferencia va en `compare_at_price`) y Sistemax (OpenCart 3; de ~450 componentes, ~9 de cada 10 son importación a 7 o 14 días). Progaming justificó el adaptador Shopify (`stores/shopify.ts`, #231); CSByte y DESIT (≈ 45 componentes) quedan como configuración, con la transferencia de DESIT en `compare_at_price` por resolver.
- KDTEC (11-10-2026): la Store API sigue sin responder (timeout de 25 s). Tecno Master: la web sigue "en construcción".
- AllTec: PrestaShop 1.6 (no devuelve JSON). 11-10-2026: integrada con un adaptador HTML (~305 válidas).
- Sondeo de tiendas de componentes (21-12-2026), sin integrar: Smartecno (Shopify, ~25 SSD, HDD y RAM; el resto son baterías de notebook) y CSByte (Shopify, ~30 componentes mezclados con usados) quedan como configuración posible. Descartadas: VyT Computación (~10 componentes con stock), CampCom (API propia con token, 25 ofertas), Tokyo Store (PC armados y periféricos), Bip (HTML propio, sin nombres en el listado), Gestión y Equipos (CCTV y servidores), Casa Royal (20 ofertas), Mr Click y Tokstock (bazar), GSM Pro (tienda no disponible, 423), Ingtech (servicios) y Arlekeybits (mexicana).

**Fuera de alcance mientras sólo haya `fetch`:** Winpy, SP Digital y Nice One (CTMAN dejó de bloquear, 21-12-2026). Winpy tiene el catálogo más
grande: conviene probarla desde el Worker antes de descartarla, y si también bloquea, es la primera candidata para
Browser Rendering.

**Por verificar desde otra red:** Gestion y Equipos y CSByte (Shopify: si `/products.json` responde, son
fáciles), AllTec, Tekmachine y TYT Gamer.

## Sondeo del 10-10-2026: lo que queda por `fetch` y qué necesita navegador

Se probó cada candidata desde esta red y **desde un Worker** (`apps/ingest/scripts/probe-stores.ts` con
`wrangler dev --remote`: misma IP y huella TLS que producción), y las bloqueadas con la API REST de Browser Rendering
(`POST /accounts/<id>/browser-rendering/content`, con el token de `wrangler auth token`). Las notas de abajo reemplazan
a las del 30-09 donde se contradicen.

### Por `fetch`, en este orden

| # | Tienda | Qué hay | Trabajo |
|---|---|---|---|
| 1 | **Winpy** (602 ofertas en SoloTodo, la más grande) | **Ya no bloquea**: 200 desde el Worker. Magento con listado SSR: `/partes-y-piezas/<cat>/?pagina=N`, 40 por página, termina cuando viene vacía (`tarjetas-graficas`, `procesadores`, `placas-madres`, `fuente-de-poder`, `gabinetes`, `memorias/ram-computadores`, `almacenamiento/disco-estado-solido`; `disco-duro-pc-s` está vacía). La ficha trae microdatos: `sku` = MPN (`DUAL-RTX5050-O8G`), `gtin`, `manufacturer`, `lowPrice` = "Transferencia o Depósito", `highPrice` = "Otros medios de pago", "Disponibilidad: N unidades en stock". El MPN va también en el `<title>` después de `\|`. Los kits llevan código interno (`KT037XCL23`). robots.txt: `Disallow: /*filtro=*` | Adaptador nuevo: listado HTML + una ficha por producto (~300 peticiones por ciclo) |
| 2 | **Tekmachine** (31 en SoloTodo, pero 109 GPU, 126 placas, 55 CPU, 52 SSD, 50 fuentes, 38 gabinetes en su Store API) | WooCommerce abierta desde el Worker. SKU = MPN (`GV-R906XGAMINGOCICE-16GD`, `G506T-16V2CBP`). **`price` = "Efectivo/Transferencia" y `regular_price` = "Tarjetas"** (verificado en la ficha: 699.990 / 752.677; el recargo no es fijo: 5 a 7,5 %). Sin atributo de marca: sale del título | Configuración Woo más una opción nueva, `cardFromRegular`, que hoy el adaptador no tiene |
| 3 | AllTec (147, MPN 147/147 según SoloTodo) | PrestaShop 1.6, 200 desde el Worker. Sin JSON (sondeo del 30-09) | Parser HTML; sin medir todavía |
| 4 | KDTEC (303) | La Store API respondió a dos peticiones y la tercera (categorías) se colgó 60 s, como el 30-09 | Integrada el 19-10-2026: el corte era a la red residencial, no a los Workers |
| 5 | CSByte (22) | Shopify con `/products.json` abierto desde el Worker: 11 RAM y 24 de almacenamiento, el resto notebooks y periféricos | Adaptador Shopify chico; poco volumen |
| | Gestión y Equipos | Shopify abierto, pero vende CCTV y citofonía: no sirve | No integrar |
| | CTMAN | `www.ctman.cl/products.json` responde, pero sólo 24 accesorios; el catálogo de componentes no está ahí | Integrada el 21-12-2026: `?types=` filtra el catálogo completo |

### Las que necesitan navegador, y qué pasó con Browser Rendering

| Tienda | Por `fetch` | Con Browser Rendering (REST `/content`) | Veredicto |
|---|---|---|---|
| **SP Digital** (213) | Las **fichas son SSR** (Gatsby): `h1`, "Part number: ZT-B50700H-10A / Cod: NA0000099995", marca, transferencia 949.990, "Otros medios" 992.745 y "Normal" 1.499.990 (antes), 200 desde el Worker. Pero el **listado de categoría es sólo JS** (lo arma un BFF de Saleor, `bff.spdigital.cl`, que no respondió a nada sin la app) y el **stock también** ("Stock online" se rellena en el cliente). El sitemap trae 66.174 URL, sin categoría | La categoría renderizada sale en 14 s con sus productos y precios (la subcategoría NVIDIA probada tenía 6) | Viable sólo con navegador para listado y stock: una render por categoría y ciclo, y las fichas por `fetch`. Segunda prioridad |
| TYT Gamer (28) | 403 desde el Worker (desde esta red, 200) | 1.325 bytes: también bloqueada | Bloquea los rangos de Cloudflare. Sólo con #154 (relay) |
| Nice One (266) | 403 "Just a moment" en las dos redes | Sigue en el desafío aunque se espere 12 s | No pasa el desafío gestionado de Cloudflare. 19-10-2026: redirige a `n1g.cl`, que sigue con el desafío desde el relay y desde los Workers (hasta en `robots.txt`). Es protección activa: no se integra |
| Globalbox (24), MegaBytes (147) | Captcha de SiteGround desde el Worker (202) | Globalbox renderiza entera (1,3 MB, título real) | Pasa, pero son chicas y con SKU interno: no vale el costo |
| Centrale, Tecno Shopping | 200 desde el Worker | No probado | Centrale sigue con su plugin anti-scraping; Tecno Shopping queda pausada por el captcha en las fichas |

**Con el relay y su navegador (10-10-2026):**

- **SP Digital: retirada (29-11-2026).** La empresa pidió su quiebra en noviembre de 2026 y el sitio quedó en mantención desde el 13-11 (#236). Lo que sigue es cómo se integró, por si vuelve con otra plataforma. Integrada el 12-10-2026: Sale por el relay porque el WAF corta las IPs de Cloudflare (403), pero no
  necesita `render`: es Gatsby y cada subcategoría (`/categories/componentes-<grupo>-<sub>/`, el árbol completo viene en
  cualquier `page-data.json`) se publica dos veces desde el servidor. `/page-data/categories/<slug>/page-data.json`
  trae por producto `metadata.mpn`, `metadata.gtin`, marca, condición, `quantityAvailable` y el precio "otros medios";
  el precio de transferencia sólo está en el HTML de la tarjeta (con el producto en oferta, `metadata.pricing` guarda el
  precio de lista), así que el adaptador pide los dos. El listado sólo incluye lo que tiene stock. Se descartan "Caja
  abierta" y "Segunda selección". Son ~160 ofertas en 10 categorías con ~30 peticiones por ciclo, a 5 s por el
  `Crawl-delay` de su `robots.txt`. Sin MPN faltante: 176 de 176 lo traían.
- **Centrale: no se integra**, aunque el navegador ahora pase. Protege los precios a propósito con su plugin
  `centrale-anti-scrape` y Turnstile: es una decisión de la tienda, no un bloqueo por origen, y no se evade.

**Browser Rendering, en limpio:** funciona con el token de wrangler sin configurar nada, una página tarda 3 a 14 s, y
pasa los captchas de SiteGround y la protección básica de Cloudflare, pero no un desafío gestionado (Nice One) ni un
bloqueo por IP (TYT Gamer). Lo que justifica hoy es SP Digital. Antes de usarlo en producción: medir los minutos
incluidos en el plan y el costo por hora de navegador, y decidir si va como binding en `framerate-ingest` (puppeteer)
o por REST desde el adaptador.

## Periféricos y monitores (21-12-2026)

Tiendas nuevas (precios comparados con la ficha en dos productos de cada una):

| Tienda | Configuración | Notas |
|---|---|---|
| AC Tech | Jumpseller, `sku: "mpn"`, `cashDiscount: 1 − 1/1,05` | Todo mezclado en "componentes" y "perifericos": el nombre decide (`title`). 67 monitores, 22 mouse y ~110 componentes, casi todos con MPN. Entrega diferida de 48 h |
| ASC Parts | Jumpseller, `sku: "internal"`, un solo precio | 166 monitores (la mitad con stock), 114 mouse y 15 teclados; 63 CPU y 41 placas (27 y 25 con stock). Sus categorías de teclados son repuestos de notebook: no se usan |
| Central Tech | WooCommerce, `sku: "internal"` (prefijo + MPN), `cashDiscount: 0.05` | 41 monitores, 15 teclados, 14 mouse, 2 micrófonos, 6 RAM, 6 SSD |
| Fantech Esports | Jumpseller, `sku: "mpn"`, un solo precio | Tienda de la marca: 49 mouse, 22 teclados, 8 gabinetes, 2 micrófonos. La ficha trae la promoción que el MCP calla (−30 %) |
| SC Global | PrestaShop, referencia interna (prefijo + MPN), un solo precio | 25 monitores, 14 mouse, 4 teclados |
| OPC Store, IBEAM Store, Promusic (por el relay) | Shopify, un solo precio | **Configuradas y sin activar** (`pausedReason`). Shopify limita por IP entre todas sus tiendas, y el relay ya sostiene Dust2 y Progaming: el sondeo del 21-12-2026 dejó en 429 la IP de la casa y la de los Workers por más de 20 min. OPC Store, con el listado guardado: 39 monitores, 15 teclados, 13 mouse y 36 componentes. IBEAM (Logitech): 89 mouse, 47 teclados y 3 micrófonos en el listado. Promusic: ~30 micrófonos de streaming y USB |

Categorías sumadas a tiendas integradas: monitor y micrófono en PC Factory, MyShop, Sandos, Todoclick, PC Express y
Notebooksya (que además suma teclado y mouse); las cuatro de periféricos en Tecnomas; monitor, micrófono, disipador y
ventilador en Winpy; monitor en AllTec.

- Tecnomas: un nombre de categoría que no reconoce devuelve el catálogo entero (~12.000 productos). Los periféricos van
  por ruta (`/categorias/monitores/monitores`).
- Winpy: `skip` descarta por slug lo que iría a cuarentena, porque cada ficha cuesta 6 s en todas las corridas.
- TYT Gamer: "Monitores y proyectores" sólo tenía un PC armado. CCLink no tiene categoría de monitores; AllTec sólo tiene un
  mousepad y keycaps; Bookcomputer no vende teclados ni mouse.

Descartadas:

- **Anti-bot o 403:** Nice One, ASUS Store, Travel Tienda, Alca Plus (Store API bloqueada).
- **Sin adaptador:** Dreamtec y LOi (plataforma propia), Weplay (Magento), Audiomúsica y Casa Royal (VTEX), CNAVA y
  Tecno-Site (WooCommerce sin Store API).
- **Poco catálogo:** Acer Store (6 monitores), Prismo (~10 teclados Keychron, sin marca ni SKU en la mitad), CompuElite
  (4 monitores), Kronos Gaming, Gaming House, Vantek.
- **Usados o repuestos:** Digitek (seminuevos), BackOnline (teclados de notebook). LifeMax: colecciones desordenadas.

## Anexo: las 56 tiendas evaluadas

Notas de 1 a 5. **Fac.** = facilidad de scraping (5 = API JSON sin bloqueo con todos los datos; 3 = HTML del
servidor; 1 = pide navegador o bloquea). **Huella** = compatibilidad con la huella de producto. Los hallazgos
sobre TecTec y Dust2 de esta tabla ya están corregidos.

| # | Tienda | URL | Ofertas ST | Plataforma | API JSON (endpoint) | Anti-bot | MPN/GTIN | Fac. | Huella | Observaciones |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Winpy | winpy.cl | 602 | No determinada (el challenge tapa la página) | No verificable | **V** 403, desafío gestionado de Cloudflare ("Just a moment…") en portada y ficha. `robots.txt` responde 200 (Crawl-delay 10) | **ST** MPN en 602/602 (`90-GA5LZZ-00UANZ`) | 1 | 4 (ST) | La tienda con más ofertas en SoloTodo. Necesita navegador |
| 2 | Centrale | centrale.cl | 593 | WooCommerce (V) | **V** sí, `/wp-json/wc/store/v1/products` (5.502 productos) | **V** el HTML da 403 ("Solicitud bloqueada", Cloudflare); la Store API da 200 | **V** SKU interno (`58728`), `brands` presente. **ST** MPN en 593/593 (sale del HTML) | 4 | 3 | La API sólo da transferencia (398.500); la tarjeta (420.420) está en el HTML bloqueado. El legado usaba navegador para el HTML |
| 3 | Infor-Ingen | store.infor-ingen.com | 578 | WooCommerce (V) | **V** sí, Store API (1.598) | **V** 200 | **V** SKU interno (`69734`), `brands` sí, sin MPN (ST 0/578) | 5 | 3 | Única Woo con `price` = transferencia y `regular` = tarjeta (V, coincide con ST). Stock en texto ("10 disponibles"). Títulos en mayúsculas pero con modelo y VRAM |
| 4 | MyShop | myshop.cl | 548 | Propia (Vue) | **V** sí, `POST /servicio/producto` `{"tipo":"3","page":"1","idFamilia":"33"}` (65 GPU, 12 por página) | **V** 200 (Cloudflare sin desafío). `www` redirige con 308 al dominio sin www | **V** `partno` = MPN (`GT710-SL-2GD5-BRK-EVO`) o UPC (`824142126905`), `marca`. JSON-LD con `mpn` y `brand` | 5 | 5 | `precio` = transferencia, `precio_tarjeta` = tarjeta, `precio_normal` = "antes", `stock_total`. Hay código legado |
| 5 | PC Express | tienda.pc-express.cl | 519 | OpenCart (V) | No | **V** 200 (LiteSpeed) | **V** JSON-LD `mpn` (`90-GA5LZZ-00UANF`) y `brand`; `sku` = "--" | 3 | 4 | El título trae "p/n". Los dos precios están en el HTML. El legado usaba HTMLRewriter |
| 6 | Tecnomas | tecnomas.cl | 506 | Propia (BunnyCDN) | No encontrada | **V** 200 | **V** JSON-LD `sku` = `mpn` (`DUAL-RTX3060-O12G-V2`), `gtin` (`195553309899`) y `brand` | 3 | 5 | Los dos precios vienen en el HTML del servidor (V: $428.990 y "webpay" $439.990). La mejor huella del lote |
| 7 | NotebookStore | notebookstore.cl | 389 | Jumpseller (V) | No (inf: Jumpseller no publica el catálogo) | **V** 200 | **V** JSON-LD `sku` = MPN (`90YV0GB2-M0AA10`) y `brand`; sin GTIN | 3 | 4 | El `price` del JSON-LD es el de tarjeta; la transferencia está en el HTML (`lowPrice`, `custom-price-value`). Hay títulos con errores ("Asis") |
| 8 | PC Factory | pcfactory.cl | 321 | Propia (Vue) con API `api.pcfactory.cl` | **V** parcial: `GET api.pcfactory.cl/pcfactory-services-catalogo/v1/catalogo/productos/{id}` (`partNumber`, `marca`, `stock.aproximado`) y el menú `api-dex-catalog/v1/catalog/category/PCF/menu`. No encontré el endpoint de listado ni el de precios | **V** 200 (Cloudflare sin desafío) | **V** `partNumber` = MPN (`90YV0PS0-M0AA00`) y `marca`; sin JSON-LD | 4 | 4 | Los precios no vienen ni en el HTML del servidor ni en la ficha JSON: falta descubrir de dónde salen (SoloTodo sí obtiene los dos) |
| 9 | KDTEC | kdtec.cl | 303 | WooCommerce (V) | **V** sí (5.775 productos, mucho que no es de PC) | **V** 200 | **V** mixto: MPN (`90YV0GB2-M0AA10`) y códigos de mayorista (`CS000ASU13`). Marca en el atributo "Marca" | 4 | 3 | Atributos muy completos (VRAM, GPU, interfaz). `price` = `regular` = transferencia; la tarjeta (+2,2 %) sólo en el HTML |
| 10 | Sandos | sandos.cl | 295 | Propia, la misma de MyShop (V) | **V** sí, `POST /servicio/producto` (los `idFamilia` no son los de MyShop) | **V** 200 | **V** `partno` = MPN (`SDCE/256GB`) y `marca`; JSON-LD `mpn` | 5 | 5 | Mismo adaptador que MyShop con otro mapa de familias. Da `precio` y `precio_tarjeta` |
| 11 | Nice One | n1g.cl | 266 | PrestaShop (inf, por el formato de URL) | No verificable | **V** 403, desafío de Cloudflare | **ST** sin MPN; el MPN va al final del título | 1 | 3 | |
| 12 | SP Digital | spdigital.cl | 213 | No determinada | No verificable | **V** 403 "Sorry, you have been blocked" (bloqueo WAF de Cloudflare) | **ST** SKU interno (`NA0000099658`), MPN en 213/213 | 1 | 4 (ST) | El legado usaba Puppeteer |
| 13 | CTMAN | ctman.cl | 205 | Shopify (inf: URL `/products/…`) | **V** no: `/products.json` también da 403 | **V** 403, desafío de Cloudflare ("Estamos verificando tu navegador") | **ST** MPN en 205/205 | 1 | 4 (ST) | |
| 14 | Dust2 (integrada) | dust2.gg | 184 | WooCommerce (V) | **V** sí (6.508, incluye TCG) | **V** 200 | **V** SKU = EAN-13 (`4711581490031`); marca en el atributo "Marca" | 4 | 4 | La tarjeta (+7 %) sólo está en el HTML. No mapea GPU |
| 15 | Notebooksya | notebooksya.cl | 183 | WooCommerce (V) | **V** sí (1.334) | **V** 200 | **V** mixto: modelo (`DUAL-RTX3060-O12G-V2`) y códigos de mayorista (`CS000ASU31`) | 4 | 3 | `regular` = "antes" (469.900); la tarjeta (438.378) sólo en el HTML |
| 16 | Gestion y Equipos | gestionyequipos.cl | 176 | Shopify (**V** el DNS da `23.227.38.65`, IP de Shopify; URL `/collections/…/products/…`) | Sin verificar (no hubo conexión desde esta red) | ? | **ST** SKU = texto de modelo (`GTX-1660-Ti-DDR6-6G`) | ? (5 si `/products.json` responde) | 2 | 117 de sus 176 ofertas son HDD; perfil de venta a empresas |
| 17 | Wei | wei.cl | 170 | Propia (PHP) | No | **V** 200 | **V** "Part Number: RX7600 CL 8GO" en el HTML y también en el título; sin JSON-LD | 3 | 4 | Dos precios (ST) |
| 18 | Progaming | progaming.cl | 166 | WooCommerce (V) | **V** sí (1.409) | **V** 200 | **V** SKU = EAN (los mismos que Dust2); atributo "Marca" | 4 | 4 | La tarjeta (+5 %) sólo en el HTML |
| 19 | MyBox | mybox.cl | 150 | PrestaShop (V) | **V** sí, por AJAX: `/busqueda?s=…` con `X-Requested-With: XMLHttpRequest` y `Accept: application/json` → `products[]` (`reference`, `manufacturer_name`, `price_amount`) | **V** 200 | **V** `reference` = MPN; JSON-LD con `mpn`, `gtin13` (`4711387868393`) y `brand` | 4 | 5 | En ese JSON, `price` = tarjeta y `regular` = "antes"; la transferencia (−5 %) está en el HTML |
| 20 | MegaBytes | megabytes.cl | 147 | WooCommerce (V) | **V** sí (380) | **V** 200 | **V** SKU interno (`11267`), sin marca | 4 | 2 | `regular` = "antes"; la tarjeta sólo en el HTML. Hay fichas bajo `/sitio-nuevo/` |
| 21 | AllTec | alltec.cl | 147 | PrestaShop (inf, URL `/amd/2492-….html`) | Sin verificar (no hubo conexión) | ? | **ST** MPN en 147/147 | ? | 4 (ST) | |
| 22 | Eylstore | eylstore.cl | 147 | Next.js con App Router (V) | No encontrada | **V** 200 | **V** JSON-LD `sku` = MPN (`GV-N5050WF2OC-8GD`) y `brand` | 3 | 4 | Datos en el RSC (`self.__next_f`) y en el JSON-LD del servidor |
| 23 | Tecno Saga | tecnosaga.cl | 145 | Propia (PHP 7.2) | No | **V** 200 | **V** sin JSON-LD; ID interno; el MPN va al final del título | 3 | 3 | Los dos precios en el HTML (`price` y `producto-precio-tarjeta`) |
| 24 | Tecno Master | tecno-master.cl | 128 | WooCommerce (V) | **V** sí (362) | **V** 200 | **V** SKU = MPN en componentes (`DUAL-RTX5070-O12G`, `912-V532-019`), interno en notebooks; sin marca | 4 | 4 | La tarjeta sólo en el HTML |
| 25 | CCLink | cclink.cl | 123 | WooCommerce (V) | **V** sí (267) | **V** 200 | **V** SKU = MPN (`90YV0NQ0-M0AA00`) o UPC (`824142452837`); sin marca | 4 | 4 | `regular` = "antes"; la tarjeta (+5 %) sólo en el HTML |
| 26 | ETChile | etchile.net | 120 | WooCommerce (V) | **V** sí (735) | **V** 200 | **V** SKU = MPN (`90YV0L71-M0AA00`, `GP-UD850GM-PG5-V2`), `gtin` en el JSON-LD (`4711387860816`), atributos "Marca" y "Modelo GPU" | 4 | 5 | La tarjeta (+5 %) sólo en el HTML |
| 27 | Play Factory | playfactory.cl | 115 | WooCommerce (V) | **V** sí (217) | **V** 200 | **V** SKU interno (`MS-700027`), pero el JSON-LD trae `gtin` (`4711636335845`) | 4 | 3 | Un solo precio |
| 28 | Cintegral | cintegral.cl | 96 | WooCommerce (V) | **V** sí (729) | **V** 200 | **V** SKU = prefijo + MPN (`ETVAS90YV0NS0-M0AA00`); `brands` sí | 5 | 3 | Un solo precio; stock "+20 unidades" |
| 29 | DazBog Store | dazbogstore.cl | 89 | WooCommerce (V) | **V** sí (95) | **V** 200 | **V** SKU = MPN (`GV-N166TWF2OC-6GD`, `CMH32GX5M2D6000C38`); `brands` sí | 4 | 4 | Vende usados ("-USADA"); la tarjeta sólo en el HTML |
| 30 | V Gamers | vgamers.cl | 77 | Jumpseller (V) | No | **V** 200 | **V** SKU numérico interno (`77826332441153`); `brand` sí | 3 | 3 | |
| 31 | RS Tech | rstech.cl | 76 | WooCommerce (V) | **V** sí (244) | **V** 200 | **V** mixto: interno (`PCCOMPFUENTE1000PLATINUM`), modelo (`TRSP1000`) y UPC | 4 | 2 | Hay títulos sin marca ("Fuente de Poder 1000W Certificación Platino"). Se centra en refrigeración |
| 32 | Tecno Shopping | tecnoshopping.cl | 75 | WooCommerce (V) | **V** sí (802) | **V** 200 | **V** SKU = MPN (`90YV0NS0-M0AA00`); `brands` y JSON-LD `mpn` | 4 | 5 | `price` = tarjeta; la transferencia (−3,5 %) sólo en el HTML. Catálogo cargado a notebooks |
| 33 | MegaDrive | megadrivestore.cl | 72 | PrestaShop (V) | **V** no: la búsqueda AJAX redirige y devuelve 0 productos | **V** 200 | **V** JSON-LD `sku` = `mpn` = `0929` (código interno) | 3 | 2 | |
| 34 | Natcom | natcomchile.cl | 64 | WooCommerce (V) | **V** sí (83) | **V** 200 | **V** SKU interno (`0308202634`); MPN entre corchetes en el título | 4 | 3 | `regular` = "antes" |
| 35 | Nuevatec | nuevatec.cl | 63 | WooCommerce (V) | **V** sí (320) | **V** 200 | **V** SKU = MPN (`GV-N506TEAGLE OC-8GD`); atributo "Marca"; MPN también en el título | 4 | 4 | `price` = tarjeta; la transferencia (−5 %) sólo en el HTML |
| 36 | Bookcomputer | bookcomputer.cl | 58 | Jumpseller (V) | No | **V** 200 | **V** SKU = UPC (`824142452837`); sin marca; el UPC va pegado al título | 3 | 3 | Un solo precio (ST) |
| 37 | Café Digital | cafedigital.cl | 56 | WooCommerce (V) | **V** sí (66) | **V** 200 | **V** SKU = nombre de modelo (`MAG A1000GLS PCIE5`); sin marca | 4 | 2 | |
| 38 | UG Store | ugstore.cl | 51 | Jumpseller (V) | No | **V** 200 | **V** la ficha no tiene JSON-LD; **ST** SKU interno | 3 | 2 | |
| 39 | Central Gamer | centralgamer.cl | 50 | WooCommerce (V) | **V** sí (244) | **V** 200 | **V** SKU interno (`ASUSTARRTX306012G`, `CG…`); `brands` sí | 4 | 3 | `price` = tarjeta; la transferencia (−5 %) sólo en el HTML |
| 40 | TecTec (integrada) | tectec.cl | 49 | WooCommerce (V) | **V** sí (107) | **V** 200 | **V** SKU interno (`0307002A03N-2`); la configuración actual dice `mpn` | 4 | 2 | Casi todo usados certificados; `regular` = "antes" |
| 41 | Thundertech | thundertech.cl | 46 | Jumpseller (V) | No | **V** 200 | **V** SKU = MPN (`ZT-B50700H-10A`); `brand` sí | 3 | 4 | |
| 42 | Mercado Store | mdstore.cl | 45 | Jumpseller (V) | No | **V** 200 | **V** SKU interno (`MS02910`); `brand` sí | 3 | 2 | En la ficha no coinciden la URL (650W) y el título (750W) |
| 43 | Trulu Store | trulustore.cl | 43 | WooCommerce (V) | **V** sí (115) | **V** 200 | **V** SKU = prefijo + MPN (`GPU-PRIME-RTX5080-O16G`); `brands` sí | 4 | 3 | La tarjeta sólo en el HTML |
| 44 | Todoclick | todoclick.cl | 38 | PrestaShop (V) | **V** sí, la misma búsqueda AJAX que MyBox (`reference`, `manufacturer_name`) | **V** 200 (Cloudflare sin desafío) | **V** JSON-LD `mpn` (`912-V812-201`) y `brand` | 4 | 4 | |
| 45 | Electronica Budini | electronicabudini.cl | 35 | WooCommerce (V) | **V** sí (123) | **V** 200 | **V** SKU vacío en la API; MPN entre corchetes en el título | 4 | 3 | La tarjeta sólo en el HTML |
| 46 | Tecnocam | tecnocam.cl | 32 | Jumpseller (V) | No | **V** 200 | **V** SKU = MPN (`SNV3S/1000G`); `brand` con errores ("Kinsgton") | 3 | 4 | Sólo RAM y SSD |
| 47 | Tekmachine | tekmachine.cl | 31 | WooCommerce (inf, URL `/product/…`) | Sin verificar (filtro DNS local) | ? | **ST** SKU = MPN (`RX9060XT CL 16GO`) | ? | 4 (ST) | |
| 48 | Fiestalan | fiestalan.cl | 31 | WooCommerce (V) | **V** sí (411) | **V** 200 | **V** SKU abreviado (`msia650gn`); a veces MPN real (`G506T-16V2CP`); sin marca | 4 | 2 | `regular` = "antes" |
| 49 | TYT Gamer | tytgamer.cl | 28 | PrestaShop (inf, por URL) | Sin verificar (filtro DNS local; contra la IP real respondió 301 y 302) | ? | **ST** sin MPN; MPN en el título | ? | 3 | |
| 50 | Valrod | valrod.cl | 28 | Jumpseller (V) | No | **V** 200 | **V** SKU = MPN (`31AT075001P01`); `brand` sí | 3 | 4 | Casi todo gabinetes |
| 51 | Xtreme Components | xtremecomponents.cl | 27 | WooCommerce (V) | **V** sí (184) | **V** 200 | **V** SKU vacío; títulos cortos | 4 | 1 | Muchos usados |
| 52 | Invasión Gamer | invasiongamer.com | 27 | Jumpseller (V) | No | **V** 200 | **V** SKU nulo; `brand` sí | 3 | 2 | |
| 53 | Globalbox | globalbox.cl | 24 | WooCommerce (V) | **V** sí (343) | **V** 200 | **V** SKU = modelo (`CS850XTK08`); atributo "Marca" | 4 | 3 | `price` = tarjeta. Marcas genéricas (Xtech) |
| 54 | CSByte | csbyte.cl | 22 | Shopify (**V** IP de Shopify; URL `/collections/…/products/…`) | Sin verificar (no hubo conexión) | ? | **ST** SKU interno | ? | 2 | |
| 55 | Casa Royal | casaroyal.cl | 19 | VTEX (V: `generator vtex.render-server`) | **V** sí, `/api/catalog_system/pub/products/search` (206 con datos) | **V** 200 (CloudFront) | **V** el `gtin` del JSON-LD es falso (es el código interno `00107671`); `ean` vacío en la API | 5 | 1 | Retail de oficina; sólo vende SSD y HDD |
| 56 | Campcom | campcom.cl | 16 | SPA en Vue/Vite (V), API propia `campcom.cl/api/v2/` (V, encontrada en el bundle) | No probada con datos | **V** 200 (HTML vacío) | ? | 2 | ? | |

Tiendas con menos de 15 ofertas (no las sondeé): TecnoSite (11), SCGlobal (9), OPC Store (8), Vantek (8), Travel Tienda (7), Alca Plus (5), Gaming House (4), ShopBox (4), LifeMax (4), ASUS Store (3), Gamingx (3), CNAVA (2), Compu Elite (1). Las ~240 tiendas chilenas restantes de SoloTodo no tienen hoy ninguna oferta de componentes disponible.

### Marketplaces y retail general

| Tienda | Tipo | Ofertas ST | Lo que verifiqué (1 petición) |
|---|---|---|---|
| Mercado Libre | Marketplace | 61 (MPN en 31, ST) | Web 200 (CloudFront). **La API pública `api.mercadolibre.com/sites/MLC/search` responde 403** (V): hoy pide una app con OAuth |
| Mercado Libre LG / Samsung | Tiendas oficiales dentro de ML | 0 | No probé |
| Falabella | Retail | 9 (sólo SSD) | 200, Next.js detrás de Cloudflare (V) |
| Falabella Marketplace | Marketplace | 7 | La misma plataforma |
| Paris / Paris Marketplace | Retail / marketplace | 0 / 0 | 200, Next.js detrás de CloudFront (V) |
| Ripley / Ripley Marketplace | Retail / marketplace | 0 / 0 | 200, Next.js detrás de Cloudflare (V) |
| Lider / Lider Marketplace / Lider Supermercado | Retail / marketplace | 1 / 0 / 0 | La portada responde 307 (V); no seguí la redirección |
| Hites | Retail | 0 | 200, Cloudflare (V) |
| AbcDin / ABC | Retail | 0 | 301, Cloudflare (V) |
| La Polar | Retail | 0 | 301, Cloudflare (V) |
| Sodimac, Easy, Tottus, Jumbo, Santa Isabel, Acuenta, Alvi, Corona, Linio | Retail general | 0 | No probé (Linio cerró en Chile) |
| Tiendas de marca (ASUS Store, Lenovo, HP Online, Dell, Samsung Shop, Apple Store, Xiaomi, Huawei, Sony, LG, Acer, Motorola) y telcos (Claro, Entel, Movistar, WOM) | Marca / operador | 0 a 3 | No probé |
