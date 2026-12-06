import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "~/shared/lib/utils";

const raised = (variant: string) =>
  `btn-raised ${variant} bg-(color:--btn-fill) text-(color:--btn-ink) border-(color:--btn-edge) shadow-(--btn-shadow) aria-invalid:border-destructive dark:aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/25 aria-invalid:ring-2`;

// font-medium además de text-label-sm: si quien lo usa le pasa text-xs, cn descarta el estilo y con él el peso.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-label-sm font-medium transition-[color,background-color,border-color,opacity,scale] active:scale-[0.97] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border border-transparent bg-clip-padding shrink-0 outline-none group/button select-none cursor-pointer focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 focus-visible:ring-[3px] aria-invalid:ring-[3px]",
  {
    variants: {
      variant: {
        // Ver btn-raised en app.css: los colores salen de variables por variante, el volumen es el mismo para todas.
        default: raised("btn-primary"),
        // Con el borde y el fondo de un campo (field): el botón que no compite con el primario ni con el secundario.
        outline:
          "border-foreground/14 bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.05)] hover:bg-foreground/[0.04] active:bg-foreground/[0.07] aria-expanded:bg-foreground/[0.06] dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.09]",
        secondary: raised("btn-secondary"),
        ghost:
          "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground active:bg-foreground/[0.08] aria-expanded:bg-foreground/[0.06] aria-expanded:text-foreground dark:hover:bg-white/[0.06] dark:active:bg-white/[0.09] dark:aria-expanded:bg-white/[0.08]",
        destructive: raised("btn-destructive focus-visible:ring-destructive/30"),
        link: "text-primary/50 font-medium hover:text-primary",
      },
      size: {
        default: "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2.5 text-label-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        lg: "h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-9",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
        wider: "px-6 h-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = ButtonPrimitive.Props & VariantProps<typeof buttonVariants>;

function Button({ className, variant = "default", size = "default", ...props }: ButtonProps) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
