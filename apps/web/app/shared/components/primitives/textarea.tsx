import type * as React from "react";

import { cn } from "~/shared/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "text-secondary-foreground bg-card border-[1.5px] border-foreground/20 dark:bg-input/30 dark:border-white/15 hover:border-foreground/30 dark:hover:border-white/30 focus-visible:border-foreground dark:focus-visible:border-foreground aria-invalid:border-destructive dark:aria-invalid:border-destructive resize-none rounded-xl px-3 py-3 text-paragraph-md transition-colors md:text-paragraph-sm placeholder:text-muted-foreground flex field-sizing-content min-h-16 w-full outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
