import { IconFocusCentered, IconMaximize } from "@tabler/icons-react";
import { useEffect, useRef } from "react";
import { Button } from "~/shared/components/primitives/button";
import { ThemeToggle } from "~/shared/components/theme/theme-toggle";
import { PrimitiveGroups } from "../components/primitive-groups";
import { type Camera, fitCamera, parseCamera, RESET_CAMERA, serializeCamera, zoomAt } from "../lib/camera";

const STORAGE_KEY = "framerate:lienzo:camara";
const KEY_PAN = 64;

/** Sólo existe en desarrollo: en producción la ruta responde 404. */
export function loader() {
  if (!import.meta.env.DEV) throw new Response(null, { status: 404 });
  return null;
}

export const meta = () => [{ title: "Lienzo de primitivas" }, { name: "robots", content: "noindex" }];

const isPanTarget = (target: EventTarget | null, viewport: HTMLElement, world: HTMLElement) =>
  target === viewport || target === world || (target instanceof HTMLElement && target.hasAttribute("data-canvas-pan"));

/** ¿La rueda debe desplazar un elemento con scroll propio dentro de un ejemplo, en vez de mover la cámara? */
function scrollsNatively(target: EventTarget | null, dx: number, dy: number, stop: HTMLElement) {
  for (let el = target instanceof Element ? target : null; el && el !== stop; el = el.parentElement) {
    const style = getComputedStyle(el);
    const y = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
    const x = /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth;
    if (y && ((dy < 0 && el.scrollTop > 0) || (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight)))
      return true;
    if (x && ((dx < 0 && el.scrollLeft > 0) || (dx > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth)))
      return true;
  }
  return false;
}

function readSaved(): Camera | null {
  try {
    return parseCamera(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export default function CanvasPage() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>(RESET_CAMERA);
  const actions = useRef({ fit: () => {}, reset: () => {} });

  useEffect(() => {
    const viewport = viewportRef.current;
    const world = worldRef.current;
    if (!viewport || !world) return;

    let frame = 0;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let fitted = false;
    const pointers = new Map<number, { x: number; y: number }>();

    const paint = () => {
      frame = 0;
      const { x, y, z } = camera.current;
      world.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    };
    const set = (next: Camera) => {
      camera.current = next;
      if (!frame) frame = requestAnimationFrame(paint);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, serializeCamera(camera.current));
        } catch {
          // Sin almacenamiento (modo privado, cuota): la cámara sólo dura mientras la página esté abierta.
        }
      }, 300);
    };
    const local = (clientX: number, clientY: number) => {
      const r = viewport.getBoundingClientRect();
      return { x: clientX - r.left, y: clientY - r.top };
    };
    const fit = () =>
      set(fitCamera({ width: world.offsetWidth, height: world.offsetHeight }, viewport.getBoundingClientRect()));
    actions.current = { fit, reset: () => set(RESET_CAMERA) };

    const saved = readSaved();
    if (saved) {
      set(saved);
      fitted = true;
    }
    // Encuadra una sola vez, cuando el mundo ya tiene tamaño y las fuentes cargaron. Después no se reacomoda: crecer un
    // ejemplo empuja a los de abajo por el flujo normal, sin mover la cámara.
    const observer = new ResizeObserver(() => {
      if (fitted || world.offsetHeight === 0) return;
      fitted = true;
      document.fonts.ready.then(fit);
    });
    observer.observe(world);

    const onPointerDown = (e: PointerEvent) => {
      if (!isPanTarget(e.target, viewport, world) || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault(); // Sólo el fondo: sin selección de texto al arrastrar.
      viewport.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const onPointerMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const before = [...pointers.values()];
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = [...pointers.values()];
      if (after.length === 1) {
        set({ ...camera.current, x: camera.current.x + e.clientX - prev.x, y: camera.current.y + e.clientY - prev.y });
        return;
      }
      // Pellizco: zoom alrededor del punto medio de los dos primeros dedos, más lo que ese punto se desplazó.
      const [a0, b0] = before as [{ x: number; y: number }, { x: number; y: number }];
      const [a1, b1] = after as [{ x: number; y: number }, { x: number; y: number }];
      const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y) || 1;
      const d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
      const m0 = local((a0.x + b0.x) / 2, (a0.y + b0.y) / 2);
      const m1 = local((a1.x + b1.x) / 2, (a1.y + b1.y) / 2);
      const zoomed = zoomAt(camera.current, m0.x, m0.y, d1 / d0);
      set({ ...zoomed, x: zoomed.x + m1.x - m0.x, y: zoomed.y + m1.y - m0.y });
    };
    const endPointer = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
    };
    const endAll = () => {
      for (const id of pointers.keys()) if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
      pointers.clear();
    };
    const onVisibility = () => document.hidden && endAll();

    const onWheel = (e: WheelEvent) => {
      const zoom = e.ctrlKey || e.metaKey; // El pellizco del trackpad llega como rueda con ctrlKey.
      if (!zoom && scrollsNatively(e.target, e.deltaX, e.deltaY, viewport)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1;
      if (zoom) {
        const p = local(e.clientX, e.clientY);
        set(zoomAt(camera.current, p.x, p.y, Math.exp(-e.deltaY * unit * 0.002)));
      } else {
        set({ ...camera.current, x: camera.current.x - e.deltaX * unit, y: camera.current.y - e.deltaY * unit });
      }
    };

    // Atajos sólo con el foco en el lienzo mismo: dentro de un ejemplo, las flechas y el espacio son del componente.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target !== viewport || e.altKey || e.ctrlKey || e.metaKey) return;
      const step = e.shiftKey ? KEY_PAN * 4 : KEY_PAN;
      const c = camera.current;
      const center = { x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 };
      const moves: Record<string, () => Camera> = {
        ArrowLeft: () => ({ ...c, x: c.x + step }),
        ArrowRight: () => ({ ...c, x: c.x - step }),
        ArrowUp: () => ({ ...c, y: c.y + step }),
        ArrowDown: () => ({ ...c, y: c.y - step }),
        "+": () => zoomAt(c, center.x, center.y, 1.25),
        "=": () => zoomAt(c, center.x, center.y, 1.25),
        "-": () => zoomAt(c, center.x, center.y, 0.8),
        "0": () => RESET_CAMERA,
      };
      if (e.key === "f") {
        e.preventDefault();
        fit();
      } else if (moves[e.key]) {
        e.preventDefault();
        set(moves[e.key]());
      }
    };

    // Con overflow oculto el navegador igual desplaza el contenedor al enfocar: la posición la decide la cámara.
    const onScroll = () => {
      viewport.scrollTop = 0;
      viewport.scrollLeft = 0;
    };
    // Un foco fuera de la vista (Tab) mueve la cámara para mostrarlo.
    const onFocusIn = (e: FocusEvent) => {
      if (!(e.target instanceof Element) || e.target === viewport) return;
      // Antes de medir: deshacer el desplazamiento que el navegador ya hizo al enfocar y pintar la cámara pendiente.
      onScroll();
      if (frame) {
        cancelAnimationFrame(frame);
        paint();
      }
      const r = e.target.getBoundingClientRect();
      const v = viewport.getBoundingClientRect();
      if (r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom) return;
      const c = camera.current;
      set({
        ...c,
        x: c.x + v.left + v.width / 2 - (r.left + r.width / 2),
        y: c.y + v.top + v.height / 2 - (r.top + r.height / 2),
      });
    };

    // Los enlaces no sacan del lienzo: uno a un grupo (#lienzo-…) mueve la cámara y el resto no navega.
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!link || !viewport.contains(link)) return;
      e.preventDefault();
      const hash = link.getAttribute("href") ?? "";
      const group = hash.startsWith("#lienzo-") ? document.getElementById(hash.slice(1)) : null;
      if (!group) return;
      const r = group.getBoundingClientRect();
      const v = viewport.getBoundingClientRect();
      const c = camera.current;
      set({ ...c, x: c.x + v.left + 48 - r.left, y: c.y + v.top + 48 - r.top });
    };

    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("pointermove", onPointerMove);
    viewport.addEventListener("pointerup", endPointer);
    viewport.addEventListener("pointercancel", endPointer);
    viewport.addEventListener("lostpointercapture", endPointer);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("keydown", onKeyDown);
    viewport.addEventListener("focusin", onFocusIn);
    viewport.addEventListener("scroll", onScroll);
    viewport.addEventListener("click", onClick);
    window.addEventListener("blur", endAll);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      endAll();
      cancelAnimationFrame(frame);
      clearTimeout(saveTimer);
      observer.disconnect();
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("pointermove", onPointerMove);
      viewport.removeEventListener("pointerup", endPointer);
      viewport.removeEventListener("pointercancel", endPointer);
      viewport.removeEventListener("lostpointercapture", endPointer);
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("keydown", onKeyDown);
      viewport.removeEventListener("focusin", onFocusIn);
      viewport.removeEventListener("scroll", onScroll);
      viewport.removeEventListener("click", onClick);
      window.removeEventListener("blur", endAll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    // z-50 como los portales (menús, selectores, avisos): éstos van después en el DOM y quedan encima.
    <div className="fixed inset-0 z-50 bg-background">
      <div
        ref={viewportRef}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: el lienzo recibe foco para moverlo con el teclado
        tabIndex={0}
        role="application"
        aria-label="Lienzo de primitivas. Flechas para mover, + y - para acercar, F para encuadrar, 0 para volver al inicio."
        className="size-full touch-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <div ref={worldRef} className="w-[186rem] origin-top-left columns-3 gap-24 p-12">
          <PrimitiveGroups />
        </div>
      </div>
      <div className="fixed right-4 bottom-4 flex gap-2 rounded-2xl border border-border bg-card p-1 shadow-lg">
        <Button variant="ghost" size="icon" aria-label="Encuadrar todo" onClick={() => actions.current.fit()}>
          <IconMaximize />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Volver al inicio" onClick={() => actions.current.reset()}>
          <IconFocusCentered />
        </Button>
        <ThemeToggle />
      </div>
    </div>
  );
}
