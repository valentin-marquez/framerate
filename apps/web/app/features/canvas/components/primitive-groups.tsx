import {
  IconArrowRight,
  IconChevronDown,
  IconClipboard,
  IconCopy,
  IconCpu,
  IconFileTypeCsv,
  IconFileTypePdf,
  IconLoader2,
  IconLogout,
  IconPhotoOff,
  IconSearch,
  IconSettings,
  IconStarFilled,
  IconTag,
  IconTrash,
  IconUserCircle,
} from "@tabler/icons-react";
import { useState } from "react";
import { toast } from "sonner";
import { AsyncImage } from "~/shared/components/primitives/async-image";
import { Badge } from "~/shared/components/primitives/badge";
import { Button, type ButtonProps } from "~/shared/components/primitives/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "~/shared/components/primitives/button-group";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/shared/components/primitives/card";
import {
  Carousel,
  CarouselContent,
  CarouselIndicator,
  CarouselItem,
  CarouselNavigation,
} from "~/shared/components/primitives/carousel";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "~/shared/components/primitives/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/shared/components/primitives/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/shared/components/primitives/dropdown-menu";
import { Input } from "~/shared/components/primitives/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "~/shared/components/primitives/input-group";
import { Label } from "~/shared/components/primitives/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "~/shared/components/primitives/select";
import { Separator } from "~/shared/components/primitives/separator";
import { Skeleton } from "~/shared/components/primitives/skeleton";
import { Switch } from "~/shared/components/primitives/switch";
import { Textarea } from "~/shared/components/primitives/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/shared/components/primitives/tooltip";
import { CanvasGroup, Slot } from "./canvas-group";

/** Exige que la lista nombre cada valor de `T`: si una primitiva suma una variante, check-types avisa aquí. */
const covers =
  <T extends string>() =>
  <const L extends readonly T[]>(
    list: L & ([Exclude<T, L[number]>] extends [never] ? unknown : { missing: Exclude<T, L[number]> }),
  ) =>
    list;

type Prop<P, K extends keyof P> = NonNullable<P[K]>;

export const BUTTON_VARIANTS = covers<NonNullable<ButtonProps["variant"]>>()([
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
]);
const BUTTON_TEXT_SIZES = ["xs", "sm", "default", "lg", "wider"] as const;
const BUTTON_ICON_SIZES = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const;
export const BUTTON_SIZES = covers<NonNullable<ButtonProps["size"]>>()([...BUTTON_TEXT_SIZES, ...BUTTON_ICON_SIZES]);
export const BADGE_VARIANTS = covers<Prop<React.ComponentProps<typeof Badge>, "variant">>()([
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "warn",
  "success",
  "link",
]);
export const BUTTON_GROUP_ORIENTATIONS = covers<Prop<React.ComponentProps<typeof ButtonGroup>, "orientation">>()([
  "horizontal",
  "vertical",
]);
export const ADDON_ALIGNS = covers<Prop<React.ComponentProps<typeof InputGroupAddon>, "align">>()([
  "inline-start",
  "inline-end",
  "block-start",
  "block-end",
]);
export const INPUT_GROUP_BUTTON_SIZES = covers<Prop<React.ComponentProps<typeof InputGroupButton>, "size">>()([
  "xs",
  "sm",
  "icon-xs",
  "icon-sm",
]);
export const SELECT_TRIGGER_SIZES = covers<Prop<React.ComponentProps<typeof SelectTrigger>, "size">>()([
  "sm",
  "default",
]);
export const SWITCH_SIZES = covers<Prop<React.ComponentProps<typeof Switch>, "size">>()(["sm", "default"]);
export const CARD_SIZES = covers<Prop<React.ComponentProps<typeof Card>, "size">>()(["sm", "default"]);
export const MENU_ALIGNS = covers<Prop<React.ComponentProps<typeof DropdownMenuContent>, "align">>()([
  "start",
  "center",
  "end",
]);
export const MENU_ITEM_VARIANTS = covers<Prop<React.ComponentProps<typeof DropdownMenuItem>, "variant">>()([
  "default",
  "destructive",
]);
export const TOOLTIP_SIDES = ["top", "right", "bottom", "left"] as const;
export const SEPARATOR_ORIENTATIONS = covers<Prop<React.ComponentProps<typeof Separator>, "orientation">>()([
  "horizontal",
  "vertical",
]);

const SORTS: Record<string, string> = {
  price_asc: "Menor precio",
  price_desc: "Mayor precio",
  popularity: "Más populares",
};

// Peor caso realista del selector: una etiqueta que no cabe en el activador y más opciones de las que caben en pantalla.
const WORST_SORTS: Record<string, string> = {
  despacho: "Más vendidos con despacho gratis a regiones",
  ...SORTS,
  ...Object.fromEntries(
    [
      "Fabricante",
      "Mayor descuento",
      "Recién llegados",
      "Mejor evaluados",
      "Stock en tienda física",
      "Garantía extendida",
      "Ofertas de la semana",
      "Precio con tarjeta",
      "Menor precio por GB",
      "Compatibles con tu cotización",
      "Ñuñoa y Providencia",
    ].map((label, i) => [`o${i}`, label]),
  ),
};

// Imágenes locales de /public: ningún ejemplo pide nada fuera de este servidor.
const PHOTO = "/og-image.png";
const SLIDES = ["/og-image.png", "/img/stores/default-banner.jpg", "/apple-touch-icon.png", "/favicon.svg"];

function SortSelect({ size, disabled }: { size?: "sm" | "default"; disabled?: boolean }) {
  return (
    <Select defaultValue="price_asc" disabled={disabled}>
      <SelectTrigger size={size} className="w-44">
        <SelectValue>{(value: string) => SORTS[value] ?? value}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {Object.entries(SORTS).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ExportMenu({ align }: { align: "start" | "center" | "end" }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />}>
        Guardar como
        <IconChevronDown className="opacity-50" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        <DropdownMenuItem>
          <IconFileTypePdf />
          PDF
        </DropdownMenuItem>
        <DropdownMenuItem>
          <IconFileTypeCsv />
          CSV o Excel
        </DropdownMenuItem>
        <DropdownMenuItem>
          <IconClipboard />
          Copiar al portapapeles
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountMenu() {
  const [inStock, setInStock] = useState(true);
  const [sort, setSort] = useState("price_asc");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="secondary" />}>
        <IconUserCircle />
        Ana
        <IconChevronDown className="opacity-50" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Mi cuenta</DropdownMenuLabel>
          <DropdownMenuItem>
            <IconUserCircle />
            Perfil
            <DropdownMenuShortcut>⌘P</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
            <IconSettings />
            Ajustes (deshabilitado)
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={inStock} onCheckedChange={setInStock}>
          Sólo con stock
        </DropdownMenuCheckboxItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Ordenar por</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
              {Object.entries(SORTS).map(([value, label]) => (
                <DropdownMenuRadioItem key={value} value={value}>
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <IconLogout />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ItemVariantMenu({ variant }: { variant: "default" | "destructive" }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="secondary" />}>
        Abrir menú
        <IconChevronDown className="opacity-50" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem variant={variant}>
          <IconTrash />
          Eliminar cotización
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ConfirmDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <IconTrash />
          Eliminar cotización
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle>¿Eliminar la cotización?</DialogTitle>
          <DialogDescription>No se puede deshacer. Perderás los componentes que elegiste.</DialogDescription>
        </DialogHeader>
        <DialogClose />
        <DialogFooter className="mt-6 gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={() => setOpen(false)}>
            Eliminar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FormDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">Editar cotización</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md rounded-3xl bg-card">
        <DialogHeader>
          <DialogTitle>Editar cotización</DialogTitle>
          <DialogDescription>Cambia el nombre y la descripción.</DialogDescription>
        </DialogHeader>
        <form
          className="mt-4 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="lienzo-dialog-name">Nombre</Label>
            <Input id="lienzo-dialog-name" defaultValue="PC gamer 1440p" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="lienzo-dialog-desc">Descripción</Label>
            <Textarea id="lienzo-dialog-desc" placeholder="Opcional" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="link" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">Guardar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const CommandBody = () => (
  <>
    <CommandInput placeholder="Buscar productos, categorías…" />
    <CommandList>
      <CommandEmpty>No encontramos resultados.</CommandEmpty>
      <CommandGroup heading="Categorías">
        <CommandItem>
          <IconTag />
          Tarjetas de video
        </CommandItem>
        <CommandItem>
          <IconCpu />
          Procesadores
        </CommandItem>
        <CommandItem>
          <IconTag />
          Placas madre
        </CommandItem>
        <CommandItem>
          <IconTag />
          Memorias RAM
        </CommandItem>
        <CommandItem disabled>
          <IconTag />
          Gabinetes (deshabilitado)
        </CommandItem>
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup heading="Acciones">
        <CommandItem>
          <IconSettings />
          Ajustes
          <CommandShortcut>⌘,</CommandShortcut>
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </>
);

function CommandInDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <IconSearch />
        Abrir paleta
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Buscar"
        description="Busca productos y categorías"
        showCloseButton
      >
        <Command className="md:w-120">
          <CommandBody />
        </Command>
      </CommandDialog>
    </>
  );
}

const TOASTS = [
  ["normal", () => toast("Reporte enviado. Gracias por ayudarnos a moderar.")],
  ["success", () => toast.success("Cuenta de Google conectada")],
  ["error", () => toast.error("No pudimos guardar los cambios. Intenta de nuevo.")],
  ["warning", () => toast.warning("Algunos productos están sin stock")],
  ["info", () => toast.info("Los precios se actualizan cada 6 horas")],
  ["loading", () => toast.loading("Verificando el DNS…")],
  [
    "con acción",
    () =>
      toast("Producto quitado", {
        description: "RTX 5060 de «Mi PC gamer»",
        action: { label: "Deshacer", onClick: () => {} },
      }),
  ],
] as const;

export function PrimitiveGroups() {
  return (
    <>
      <CanvasGroup id="boton-estilo" title="Botón: estilo (variant)">
        {BUTTON_VARIANTS.map((variant) => (
          <Slot key={variant} label={variant}>
            <Button variant={variant}>Continuar</Button>
          </Slot>
        ))}
      </CanvasGroup>

      <CanvasGroup id="boton-tamano" title="Botón: tamaño (size)">
        {BUTTON_TEXT_SIZES.map((size) => (
          <Slot key={size} label={size}>
            <Button size={size}>Continuar</Button>
          </Slot>
        ))}
        {BUTTON_ICON_SIZES.map((size) => (
          <Slot key={size} label={size}>
            <Button size={size} aria-label="Buscar">
              <IconSearch />
            </Button>
          </Slot>
        ))}
      </CanvasGroup>

      <CanvasGroup id="boton-estado" title="Botón: estados y contenido">
        <Slot label="normal">
          <Button>Continuar</Button>
        </Slot>
        <Slot label="disabled">
          <Button disabled>Continuar</Button>
        </Slot>
        <Slot label="aria-invalid">
          <Button aria-invalid>Continuar</Button>
        </Slot>
        <Slot label="cargando (disabled + spinner)">
          <Button disabled>
            <IconLoader2 className="animate-spin" />
            Continuar
          </Button>
        </Slot>
        <Slot label='ícono data-icon="inline-start"'>
          <Button>
            <IconSearch data-icon="inline-start" />
            Continuar
          </Button>
        </Slot>
        <Slot label='ícono data-icon="inline-end"'>
          <Button>
            Continuar
            <IconArrowRight data-icon="inline-end" />
          </Button>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="grupo-botones" title="Grupo de botones: orientación y composición">
        {BUTTON_GROUP_ORIENTATIONS.map((orientation) => (
          <Slot key={orientation} label={`orientation="${orientation}"`}>
            <ButtonGroup orientation={orientation}>
              <Button variant="outline">Precio</Button>
              <Button variant="outline">Popularidad</Button>
              <Button variant="outline">Nombre</Button>
            </ButtonGroup>
          </Slot>
        ))}
        <Slot label="con ButtonGroupSeparator">
          <ButtonGroup>
            <Button variant="secondary">
              <IconCopy />
              Copiar enlace
            </Button>
            <ButtonGroupSeparator />
            <Button variant="secondary" size="icon" aria-label="Eliminar">
              <IconTrash />
            </Button>
          </ButtonGroup>
        </Slot>
        <Slot label="con ButtonGroupText" wide>
          <ButtonGroup className="w-72">
            <ButtonGroupText>
              <Label htmlFor="lienzo-username">@</Label>
            </ButtonGroupText>
            <InputGroup className="h-10 w-full">
              <InputGroupInput id="lienzo-username" placeholder="usuario" defaultValue="ana" />
            </InputGroup>
          </ButtonGroup>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="insignia" title="Insignia: estilo (variant)">
        {BADGE_VARIANTS.map((variant) => (
          <Slot key={variant} label={variant}>
            <Badge variant={variant}>Destacada</Badge>
          </Slot>
        ))}
        <Slot label='con ícono (data-icon="inline-start")'>
          <Badge>
            <IconStarFilled data-icon="inline-start" />
            Destacada
          </Badge>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="campo" title="Campo y área de texto: estados">
        <Slot label="Input vacío">
          <Input placeholder="tu@correo.cl" aria-label="Correo" />
        </Slot>
        <Slot label="Input con valor">
          <Input defaultValue="tu@correo.cl" aria-label="Correo" />
        </Slot>
        <Slot label="Input aria-invalid">
          <Input defaultValue="tu@correo.cl" aria-label="Correo" aria-invalid />
        </Slot>
        <Slot label="Input disabled">
          <Input defaultValue="tu@correo.cl" aria-label="Correo" disabled />
        </Slot>
        <Slot label="Textarea vacío">
          <Textarea placeholder="Cuéntanos tu experiencia" aria-label="Comentario" />
        </Slot>
        <Slot label="Textarea con valor">
          <Textarea defaultValue="Llegó en dos días y bien embalado." aria-label="Comentario" />
        </Slot>
        <Slot label="Textarea aria-invalid">
          <Textarea defaultValue="Llegó en dos días y bien embalado." aria-label="Comentario" aria-invalid />
        </Slot>
        <Slot label="Textarea disabled">
          <Textarea defaultValue="Llegó en dos días y bien embalado." aria-label="Comentario" disabled />
        </Slot>
        <Slot label="con Label">
          <div className="grid w-full gap-2">
            <Label htmlFor="lienzo-email">Correo</Label>
            <Input id="lienzo-email" placeholder="tu@correo.cl" />
          </div>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="grupo-campo" title="Grupo de campo: alineación del addon (align)">
        {ADDON_ALIGNS.map((align) => (
          <Slot key={align} label={align}>
            <InputGroup>
              <InputGroupInput placeholder="Precio desde" aria-label="Precio desde" />
              <InputGroupAddon align={align}>CLP</InputGroupAddon>
            </InputGroup>
          </Slot>
        ))}
      </CanvasGroup>

      <CanvasGroup id="grupo-campo-boton" title="Grupo de campo: tamaño del botón (InputGroupButton size)">
        {INPUT_GROUP_BUTTON_SIZES.map((size) => (
          <Slot key={size} label={size}>
            <InputGroup>
              <InputGroupInput placeholder="tu@correo.cl" aria-label="Correo" />
              <InputGroupAddon align="inline-end">
                {size.startsWith("icon") ? (
                  <InputGroupButton size={size} aria-label="Enviar">
                    <IconArrowRight />
                  </InputGroupButton>
                ) : (
                  <InputGroupButton size={size}>Enviar</InputGroupButton>
                )}
              </InputGroupAddon>
            </InputGroup>
          </Slot>
        ))}
        <Slot label="con InputGroupTextarea" wide>
          <InputGroup>
            <InputGroupTextarea placeholder="Escribe una respuesta…" aria-label="Respuesta" />
            <InputGroupAddon align="block-end" className="justify-between">
              <span className="text-xs">0/1000</span>
              <InputGroupButton variant="default" size="sm" className="h-7 px-3">
                Publicar
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="selector" title="Selector: tamaño del activador y estados">
        {SELECT_TRIGGER_SIZES.map((size) => (
          <Slot key={size} label={`size="${size}"`}>
            <SortSelect size={size} />
          </Slot>
        ))}
        <Slot label="disabled">
          <SortSelect disabled />
        </Slot>
        <Slot label="caso extremo: texto largo y 14 opciones">
          <Select defaultValue="despacho">
            <SelectTrigger className="w-44">
              <SelectValue>{(value: string) => WORST_SORTS[value] ?? value}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(WORST_SORTS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Slot>
        <Slot label="con grupo, etiqueta y separador">
          <Select defaultValue="es">
            <SelectTrigger className="w-44">
              <SelectValue>
                {(value: string) => ({ es: "Español", en: "English", arn: "Mapudungun" })[value]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Idioma</SelectLabel>
                <SelectItem value="es">Español</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectGroup>
              <SelectSeparator />
              <SelectItem value="arn">Mapudungun</SelectItem>
            </SelectContent>
          </Select>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="interruptor" title="Interruptor: tamaño y estados">
        {SWITCH_SIZES.map((size) => (
          <Slot key={size} label={`size="${size}"`}>
            <Switch size={size} defaultChecked aria-label="Sólo con stock" />
          </Slot>
        ))}
        <Slot label="apagado">
          <Switch aria-label="Sólo con stock" />
        </Slot>
        <Slot label="encendido">
          <Switch defaultChecked aria-label="Sólo con stock" />
        </Slot>
        <Slot label="disabled">
          <Switch disabled defaultChecked aria-label="Sólo con stock" />
        </Slot>
        <Slot label="con Label">
          <Label className="gap-3 text-foreground">
            <Switch defaultChecked />
            Sólo con stock
          </Label>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="tarjeta" title="Tarjeta: tamaño (size) y composición">
        {CARD_SIZES.map((size) => (
          <Slot key={size} label={`size="${size}"`} wide>
            <Card size={size} className="w-full">
              <CardHeader>
                <CardTitle>Historial de precios</CardTitle>
                <CardDescription>Mira cuánto costó antes de comprar.</CardDescription>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          </Slot>
        ))}
        <Slot label="con CardAction y CardFooter" wide>
          <Card className="w-full">
            <CardHeader className="border-b">
              <CardTitle>Reseñas</CardTitle>
              <CardDescription>Con acción y pie.</CardDescription>
              <CardAction>
                <Button size="sm" variant="secondary">
                  Escribir
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Todavía no hay reseñas de esta tienda.</p>
            </CardContent>
            <CardFooter className="border-t">
              <Button variant="link" className="px-0">
                Ver todas
              </Button>
            </CardFooter>
          </Card>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="menu" title="Menú desplegable: alineación (align), ítem (variant) y composición">
        {MENU_ALIGNS.map((align) => (
          <Slot key={align} label={`align="${align}"`}>
            <ExportMenu align={align} />
          </Slot>
        ))}
        {MENU_ITEM_VARIANTS.map((variant) => (
          <Slot key={variant} label={`DropdownMenuItem variant="${variant}"`}>
            <ItemVariantMenu variant={variant} />
          </Slot>
        ))}
        <Slot label="completo: etiqueta, atajo, disabled, checkbox, submenú con radio">
          <AccountMenu />
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="tooltip" title="Tooltip: lado (side)">
        {TOOLTIP_SIDES.map((side) => (
          <Slot key={side} label={`side="${side}"`}>
            <Tooltip>
              <TooltipTrigger render={<Button variant="secondary" />}>Pasa el puntero</TooltipTrigger>
              <TooltipContent side={side}>Agrega este producto a una cotización</TooltipContent>
            </Tooltip>
          </Slot>
        ))}
      </CanvasGroup>

      <CanvasGroup id="dialogo" title="Diálogo y paleta de comandos">
        <Slot label="Dialog de confirmación">
          <ConfirmDialog />
        </Slot>
        <Slot label="Dialog con formulario">
          <FormDialog />
        </Slot>
        <Slot label="CommandDialog">
          <CommandInDialog />
        </Slot>
        <Slot label="Command en línea (lista con scroll)" wide>
          <Command className="max-h-64 border border-border">
            <CommandBody />
          </Command>
        </Slot>
      </CanvasGroup>

      <CanvasGroup id="avisos" title="Avisos (toast): tipo">
        {TOASTS.map(([label, show]) => (
          <Slot key={label} label={label}>
            <Button variant="secondary" onClick={show}>
              Mostrar aviso
            </Button>
          </Slot>
        ))}
      </CanvasGroup>

      <CanvasGroup id="contenido" title="Contenido: imagen, esqueleto, separador y carrusel">
        <Slot label="AsyncImage con imagen">
          <div className="size-32 overflow-hidden rounded-2xl border border-border bg-card">
            <AsyncImage
              src={PHOTO}
              alt="Logo de Framerate"
              className="size-full object-cover"
              fallback={<Skeleton className="size-full rounded-none" />}
            />
          </div>
        </Slot>
        <Slot label="AsyncImage sin URL">
          <div className="size-32 overflow-hidden rounded-2xl border border-border bg-card">
            <AsyncImage src={undefined} alt="" className="size-full" />
          </div>
        </Slot>
        <Slot label="AsyncImage que falla">
          <div className="size-32 overflow-hidden rounded-2xl border border-border bg-card">
            <AsyncImage
              src="/no-existe.png"
              alt=""
              className="size-full"
              errorFallback={<IconPhotoOff className="size-8 text-muted-foreground/50" />}
            />
          </div>
        </Slot>
        <Slot label="Skeleton">
          <div className="flex w-full items-center gap-3">
            <Skeleton className="size-12 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        </Slot>
        {SEPARATOR_ORIENTATIONS.map((orientation) => (
          <Slot key={orientation} label={`Separator orientation="${orientation}"`}>
            <div className="flex h-10 w-full items-center justify-center gap-3 text-muted-foreground text-sm">
              <span>8 productos</span>
              <Separator orientation={orientation} className={orientation === "horizontal" ? "w-12" : undefined} />
              <span>3 marcas</span>
            </div>
          </Slot>
        ))}
        <Slot label="Carousel con navegación e indicador" wide>
          <Carousel className="w-full">
            <CarouselContent className="-ml-3">
              {SLIDES.map((src) => (
                <CarouselItem key={src} className="basis-1/2 pl-3">
                  <img src={src} alt="" className="aspect-[4/3] w-full rounded-2xl bg-secondary object-cover" />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselNavigation alwaysShow className="right-1 left-1 w-auto" />
            <CarouselIndicator className="bottom-3" />
          </Carousel>
        </Slot>
      </CanvasGroup>
    </>
  );
}
