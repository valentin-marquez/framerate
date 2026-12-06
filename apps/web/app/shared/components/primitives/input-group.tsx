"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { Button } from "~/shared/components/primitives/button";
import { Input } from "~/shared/components/primitives/input";
import { Textarea } from "~/shared/components/primitives/textarea";
import { cn } from "~/shared/lib/utils";

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: this is a div for styling purposes
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "field h-9 rounded-lg overflow-hidden transition-colors has-[>textarea]:rounded-xl has-data-[align=block-end]:rounded-xl has-data-[align=block-start]:rounded-xl has-[>[data-align^=block]]:h-auto has-[>[data-align^=block]]:flex-col has-[>[data-align^=block]]:[&>input]:min-h-10 has-[>textarea]:h-auto group/input-group relative flex w-full min-w-0 items-stretch outline-none",
        className,
      )}
      {...props}
    />
  );
}

// Cada addon es un tramo propio, separado del campo por una línea del color del borde (--field-edge, de field). Los de
// bloque van un paso más chicos: arriba o abajo del campo son una nota, y no deben leerse como el título.
const inputGroupAddonVariants = cva(
  "text-muted-foreground gap-2 text-label-sm group-data-[disabled=true]/input-group:opacity-50 **:data-[slot=kbd]:bg-muted-foreground/10 **:data-[slot=kbd]:rounded-md **:data-[slot=kbd]:px-1.5 [&>svg:not([class*='size-'])]:size-4 flex cursor-text items-center select-none border-(color:--field-edge) has-[>button]:p-0",
  {
    variants: {
      align: {
        "inline-start": "order-first shrink-0 px-3 border-r",
        "inline-end": "order-last shrink-0 px-3 border-l",
        "block-start":
          "text-label-xs order-first w-full justify-between py-2 pl-3 pr-2 border-b has-[>button]:py-2 has-[>button]:pl-3 has-[>button]:pr-2",
        "block-end":
          "text-label-xs order-last w-full justify-between py-2 pl-3 pr-2 border-t has-[>button]:py-2 has-[>button]:pl-3 has-[>button]:pr-2",
      },
    },
    defaultVariants: {
      align: "inline-start",
    },
  },
);

function InputGroupAddon({
  className,
  align = "inline-start",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
  const focusSiblingInput = (currentTarget: HTMLElement) => {
    currentTarget.parentElement?.querySelector("input")?.focus();
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: this is a div for styling purposes
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) {
          return;
        }
        focusSiblingInput(e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") {
          return;
        }
        if ((e.target as HTMLElement).closest("button")) {
          return;
        }
        e.preventDefault();
        focusSiblingInput(e.currentTarget);
      }}
      {...props}
    />
  );
}

// En un tramo inline el botón ocupa todo el alto y el ancho del tramo; en uno de bloque es un botón normal, con el
// radio del grupo (rounded-xl) menos los 8 px que lo separan de la esquina.
const inputGroupButtonVariants = cva(
  "text-label-sm shadow-none in-data-[align^=inline]:h-full in-data-[align^=inline]:rounded-none in-data-[align^=inline]:active:scale-100 in-data-[align^=inline]:active:bg-foreground/[0.06] in-data-[align^=block]:rounded-[calc(var(--radius-xl)-8px)]",
  {
    variants: {
      size: {
        xs: "h-7 px-3",
        sm: "h-8 px-3.5",
        "icon-xs": "size-7 in-data-[align^=inline]:w-9 [&>svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8 in-data-[align^=inline]:w-10",
      },
    },
    defaultVariants: {
      size: "xs",
    },
  },
);

function InputGroupButton({
  className,
  type = "button",
  variant = "ghost",
  size = "xs",
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "size" | "type"> &
  VariantProps<typeof inputGroupButtonVariants> & {
    type?: "button" | "submit" | "reset";
  }) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    >
      {/* En un tramo inline el botón no se achica (es parte del borde del campo): se achica su contenido. */}
      <span className="inline-flex items-center gap-[inherit] transition-transform in-data-[align^=inline]:group-active/button:scale-[0.92]">
        {children}
      </span>
    </Button>
  );
}

function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "text-muted-foreground gap-2 text-paragraph-sm [&_svg:not([class*='size-'])]:size-4 flex items-center [&_svg]:pointer-events-none",
        className,
      )}
      {...props}
    />
  );
}

function InputGroupInput({ className, ...props }: React.ComponentProps<"input">) {
  return <Input data-slot="input-group-control" className={cn("h-auto rounded-none flex-1", className)} {...props} />;
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <Textarea
      data-slot="input-group-control"
      className={cn("rounded-none py-2 flex-1 resize-none", className)}
      {...props}
    />
  );
}

export { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupInput, InputGroupTextarea };
