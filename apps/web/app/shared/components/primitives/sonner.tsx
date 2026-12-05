import { IconAlertOctagon, IconAlertTriangle, IconCircleCheck, IconInfoCircle, IconLoader } from "@tabler/icons-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useTheme } from "~/shared/lib/client";

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <IconCircleCheck className="size-5 text-success-ink animate-in fade-in-0 zoom-in-95 duration-base ease-out" />
        ),
        info: <IconInfoCircle className="size-5 text-muted-foreground" />,
        warning: <IconAlertTriangle className="size-5 text-warn-ink" />,
        error: <IconAlertOctagon className="size-5 text-destructive-ink" />,
        loading: <IconLoader className="size-5 animate-spin text-muted-foreground" />,
      }}
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "color-mix(in oklab, var(--foreground) 15%, transparent)",
          "--border-radius": "var(--radius-xl)",
          "--width": "380px",
        } as React.CSSProperties
      }
      toastOptions={{
        // Sonner fija sus duraciones; sólo se le cambia la curva. En línea porque su CSS no va en capa y gana a Tailwind.
        style: { transitionTimingFunction: "var(--ease-out)" },
        // Sin sombra: el aviso se separa por su borde. El tinte de estado se mezcla con la tarjeta (no con transparente)
        // para que el contenido de abajo no se vea a través.
        classNames: {
          toast: "group toast font-sans !shadow-none gap-3 p-4 select-none",
          title: "text-label-sm",
          description: "!text-muted-foreground text-paragraph-sm",
          actionButton: "!bg-foreground !text-background !rounded-lg !h-8 !px-3 text-label-sm",
          cancelButton: "!bg-secondary !text-secondary-foreground !rounded-lg !h-8 !px-3 text-label-sm",
          success: "!bg-[color-mix(in_oklab,var(--success)_10%,var(--card))] !border-success/30",
          error: "!bg-[color-mix(in_oklab,var(--destructive)_10%,var(--card))] !border-destructive/30",
          warning: "!bg-[color-mix(in_oklab,var(--warn)_10%,var(--card))] !border-warn/30",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
