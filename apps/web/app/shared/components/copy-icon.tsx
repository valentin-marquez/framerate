import { IconCheck, IconCopy } from "@tabler/icons-react";
import { cn } from "~/shared/lib/utils";

const icon = "col-start-1 row-start-1 size-3.5 transition-[opacity,scale] duration-fast ease-out";

/** Copiar y ✓ superpuestos: el que entra crece desde 0,25 mientras el otro se encoge, sin salto de ícono. */
export function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <span className="grid" aria-hidden>
      <IconCopy className={cn(icon, copied && "scale-25 opacity-0")} />
      <IconCheck className={cn(icon, "text-primary", !copied && "scale-25 opacity-0")} />
    </span>
  );
}
