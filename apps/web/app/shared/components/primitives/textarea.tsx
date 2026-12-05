import type * as React from "react";

import { cn } from "~/shared/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "hover:border-black/20 dark:hover:border-white/20 text-secondary-foreground bg-card border-black/10 shadow-[0_1px_2px_rgb(0_0_0/0.04)] dark:bg-input/30 dark:border-white/10 dark:shadow-none focus-visible:border-ring/45 focus-visible:ring-ring/12 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 resize-none rounded-xl border px-3 py-3 text-base transition-colors focus-visible:ring-2 aria-invalid:ring-[3px] md:text-sm placeholder:text-muted-foreground flex field-sizing-content min-h-16 w-full outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
