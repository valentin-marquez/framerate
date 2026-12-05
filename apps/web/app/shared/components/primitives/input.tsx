import { Input as InputPrimitive } from "@base-ui/react/input";
import type * as React from "react";

import { cn } from "~/shared/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "bg-card border-[1.5px] border-foreground/20 dark:bg-input/30 dark:border-white/15 hover:border-foreground/30 dark:hover:border-white/30 focus-visible:border-foreground dark:focus-visible:border-foreground aria-invalid:border-destructive dark:aria-invalid:border-destructive h-9 rounded-lg px-3 py-1 text-secondary-foreground text-paragraph-md transition-colors file:h-7 file:text-label-sm md:text-paragraph-sm file:text-foreground placeholder:text-muted-foreground w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
