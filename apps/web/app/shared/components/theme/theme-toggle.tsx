import { IconMoon, IconSun } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { cn } from "~/shared/lib/utils";
import { Button } from "../primitives/button";

/**
 * El tema nuevo se revela en un círculo que crece desde el botón: View Transitions de tipo `theme`, con la animación en
 * app.css (`theme-reveal`). Aquí sólo se fija el centro y se cambia la clase del `<html>` dentro de la captura; el efecto
 * de root.tsx llega después y deja la misma. Sin View Transitions o con movimiento reducido, el cambio es seco.
 */
function revealTheme(button: HTMLElement, dark: boolean, done: () => void) {
  const root = document.documentElement;
  // Con el tema cambian los colores de toda la página y cada `transition-colors` arrancaba su transición (más de mil
  // en la home, ~100 ms con CPU ×4). Se apagan en el mismo cálculo de estilos del cambio y vuelven al terminar.
  const apply = () => {
    root.classList.remove("light", "dark");
    root.classList.add(dark ? "dark" : "light", "theme-switching");
  };
  const settle = () => {
    root.classList.remove("theme-switching");
    done();
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || typeof ViewTransition === "undefined" || !("types" in ViewTransition.prototype)) {
    apply();
    requestAnimationFrame(settle);
    return;
  }
  const r = button.getBoundingClientRect();
  root.style.setProperty("--reveal-x", `${r.left + r.width / 2}px`);
  root.style.setProperty("--reveal-y", `${r.top + r.height / 2}px`);
  // La cookie se guarda al terminar: su respuesta revalida los loaders y ese render competía con las capturas.
  document.startViewTransition({ update: apply, types: ["theme"] }).finished.finally(settle);
}

/**
 * Alterna claro y oscuro sin sesión: guarda la cookie con la misma ruta que Ajustes. El ícono es el del modo actual
 * (luna en oscuro, sol en claro) y sale del `<html>` por CSS, no del estado: el script del head ya fijó la clase, así no
 * cambia al hidratar con el tema del sistema.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const fetcher = useFetcher({ key: "theme-fetcher" });
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Cambiar entre tema claro y oscuro"
      className={cn("shrink-0 rounded-xl border-border/60", className)}
      onClick={(e) => {
        // Del <html> y no del estado: la cookie se guarda al terminar y un segundo clic rápido repetía la dirección.
        const toDark = !document.documentElement.classList.contains("dark");
        const theme = toDark ? "dark" : "light";
        revealTheme(e.currentTarget, toDark, () =>
          fetcher.submit({ theme }, { method: "post", action: "/theme-switcher" }),
        );
      }}
    >
      <IconMoon className="hidden size-[18px] dark:block" />
      <IconSun className="size-[18px] dark:hidden" />
    </Button>
  );
}
