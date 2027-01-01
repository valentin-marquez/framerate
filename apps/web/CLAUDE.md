# CLAUDE.md — apps/web

Reglas propias del frontend. Se suman a las del `CLAUDE.md` de la raíz.

## Animaciones y rendimiento del hilo principal

Queremos una web con mucho movimiento, pero que no le cueste al hilo principal (base: [The Expensive Main Thread](https://kciter.so/posts/the-expensive-main-thread/en/)). Un frame en 60 Hz dura ~16 ms y el navegador se lleva parte: nuestro presupuesto es **~10 ms por frame** (la mitad en 120 Hz). Una tarea de más de 50 ms es una *long task* y congela la pantalla.

- **Sólo se anima `transform` y `opacity`**: las procesa el compositor y siguen fluidas aunque el hilo principal esté ocupado. Nunca animar `width`, `height`, `top/left`, `margin`, `padding`, `border` ni `box-shadow`/`filter` (gatillan layout o paint). Tampoco hacer aparecer con fundido un elemento con `backdrop-filter` (p. ej. el velo de un diálogo): el desenfoque se aplica de golpe y se ve un salto; el velo va sin desenfoque (`bg-black/50`). Entradas/salidas de modales con CSS (`animate-in`/`animate-out` + `fill-mode-forwards`, desmontar en `onAnimationEnd`), no con `motion`: en un elemento que sólo anima opacidad, `motion` aplica el valor final un cuadro tarde y parpadea al terminar. Un tamaño que cambia se resuelve con `scale` o `clip-path`, no con `width`.
- **CSS antes que JS**: `@keyframes`/`transition`, o `motion` con `transform`/`opacity` (WAAPI). Nada de `setState` por frame ni de leer layout (`offsetHeight`, `getBoundingClientRect`) dentro de un bucle de animación.
- **La entrada escalonada es sólo para la carga inicial**: lo que se ve al abrir la página entra en cascada; lo que queda bajo el pliegue **no** aparece al hacer scroll ni al navegar, porque animar mientras se recorre el contenido estorba. Se usa `.enter-up` con `enterClass()`/`enterStyle(ms)` de `shared/lib/initial-load.ts` (CSS puro: no depende de que hidrate el JS ni retrasa el LCP; tras ~1,6 s dejan de aplicarse).
- **La candidata a LCP no entra en cascada** (el `h1` de una cabecera de texto, la foto principal): con opacidad 0 en su
  primer pintado Chrome no la cuenta, y la cuenta recién cuando se redibuja (al llegar Satoshi, ~4 s en 4G lento). La
  cascada empieza en lo que viene después.
- **Nada de `whileInView` ni listeners de `scroll` para mostrar contenido.** Un listener de scroll/resize/input va con `passive`, `requestAnimationFrame` o throttle/debounce.
- **Cascadas cortas**: duración `slow`, escalonado de 50 ms y máximo ~6 elementos por grupo. Movimiento corto (≤ 16 px).
- **El layout no puede cambiar al hidratar**: lo que depende del cliente (`matchMedia`, `localStorage`, tema) se resuelve con CSS o con un valor que el servidor ya conoce; un elemento que aparece o cambia de tamaño tras hidratar es un salto visible.
- **`prefers-reduced-motion`** se respeta siempre (hay una regla global en `app.css`). Todo efecto nuevo debe degradar a estático.
- **`will-change` sólo mientras dura la animación** y en pocos elementos; abusar de él consume memoria de GPU. Excepción: la foto de la tarjeta de producto (`.stage-image`), que sin capa fija salta 1 px al terminar de asentarse.
- **Trabajo pesado fuera del hilo principal**: si una tarea puede pasar de ~10 ms (parsear, filtrar, ordenar listas grandes) se divide en trozos de ~5 ms cediendo el control (`scheduler.yield()`, o `requestAnimationFrame` + `performance.now()`), o se mueve a un Web Worker. Listas largas: `content-visibility: auto` o virtualización.
- **Se mide, no se supone**: antes de dar por buena una animación nueva, Performance de DevTools con CPU ×4 y mirar INP/TBT. "El código es lento" no es lo mismo que "el código bloquea".
- **Lighthouse de todo el sitio: MCP `unlighthouse`** (`.mcp.json`, fijado a `https://framerate.cl`). `scan_start` recorre las rutas, `scan_summary`/`route_audits` dicen qué página falla y por qué, y `compare_run` compara contra el escaneo anterior para confirmar una mejora tras desplegar. Para un local, `scan_start` con la URL de `bun run dev:web`. Corre con `node` y no con `bun` a propósito: usa `node:module.registerHooks`, que Bun no tiene. Los resultados quedan en `.unlighthouse/` (ignorado). `unlighthouse.config.ts` le devuelve la CPU ×4 que su preset móvil omite; el MCP lo lee al arrancar.
- **Teléfonos reales: `bun run perf:telefonos [url ...]`** (`scripts/perf-telefonos.ts`). Lighthouse con throttling aplicado en gama baja (4G lento, CPU ×8, 360 px), media y alta; mediana de 3 corridas por ruta (home, categoría, ficha y búsqueda). La nota de Unlighthouse sirve para encontrar qué ruta falla; un cambio de rendimiento se da por bueno cuando mejora la **gama baja** acá. No correr dos mediciones a la vez: compiten por la CPU y ensucian los números.

### Lenguaje de motion

Dos curvas y tres duraciones, nada más. Son tokens de `app.css` (`@theme static`): en Tailwind, `ease-out`,
`ease-in-out` y `duration-fast|base|slow`; en CSS, `var(--ease-out)` o `var(--transition-duration-base)`; en `motion`,
`EASE_OUT`, `EASE_IN_OUT` y `DURATION` de `shared/lib/motion.ts` (mismos valores; si cambias uno, cambia los dos). Se
ven en Storybook, Fundamentos/Movimiento.

| Movimiento | Curva | Duración |
| --- | --- | --- |
| Hover, foco, cambio de color | `ease-out` | `fast` (150 ms) |
| Entrada de algo chico (menú, popover, tooltip) | `ease-out` | `fast` |
| Entrada de algo grande (diálogo, panel, aviso, paso de un asistente) | `ease-out` | `base` (250 ms) |
| Salida | `ease-out` | `fast`: sale más rápido de lo que entra |
| Elemento que se transforma o se mueve en pantalla (el buscador que se acopla al navbar, la foto que pasa de una página a otra, el giro del logo) | `ease-in-out` | `base`, o `slow` si recorre media pantalla |
| Cambio de página (View Transitions) | `ease-out` | `base` para la que entra, `fast` para la que sale; la foto que viaja, `ease-in-out` y `slow` |
| Cascada de la carga inicial | `ease-out` | `slow` (400 ms) |

- Un `transition-*` sin duración ni curva ya usa `fast` y `ease-out` (`--default-transition-*`): no hace falta escribirlas.
- `ease-in` no se usa: arranca lento y la interfaz parece que no respondió. Tampoco `linear`, salvo lo que gira o
  avanza sin fin (un spinner).
- Sin springs, salvo en lo que sigue al dedo (arrastrar, deslizar un carrusel): ahí la física da continuidad al soltar.
- Cambio de página: sólo anima la navegación que tiene un elemento compartido (la foto de tarjeta a ficha); las demás
  cambian sin fundido. `<Link viewTransition>` (o `NavLink`); las reglas `::view-transition-*` están en `app.css`. Un
  elemento compartido lleva un `view-transition-name` que tiene que ser único en la página al capturarla: en una lista,
  sólo el elemento que navega lo lleva, y sólo mientras dura la transición (`useViewTransitionState(ruta)` o
  `isTransitioning` de `NavLink`). Volver atrás repite la transición sola. React Router 8.5 **deprecó** estas tres
  APIs a favor de `<ViewTransition>` de React 19.3 (siguen funcionando); no sumar usos nuevos, la migración va en su
  issue.
- La excepción es una coreografía de varios tiempos sincronizados (la carga de la foto de producto, `.stage-*`): lleva
  su propia duración y curvas por tramo.


## Web: diseño y rutas

- Sistema de diseño en `.github/instructions/web.instructions.md` y en Storybook (`apps/web`): tipografía Satoshi,
  paleta neutra estilo Luma, superficies en capas (`bg-background` / `bg-card` / `bg-secondary`), radios squircle
  (`rounded-md` inputs, `rounded-xl`/`rounded-2xl` tarjetas, `rounded-3xl` modales). Un elemento dentro de otro redondeado usa
  **radio interno = radio externo − relleno (y borde)**: un menú `rounded-xl` (14 px) con `p-1` lleva ítems `rounded-lg`
  (10 px). Si no calza con un token, `rounded-[calc(var(--radius-lg)-6px)]`.
- **Texto con estilos con nombre** (tokens de `@theme` en `app.css`, calibrados para Satoshi): `text-title-h1` a `h6`
  (h1 a h4 se achican con el ancho de la pantalla), `text-label-lg` a `2xs` (peso 500) y `text-paragraph-md` a `xs`
  (peso 400). Una clase lleva tamaño, alto de línea, interletrado y peso: no sumarle `font-*` ni `tracking-*`, salvo
  `font-medium` en un primitivo al que las pantallas le pasan `text-xs` (cn descartaría el estilo y su peso). Sólo dos
  pesos, 400 y 500 (el logotipo es la excepción); nada bajo 11 px (`text-label-2xs`); el texto va sin interletrado y
  sólo los títulos lo cierran. Un estilo nuevo se agrega en `app.css` **y** en `TEXT_STYLES`
  (`shared/lib/cn.config.ts`), si no `cn` lo toma por color y descarta uno de los dos. Se ve en Storybook,
  Fundamentos/Tokens, Tipografía. Títulos de sección de 18 px: `text-label-lg`.
- **La navegación del sitio va en una barra superior, nunca en un riel o sidebar a la izquierda (tampoco plegable).**
  Las categorías se abren desde la barra ("Componentes", un panel que cae desde el botón). Por qué: a la izquierda es
  poco efectivo; le quita ancho fijo al contenido en todas las páginas y las categorías no necesitan estar siempre a la
  vista (inferido, confirmado).
  <!-- 2026-12-05: "tenemos que sacar el sidebar dado que es poco efectivo a la izquierda, es mejor tener una navbar dinámica" -->
- **Arriba de la página el navbar es una barra completa; al bajar se condensa en una isla flotante centrada (cápsula de
  60 rem) y al volver arriba es barra otra vez.** Sin animar `width`: el fondo se recorta con `clip-path` y los extremos
  se acercan con `translate`. Por qué: la barra completa da contexto al llegar y la isla le devuelve espacio al
  contenido mientras se recorre (inferido, confirmado). Es la decisión vigente: no proponer otra vez el riel ni los
  "dos pisos" sin preguntar. Vive en `shared/components/layout/navbar.tsx` y `.morph-*` en `app.css`.
  <!-- 2026-12-05: "que partiera como una megamenu y al scrollear pasara a ser isla"; eligió "Megamenú a isla" ("de momento, esa será") sobre "Isla" y "Dos pisos" -->
- **El contenido de toda página usa el ancho del navbar: `mx-auto max-w-7xl px-4 md:px-6`**, nunca un contenedor más
  angosto (`max-w-6xl`, `max-w-5xl`) salvo texto de lectura larga (legales, artículos). Las páginas de /admin lo toman de
  `AdminPage` (`shared/components/layout/admin-page.tsx`). Por qué: el contenido se alinea con la barra y aprovecha el
  espacio que libera la isla (inferido, confirmado).
  <!-- 2026-12-06: "ahora podemos usar mas ancho el margen ahora lo rigue los limites del navbar del contenido por ende piudemos abarcar mas espacio" -->
- **Las páginas de una persona o una tienda (perfil, ficha pública) abren con la identidad en pirámide centrada en
  todos los anchos (foto, nombre, descripción, cifras, acciones) y muestran su contenido con imágenes, no como filas de
  texto.** Por qué: lo que se mira en un perfil son los armados, y las fotos los hacen reconocibles de un vistazo
  (inferido, confirmado). Referencia: `features/profile/components/profile-view.tsx`.
  <!-- 2026-12-08: eligió "Vitrina" (pirámide + tarjetas con collage) sobre "Bitácora" (línea de tiempo) y "Destacada" (portada + filas); "write 1" -->
- **React Router 8 en modo framework** (`react-router.config.ts`). Sus docs oficiales vienen en el paquete:
  `node_modules/react-router/docs/{start,how-to,explanation,upgrading}`; leerlas antes que recordar la API. Los
  `loader`/`action` reciben el `request` crudo (en una navegación del cliente trae el sufijo `.data` y `_routes`):
  para la URL de la página se usa el argumento `url`, no `new URL(request.url)`. `meta` recibe `loaderData`, no
  `data`. Los hooks `useLocation`, `useSearchParams`, `useParams`, `useMatches` y `useNavigation` van camino a
  `unstable_useRouterState`: no migrar todavía, pero tampoco sumar usos nuevos sin necesidad.
- **URLs públicas en español** (`/tiendas/:slug`, `/reclamar`, `/buscar`, `/categoria/:slug`, `/producto/:slug`,
  `/cotizacion/:slug`). Al renombrar una ruta, la versión vieja queda como redirect 301
  (`apps/web/app/features/stores/pages/redirect-old-*.tsx`). APIs, tablas y código, en inglés.
- El estado de los filtros vive en los search params de la URL. En `/categoria/:slug` los filtros van en una **isla a
  la izquierda** (`rounded-3xl`, 12 px del borde): arriba de la página empieza bajo la barra completa y, cuando la barra
  se condensa, sube a la altura de la cápsula con su misma curva y duración, como un solo gesto; nunca vuelve a ser una
  hoja pegada al borde que llega hasta arriba (el degradado de la hora se veía distinto detrás de ella): el navbar lee los datos del loader de esa ruta (`useMatches`) y monta `CategoryPanel`
  (`features/catalog`); `F` o `Ctrl B` lo pliegan y en teléfono es una hoja (`FiltersButton`). Marca y las facetas
  admiten varios valores (`brand` y `spec` repetibles, "o" dentro del mismo filtro). Un filtro nuevo es una faceta en
  `contracts` (`CATEGORY_FACETS`): el panel la dibuja solo.
- **Una sección de productos nueva (una categoría más: mandos, webcams, sillas) es una página de categoría como las
  demás:** `CatalogView` con la isla de filtros a la izquierda y la grilla de `ProductCard`. Lo propio de la categoría
  entra como facetas en `CATEGORY_FACETS` y como specs de la tarjeta (`getSpecsSummary`), nunca como una maquetación
  propia (vitrina, comparador, guía por uso). Por qué: quien ya filtró una categoría sabe usar todas (inferido,
  confirmado).
  <!-- 2026-12-31: descartó "Vitrina", "Comparador" y "Guía" para mandos: "no mas como lo que tenemos en los demas catalogo normal con sidebar de filtros nada mas"; eligió "Sí, por consistencia" -->
