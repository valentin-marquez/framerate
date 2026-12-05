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
        success: <IconCircleCheck className="size-5 animate-in fade-in-0 zoom-in-95 duration-base ease-out" />,
        info: <IconInfoCircle className="size-4" />,
        warning: <IconAlertTriangle className="size-4" />,
        error: <IconAlertOctagon className="size-4" />,
        loading: <IconLoader className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--primary)",
          "--normal-text": "var(--primary-foreground)",
          "--normal-border": "var(--border-border)",
          "--border-radius": "var(--radius-xl)",
          "--success-bg-color": "var(--success)",
          "--min-width": "200px",
        } as React.CSSProperties
      }
      toastOptions={{
        // Sonner fija sus duraciones; sólo se le cambia la curva. En línea porque su CSS no va en capa y gana a Tailwind.
        style: { transitionTimingFunction: "var(--ease-out)" },
        classNames: {
          toast:
            "group toast font-sans text-paragraph-sm md:text-paragraph-md group-[.toaster]:bg-primary group-[.toaster]:text-primary-foreground group-[.toaster]:border-border min-w-[280px] md:min-w-[400px] p-4 md:p-5 select-none",
          title: "text-label-sm md:text-label-md text-primary-foreground",
          description: "!text-primary-foreground/70 text-paragraph-xs md:text-paragraph-sm",
          // La acción va invertida respecto del aviso: con el mismo color de fondo no se veía.
          actionButton:
            "!bg-primary-foreground !text-primary !rounded-lg !h-8 !px-3 text-label-sm transition-opacity hover:opacity-90",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground text-label-sm md:text-label-md px-3 md:px-4",
          success: "!bg-success !text-success-foreground !border-success",
          // Rojo más oscuro que --destructive y texto blanco en ambos temas: el rosado de destructive-foreground sobre el
          // rojo no llegaba a 4,5:1.
          error:
            "!bg-[oklch(0.5_0.19_26)] !text-white !border-transparent [&_[data-title]]:!text-white [&_[data-description]]:!text-white/80",
          warning: "!bg-warning !text-warning-foreground !border-warning",
          info: "!bg-info !text-info-foreground !border-info",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
