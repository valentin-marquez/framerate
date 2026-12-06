import { NavigationMenu } from "@base-ui/react/navigation-menu";
import { CATEGORY_NAV_LABELS, type CategoryItem, type Freshness } from "@framerate/contracts";
import {
  IconArrowRight,
  IconCategory,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconHome,
  IconLayoutList,
  IconRosetteDiscount,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import { lazy, type ReactNode, Suspense, startTransition, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useMatches } from "react-router";
import { useProfile, useUser } from "~/features/auth/hooks/useAuth";
import { CategoryPanel } from "~/features/catalog/components/category-panel";
import type { CatalogData } from "~/features/catalog/load-catalog";
import { CategoryIcon } from "~/features/category/components/category-icon";
import { focusSearchField, SearchField, startSearchSpotlight } from "~/features/search/components/search-field";
import { isBlackFriday } from "~/shared/lib/black-friday";
import { cn } from "~/shared/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "../primitives/dialog";
import { ThemeToggle } from "../theme/theme-toggle";
import { Logo } from "./logo";
import { OfferFreshness, TimeGradient } from "./nav-parts";
import { UserMenu } from "./user-menu";

// Los diálogos se descargan al abrirse por primera vez: el navbar está en todas las páginas y no deben pesar en la carga.
const LoginDialog = lazy(() =>
  import("~/features/auth/components/login-dialog").then((m) => ({ default: m.LoginDialog })),
);
const CreateQuoteDialog = lazy(() =>
  import("~/features/quote/components/create-quote-dialog").then((m) => ({ default: m.CreateQuoteDialog })),
);

const PRIMARY = [
  { to: "/buscar", label: "Catálogo" },
  { to: "/cotizaciones", label: "Cotizaciones" },
];

/** Categorías que viven en el desplegable "Periféricos" y no en "Componentes". */
const PERIPHERAL_IDS = new Set<string>(["keyboard", "mouse", "microphone", "monitor"]);

const isDesktop = () => window.matchMedia("(min-width: 64rem)").matches;
// Bajo 1280 px el campo no cabe junto a los enlaces centrados: ahí también se busca con la lupa, como en la isla.
const fieldFits = () => window.matchMedia("(min-width: 80rem)").matches;

const tabClass = (active: boolean) =>
  cn(
    "flex flex-col items-center justify-center gap-0.5 text-label-2xs transition-[color,scale] active:scale-[0.94]",
    active ? "text-foreground" : "text-foreground/50",
  );

const roundButton =
  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-foreground/65 transition-[color,background-color,scale] hover:bg-secondary/60 hover:text-foreground active:scale-[0.97]";

/**
 * Entrada a las cotizaciones. Con sesión van a tu perfil, donde están listadas; sin ella, al ingreso (`/perfil` sólo
 * devuelve al inicio). Cada diálogo queda montado tras abrirse, para cerrar con su animación.
 */
function useQuoteEntry() {
  const user = useUser();
  const profile = useProfile();
  const [open, setOpen] = useState<"login" | "create" | null>(null);
  const [mounted, setMounted] = useState<"login" | "create" | null>(null);
  const show = (dialog: "login" | "create") => {
    setMounted(dialog);
    setOpen(dialog);
  };
  const onOpenChange = (next: boolean) => {
    if (!next) setOpen(null);
  };
  const dialogs = mounted && (
    <Suspense fallback={null}>
      {mounted === "login" ? (
        <LoginDialog open={open === "login"} onOpenChange={onOpenChange} />
      ) : (
        <CreateQuoteDialog open={open === "create"} onOpenChange={onOpenChange} />
      )}
    </Suspense>
  );
  return { signedIn: !!user, href: profile?.username ? `/u/${profile.username}` : "/perfil", show, dialogs };
}

/** Pestaña "Cotizaciones" de la barra inferior del teléfono: crear queda en el perfil y en el menú del avatar. */
function QuotesTab() {
  const { signedIn, href, show, dialogs } = useQuoteEntry();
  const content = (
    <>
      <IconLayoutList className="size-5" stroke={1.75} />
      Cotizaciones
    </>
  );
  return (
    <>
      {signedIn ? (
        <NavLink to={href} prefetch="intent" className={({ isActive }) => tabClass(isActive)}>
          {content}
        </NavLink>
      ) : (
        <button type="button" className={tabClass(false)} onClick={() => show("login")}>
          {content}
        </button>
      )}
      {dialogs}
    </>
  );
}

/** Entrada destacada del evento en la hoja de categorías: tarjeta propia con el haz del buscador. */
function BlackFridayLink({ onClick }: { onClick?: () => void }) {
  return (
    <NavLink
      to="/black-friday"
      prefetch="intent"
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          "relative flex h-14 w-full items-center gap-3 overflow-hidden rounded-xl border border-border/70 px-2.5 transition-[color,background-color,scale] active:scale-[0.985]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isActive ? "bg-secondary" : "bg-card/60 hover:bg-secondary/60",
        )
      }
    >
      <span aria-hidden="true" data-variant="event" className="beam pointer-events-none absolute inset-0 rounded-xl">
        <span className="beam-glow" />
        <span className="beam-line" />
        <span className="beam-line beam-top" />
      </span>
      <IconRosetteDiscount className="size-[18px] shrink-0 text-amber-600 dark:text-amber-400" stroke={1.75} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-foreground text-sm">Black Friday</span>
        <span className="truncate text-muted-foreground text-xs">Bajas de precio</span>
      </span>
    </NavLink>
  );
}

function MenuTrigger({ label }: { label: string }) {
  return (
    <NavigationMenu.Trigger className="flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-foreground/65 text-sm transition-[color,scale] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] data-[popup-open]:text-foreground">
      {label}
      <NavigationMenu.Icon className="transition-transform data-[popup-open]:rotate-180">
        <IconChevronDown className="size-3.5" stroke={2} />
      </NavigationMenu.Icon>
    </NavigationMenu.Trigger>
  );
}

function CategoryLinks({
  items,
  className,
  onNavigate,
}: {
  items: CategoryItem[];
  className: string;
  onNavigate: () => void;
}) {
  return (
    <ul className={className}>
      {items.map((c) => (
        <li key={c.id}>
          <NavigationMenu.Link
            render={<Link to={`/categoria/${c.slug}`} prefetch="intent" onClick={onNavigate} />}
            className="flex h-12 items-center gap-3 rounded-lg px-3 text-sm transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary/70 text-foreground/80">
              <CategoryIcon category={c.id} />
            </span>
            <span title={CATEGORY_NAV_LABELS[c.id]} className="min-w-0 flex-1 truncate text-foreground">
              {CATEGORY_NAV_LABELS[c.id]}
            </span>
            <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
              {c.productCount.toLocaleString("es-CL")}
            </span>
          </NavigationMenu.Link>
        </li>
      ))}
    </ul>
  );
}

/** "Componentes" y "Periféricos" con sus categorías en un panel que cae desde el botón, y los enlaces principales. */
function ComponentsMenu({ categories, freshness }: { categories: CategoryItem[]; freshness?: Freshness }) {
  const links = isBlackFriday() ? [...PRIMARY, { to: "/black-friday", label: "Black Friday" }] : PRIMARY;
  const components = categories.filter((c) => !PERIPHERAL_IDS.has(c.id));
  const peripherals = categories.filter((c) => PERIPHERAL_IDS.has(c.id));
  const { pathname } = useLocation();
  const listRef = useRef<HTMLUListElement | null>(null);
  const [value, setValue] = useState<string | null>(null);
  const close = () => setValue(null);

  // En una categoría el grupo seleccionado es el suyo.
  const slug = pathname.match(/^\/categoria\/([^/]+)/)?.[1];
  const category = categories.find((c) => c.slug === slug);
  const routeGroup = slug ? (category && PERIPHERAL_IDS.has(category.id) ? "peripherals" : "components") : null;

  // La burbuja marca el ítem seleccionado: el desplegable abierto o el de la categoría actual; si no, la ruta activa.
  // Se mide y se escribe en variables CSS (sin re-render): el fondo se recorta con clip-path, nunca se anima el ancho.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname no se lee, pero cambia qué enlace es el activo.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const place = () => {
      const group = value ?? routeGroup;
      const target = group
        ? list.querySelector<HTMLElement>(`[data-nav=${group}]`)
        : list.querySelector<HTMLElement>("[aria-current=page]")?.closest<HTMLElement>("[data-nav]");
      if (!target) return list.removeAttribute("data-bubble");
      list.style.setProperty("--l", `${target.offsetLeft}px`);
      list.style.setProperty("--r", `${list.offsetWidth - target.offsetLeft - target.offsetWidth}px`);
      list.setAttribute("data-bubble", "");
    };
    place();
    const frame = requestAnimationFrame(() => list.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [value, routeGroup, pathname]);

  // El panel se cierra solo al llegar a otra página (también si la ruta no cambia, con el clic de cada enlace).
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname no se lee, pero su cambio cierra el panel.
  useEffect(close, [pathname]);

  return (
    <NavigationMenu.Root value={value} onValueChange={setValue}>
      <NavigationMenu.List ref={listRef} className="group/nav relative flex items-center gap-0.5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 rounded-full bg-secondary/60 opacity-0 [clip-path:inset(0_var(--r,0px)_0_var(--l,0px)_round_9999px)] group-data-[bubble]/nav:opacity-100 group-data-[ready]/nav:transition-[clip-path,opacity] group-data-[ready]/nav:duration-base group-data-[ready]/nav:ease-in-out motion-reduce:transition-none"
        />
        <NavigationMenu.Item value="components" data-nav="components" className="relative z-10">
          <MenuTrigger label="Componentes" />
          <NavigationMenu.Content className="w-[48rem] p-2">
            {categories.length === 0 && (
              <p className="px-3 py-6 text-center text-muted-foreground text-sm">
                No pudimos cargar las categorías. El catálogo completo sigue a mano.
              </p>
            )}
            <CategoryLinks items={components} className="grid grid-cols-3 gap-0.5" onNavigate={close} />
            <div className="mt-2 flex items-center justify-between gap-6 rounded-lg bg-secondary/50 px-3 py-2.5">
              {freshness ? (
                <div className="w-64">
                  <OfferFreshness freshness={freshness} collapsed={false} />
                </div>
              ) : (
                <span />
              )}
              <NavigationMenu.Link
                render={<Link to="/buscar" prefetch="intent" onClick={close} />}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-foreground text-sm hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Todo el catálogo
                <IconArrowRight className="size-3.5" stroke={2} />
              </NavigationMenu.Link>
            </div>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="peripherals" data-nav="peripherals" className="relative z-10">
          <MenuTrigger label="Periféricos" />
          <NavigationMenu.Content className="w-[24rem] p-2">
            <CategoryLinks items={peripherals} className="grid grid-cols-2 gap-0.5" onNavigate={close} />
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        {links.map((l) => (
          <NavigationMenu.Item key={l.to} data-nav={l.to} className="relative z-10">
            <NavLink
              to={l.to}
              prefetch="intent"
              className={({ isActive }) =>
                cn(
                  "flex h-9 items-center rounded-full px-3 text-sm transition-[color,scale] active:scale-[0.97]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive ? "text-foreground" : "text-foreground/65 hover:text-foreground",
                )
              }
            >
              {l.label}
            </NavLink>
          </NavigationMenu.Item>
        ))}
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner
          anchor={() => document.querySelector("header.morph")}
          sideOffset={-4}
          align="center"
          className="z-50"
        >
          <NavigationMenu.Popup className="origin-[var(--transform-origin)] rounded-2xl border border-border/70 bg-card shadow-lg transition-[opacity,scale] duration-fast ease-out data-[ending-style]:scale-[0.97] data-[starting-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
}

/**
 * Barra de escritorio: completa arriba de la página y, al bajar, una isla centrada. No cambia de ancho: el fondo se
 * recorta con clip-path y los extremos se acercan con translate (`.morph-*` en app.css). El estado de la isla vive en
 * atributos del <header> para que el CSS la mueva sin esperar a React.
 */
function IslandBar({
  headerRef,
  island,
  searching,
  instant,
  compactSearch,
  onSearch,
  center,
}: {
  headerRef: React.RefObject<HTMLElement | null>;
  island: boolean;
  searching: boolean;
  instant: boolean;
  /** El campo de la derecha no está (en la isla, o en una categoría, que busca en su panel): queda la lupa. */
  compactSearch: boolean;
  onSearch: (open: boolean) => void;
  center: ReactNode;
}) {
  return (
    <header ref={headerRef} data-island={island} className="morph fixed inset-x-0 top-0 z-40 h-16 max-lg:hidden">
      <div
        aria-hidden="true"
        className="morph-bg absolute inset-0 border-border/60 border-b bg-background/85 backdrop-blur-md"
      />
      <div
        aria-hidden="true"
        className="morph-ring pointer-events-none absolute inset-y-2 left-1/2 w-[60rem] -translate-x-1/2 rounded-full border border-border/70 shadow-lg"
      />
      <div className="morph-row relative mx-auto flex h-full max-w-7xl items-center px-6">
        <Link to="/" prefetch="intent" className="morph-start flex shrink-0 items-center gap-2 text-foreground">
          <Logo className="size-6" />
          <span className="morph-wordmark font-semibold text-lg tracking-tight">framerate</span>
        </Link>

        <div
          data-instant={instant || undefined}
          className="absolute left-1/2 grid -translate-x-1/2 justify-items-center [&>*]:col-start-1 [&>*]:row-start-1"
        >
          <nav aria-label="Principal" inert={searching} data-hidden={searching || undefined} className="morph-swap">
            {center}
          </nav>
          <search
            inert={!searching}
            data-hidden={!searching || undefined}
            className="morph-swap flex w-[34rem] items-center gap-1"
          >
            <SearchField className="flex-1" />
            <button type="button" aria-label="Cerrar búsqueda" onClick={() => onSearch(false)} className={roundButton}>
              <IconX className="size-4" stroke={2} />
            </button>
          </search>
        </div>

        <div className="morph-end ml-auto flex items-center gap-2">
          {/* El campo va absoluto: en la isla se desvanece sin seguir ocupando su ancho, y sólo queda la lupa. */}
          <div className="relative">
            <div
              inert={compactSearch}
              className={cn(
                "morph-fade absolute top-1/2 right-0 w-56 -translate-y-1/2 max-xl:hidden",
                compactSearch && "opacity-0",
              )}
            >
              <SearchField />
            </div>
            <button
              type="button"
              aria-label="Buscar (Ctrl K)"
              title="Buscar (Ctrl K)"
              onClick={() => onSearch(true)}
              inert={searching}
              className={cn(
                roundButton,
                "transition-[opacity,color,background-color,scale,visibility]",
                searching && "opacity-0",
                // Con el campo a la vista, la lupa sobra: `invisible` la saca también del orden de tabulación.
                !compactSearch && !searching && "xl:invisible xl:opacity-0",
              )}
            >
              <IconSearch className="size-[18px]" stroke={1.75} />
            </button>
          </div>
          <ThemeToggle className="rounded-full" />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

/** Filtros de la categoría en un panel a la izquierda, bajo la barra. Siempre montado: abrir y cerrar lo desliza. */
function FiltersAside({ open, data }: { open: boolean; data: CatalogData }) {
  return (
    <aside
      aria-label="Filtros"
      inert={!open}
      className={cn(
        "fixed top-16 bottom-0 left-0 z-30 hidden w-64 overflow-hidden lg:block",
        !open && "pointer-events-none",
      )}
    >
      <div
        className={cn(
          "panel-surface flex h-full flex-col gap-4 border-border/60 border-r p-3 transition-transform duration-base ease-in-out motion-reduce:transition-none",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <CategoryPanel data={data} />
      </div>
    </aside>
  );
}

/**
 * Navegación del sitio. En escritorio, una barra superior que al bajar se condensa en isla (y, en una categoría, sus
 * filtros en un panel a la izquierda); en teléfono, una barra superior con el buscador y pestañas abajo.
 */
export function Navbar({
  categories,
  freshness,
  mobile = false,
}: {
  categories: CategoryItem[];
  /** Sin dato (la API falló) no se muestra. */
  freshness?: Freshness;
  /** El servidor vio un teléfono: no manda la barra de escritorio ni el panel de filtros. */
  mobile?: boolean;
}) {
  // Si después la pantalla es ancha (teléfono en horizontal, ventana que crece), la barra y el panel se montan entonces.
  const [wideScreen, setWideScreen] = useState(false);
  useEffect(() => {
    if (!mobile) return;
    const query = window.matchMedia("(min-width: 64rem)");
    const sync = () => setWideScreen(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [mobile]);
  const showDesktop = !mobile || wideScreen;
  const event = isBlackFriday();
  const [sheetOpen, setSheetOpen] = useState(false);

  const catalog = useMatches().find((m) => m.id === "features/category/pages/category-page")?.loaderData as
    | CatalogData
    | undefined;
  const inCategory = !!catalog;
  // Al salir de la categoría el panel sigue montado, con sus últimos datos, mientras se desliza hacia afuera.
  const lastCatalog = useRef(catalog);
  if (catalog) lastCatalog.current = catalog;
  const shownCatalog = catalog ?? lastCatalog.current;
  const [panelOpen, setPanelOpen] = useState(true);
  // El hueco del panel lo pone `data-panel` en el <html> (app.css): root.tsx lo fija desde la ruta y aquí sólo se
  // cambia al plegarlo, sin volver a renderizar la página.
  useEffect(() => {
    const root = document.documentElement;
    if (inCategory) root.dataset.panel = panelOpen ? "open" : "closed";
    else delete root.dataset.panel;
  }, [inCategory, panelOpen]);

  const headerRef = useRef<HTMLElement>(null);
  const [island, setIsland] = useState(false);
  // Scroll pasivo y una lectura por cuadro: el atributo mueve la forma en ese mismo cuadro; React (inert, atajos) se
  // pone al día después, sin bloquearlo.
  useEffect(() => {
    if (!showDesktop) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = headerRef.current;
        if (!el) return;
        const y = window.scrollY;
        // Histéresis: entra pasados 80 px y sale bajo 40, así el borde del umbral no la hace parpadear.
        const next = el.dataset.island === "true" ? y > 40 : y > 80;
        if (String(next) === el.dataset.island) return;
        el.dataset.island = String(next);
        startTransition(() => setIsland(next));
      });
    };
    onScroll();
    // Las transiciones se encienden después del primer cuadro: abrir la página ya bajada no anima la isla.
    const ready = requestAnimationFrame(() =>
      requestAnimationFrame(() => headerRef.current?.setAttribute("data-ready", "")),
    );
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(ready);
    };
  }, [showDesktop]);

  // Buscador del centro de la barra. Abierto con el teclado, el cambio no se anima (se usa decenas de veces seguidas).
  const [searching, setSearching] = useState(false);
  const [instant, setInstant] = useState(false);
  const compactSearch = island || inCategory;
  // Fuera de la isla, si el campo cabe, el buscador vuelve a su lugar de siempre.
  useEffect(() => {
    if (!compactSearch && fieldFits()) setSearching(false);
  }, [compactSearch]);
  const toggleSearch = (open: boolean, via: "pointer" | "keyboard", spotlight = false) => {
    setInstant(via === "keyboard");
    setSearching(open);
    if (open)
      requestAnimationFrame(() => {
        focusSearchField();
        if (spotlight) startSearchSpotlight();
      });
  };

  // `/` o Ctrl+K buscan desde cualquier parte. En una categoría el buscador es el de su panel; en la isla, o sin
  // espacio para el campo, se abre el del centro. F (y Ctrl+B) pliegan el panel de filtros.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      const desktop = showDesktop && isDesktop();
      if (
        inCategory &&
        desktop &&
        ((e.key === "b" && (e.ctrlKey || e.metaKey)) ||
          (e.key === "f" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey))
      ) {
        // Sin preventDefault, Firefox abre los marcadores con Ctrl+B.
        e.preventDefault();
        setPanelOpen((open) => !open);
        return;
      }
      if (e.key === "Escape" && searching) {
        toggleSearch(false, "keyboard");
        return;
      }
      const shortcut = e.key === "k" && (e.ctrlKey || e.metaKey);
      if (!shortcut && !(e.key === "/" && !typing)) return;
      e.preventDefault();
      const focus = () => {
        focusSearchField();
        if (shortcut) startSearchSpotlight();
      };
      if (!desktop) focus();
      else if (inCategory) {
        // Con el panel plegado el buscador no se ve: se despliega y se enfoca cuando ya está en pantalla.
        if (!panelOpen) setPanelOpen(true);
        requestAnimationFrame(focus);
      } else if (island || !fieldFits()) toggleSearch(true, "keyboard", shortcut);
      else focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <>
      <TimeGradient />
      {showDesktop && (
        <>
          <IslandBar
            headerRef={headerRef}
            island={island}
            searching={searching}
            instant={instant}
            compactSearch={compactSearch}
            onSearch={(open) => toggleSearch(open, "pointer")}
            center={<ComponentsMenu categories={categories} freshness={freshness} />}
          />
          {inCategory && (
            <button
              type="button"
              onClick={() => setPanelOpen((open) => !open)}
              aria-label={panelOpen ? "Plegar filtros" : "Mostrar filtros"}
              aria-expanded={panelOpen}
              className={cn(
                "t-panel-handle fixed top-24 left-0 z-40 hidden size-6 cursor-pointer place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:grid",
                panelOpen ? "[--panel:16rem]" : "[--panel:0.75rem]",
              )}
            >
              <span className="t-icon-swap">
                <IconChevronLeft data-on={panelOpen} className="size-3.5" stroke={2} />
                <IconChevronRight data-on={!panelOpen} className="size-3.5" stroke={2} />
              </span>
            </button>
          )}
          {/* Sólo escritorio: en teléfono los filtros siguen siendo la hoja del botón Filtros. */}
          {shownCatalog && <FiltersAside open={inCategory && panelOpen} data={shownCatalog} />}
        </>
      )}
      {/* Sin la barra de escritorio, los enlaces a las categorías (los que sigue un rastreador móvil) no estarían en el
          HTML: van aquí, fuera de la vista; a la vista están en la hoja "Categorías". */}
      {!showDesktop && (
        <nav aria-label="Categorías" className="sr-only">
          {categories.map((c) => (
            <Link key={c.id} to={`/categoria/${c.slug}`} prefetch="none" tabIndex={-1}>
              {CATEGORY_NAV_LABELS[c.id]}
            </Link>
          ))}
        </nav>
      )}

      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-border/60 border-b bg-background/85 px-3 backdrop-blur-md lg:hidden">
        <Link to="/" prefetch="intent" className="flex shrink-0 items-center text-foreground">
          <Logo className="size-6" />
          <span className="sr-only">framerate</span>
        </Link>
        <SearchField className="flex-1" />
        <ThemeToggle />
        <UserMenu />
      </header>

      <nav
        aria-label="Atajos"
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 grid h-[calc(4rem+env(safe-area-inset-bottom))] border-border/60 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden",
          event ? "grid-cols-5" : "grid-cols-4",
        )}
      >
        <NavLink to="/" end prefetch="intent" className={({ isActive }) => tabClass(isActive)}>
          <IconHome className="size-5" stroke={1.75} />
          Inicio
        </NavLink>
        {event && (
          <NavLink to="/black-friday" prefetch="intent" className={({ isActive }) => tabClass(isActive)}>
            <span className="relative -my-1 grid h-7 w-11 place-items-center overflow-hidden rounded-full border border-border/70 bg-card/60">
              <span
                aria-hidden="true"
                data-variant="event"
                className="beam pointer-events-none absolute inset-0 rounded-full"
              >
                <span className="beam-glow" />
                <span className="beam-line" />
              </span>
              <IconRosetteDiscount className="relative size-[18px] text-amber-600 dark:text-amber-400" stroke={1.75} />
            </span>
            Black Friday
          </NavLink>
        )}
        <button type="button" className={tabClass(sheetOpen)} onClick={() => setSheetOpen(true)}>
          <IconCategory className="size-5" stroke={1.75} />
          Categorías
        </button>
        <button type="button" className={tabClass(false)} onClick={focusSearchField}>
          <IconSearch className="size-5" stroke={1.75} />
          Buscar
        </button>
        <QuotesTab />
      </nav>

      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        {/* Hoja que sube desde el borde de abajo y se cierra arrastrando su manija. */}
        <DialogContent
          className="top-auto bottom-0 max-h-[80dvh] w-full max-w-none translate-y-0 overflow-y-auto rounded-t-3xl rounded-b-none border-x-0 border-b-0 p-3 pb-[calc(2rem+env(safe-area-inset-bottom))] zoom-in-100 zoom-out-100 slide-in-from-bottom-full slide-out-to-bottom-full lg:hidden"
          dragToDismiss
        >
          {event && (
            <div className="px-1 pt-2">
              <BlackFridayLink onClick={() => setSheetOpen(false)} />
            </div>
          )}
          <DialogTitle className="px-2.5 pt-2 pb-3">Categorías</DialogTitle>
          {categories.map((c) => (
            <NavLink
              key={c.id}
              to={`/categoria/${c.slug}`}
              prefetch="intent"
              onClick={() => setSheetOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex h-12 items-center gap-3 rounded-xl px-2.5 text-sm transition-[color,background-color,scale] active:scale-[0.985]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-secondary text-foreground"
                    : "text-foreground/75 hover:bg-secondary/60 hover:text-foreground",
                )
              }
            >
              <CategoryIcon category={c.id} className="size-5 shrink-0" />
              <span className="truncate">{CATEGORY_NAV_LABELS[c.id]}</span>
              <span className="ml-auto text-muted-foreground text-xs tabular-nums">{c.productCount}</span>
            </NavLink>
          ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
