import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "~/shared/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[color,background-color,border-color,opacity,scale] active:scale-[0.97] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border border-transparent bg-clip-padding shrink-0 outline-none group/button select-none cursor-pointer focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 focus-visible:ring-[3px] aria-invalid:ring-[3px]",
  {
    variants: {
      variant: {
        // Botones táctiles: un filo de luz arriba, un borde un tono más marcado que el relleno y una sombra corta. El
        // primario además brilla desde abajo; al presionar, los dos se aplanan y la sombra pasa adentro.
        default:
          "bg-primary bg-[radial-gradient(90%_70%_at_50%_130%,rgb(255_255_255/0.28),transparent_70%)] text-primary-foreground border-[oklch(0.34_0_0)] shadow-[inset_0_1px_0_rgb(255_255_255/0.14),inset_0_-1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.3),0_2px_6px_-2px_rgb(0_0_0/0.25)] hover:bg-[radial-gradient(100%_80%_at_50%_130%,rgb(255_255_255/0.38),transparent_70%)] active:bg-none active:shadow-[inset_0_1px_3px_rgb(0_0_0/0.5)] aria-expanded:bg-none aria-expanded:text-primary-foreground dark:bg-[radial-gradient(90%_70%_at_50%_130%,rgb(0_0_0/0.12),transparent_70%)] dark:border-black/30 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_1px_2px_rgb(0_0_0/0.5)] dark:hover:bg-none dark:active:bg-[radial-gradient(90%_70%_at_50%_130%,rgb(0_0_0/0.2),transparent_70%)]",
        outline:
          "border-border bg-border/90 hover:bg-border/90 hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "bg-card bg-linear-to-b from-white to-black/[0.04] text-foreground border-black/10 shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_1px_2px_rgb(0_0_0/0.06),0_2px_6px_-2px_rgb(0_0_0/0.08)] hover:to-transparent active:from-black/[0.04] active:to-black/[0.04] active:shadow-[inset_0_1px_2px_rgb(0_0_0/0.08)] aria-expanded:from-black/[0.04] aria-expanded:text-foreground dark:bg-secondary dark:from-white/8 dark:to-transparent dark:border-white/10 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] dark:hover:from-white/12 dark:active:from-transparent",
        ghost:
          "text-muted-foreground hover:bg-muted/30 hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted/30 aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30",
        link: "text-primary/50 font-medium hover:text-primary",
      },
      size: {
        default: "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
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
