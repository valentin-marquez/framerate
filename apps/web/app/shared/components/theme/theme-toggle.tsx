import { IconMoon, IconSun } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { cn } from "~/shared/lib/utils";
import { Button } from "../primitives/button";

/**
 * Cambio seco a propósito: una View Transition (círculo o fundido) no arranca hasta que la página nueva está dibujada,
 * y esa espera se sentía como carga. La clase del `<html>` se cambia aquí; el efecto de root.tsx llega después y deja la
 * misma.
 */
function applyTheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(dark ? "dark" : "light", "theme-switching");
  // Dos cuadros: el primero se dibuja con las transiciones apagadas; quitarla antes las dispararía igual.
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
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
      onClick={() => {
        const dark = !document.documentElement.classList.contains("dark");
        applyTheme(dark);
        fetcher.submit({ theme: dark ? "dark" : "light" }, { method: "post", action: "/theme-switcher" });
      }}
    >
      <IconMoon className="hidden size-[18px] dark:block" />
      <IconSun className="size-[18px] dark:hidden" />
    </Button>
  );
}
