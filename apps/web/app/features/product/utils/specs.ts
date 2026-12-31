import type { ProductSummary } from "@framerate/contracts";

const upper = (value: unknown) => (typeof value === "string" ? value.toUpperCase() : null);
const withUnit = (value: unknown, unit: string) => (typeof value === "number" ? `${value}${unit}` : null);

const RESOLUTION: Record<string, string> = {
  "1920x1080": "Full HD",
  "2560x1440": "QHD",
  "3840x2160": "4K",
  "2560x1080": "UW FHD",
  "3440x1440": "UW QHD",
  "5120x1440": "Dual QHD",
};

const wireless = (value: unknown) =>
  value === true || value === "true" ? "Inalámbrico" : value === false || value === "false" ? "Con cable" : null;
const capitalized = (value: unknown) =>
  typeof value === "string" && value ? value[0]?.toUpperCase() + value.slice(1).replaceAll("_", " ") : null;
const count = (value: unknown, one: string, many: string) =>
  typeof value === "number" && value > 0 ? `${value} ${value === 1 ? one : many}` : null;
const labeled = (value: unknown, labels: Record<string, string>) =>
  typeof value === "string" ? (labels[value.toLowerCase().replaceAll("_", " ")] ?? null) : null;

const CASE_FORMAT = { atx: "ATX", matx: "Micro ATX", itx: "Mini ITX", eatx: "E-ATX", sff: "SFF", htpc: "HTPC" };
const GAMEPAD_PLATFORM = {
  ps5: "PS5",
  ps4: "PS4",
  xbox: "Xbox",
  switch: "Switch",
  pc: "PC",
  "ps5 pc": "PS5 y PC",
  "ps4 pc": "PS4 y PC",
  "ps4 ps5 pc": "PS4, PS5 y PC",
  "xbox pc": "Xbox y PC",
  "switch pc": "Switch y PC",
};
const GAMEPAD_STICKS = { hall: "Efecto Hall", tmr: "TMR" };
const KEYBOARD_TYPE = { mechanical: "Mecánico", magnetic: "Magnético", membrane: "Membrana", optical: "Óptico" };

function cooler(type: unknown, radiatorMm: unknown) {
  if (type === "aio") return typeof radiatorMm === "number" ? `Líquida ${radiatorMm} mm` : "Líquida";
  return type === "air" ? "Aire" : null;
}

/**
 * Hasta tres especificaciones que identifican el producto dentro de su categoría (para tarjetas). `attributes` es la
 * huella de matching; lo que no está ahí (el socket de un procesador) sale de `specs`, las de la ficha.
 */
export function getSpecsSummary({
  category,
  attributes: a,
  specs,
}: Pick<ProductSummary, "category" | "attributes" | "specs">) {
  // Una API anterior a #251 (o una respuesta en caché) no trae `specs`: la tarjeta no puede caerse por eso.
  const s = Object.fromEntries((specs ?? []).map((spec) => [spec.key, spec.value]));
  const summary: Partial<Record<ProductSummary["category"], (string | null)[]>> = {
    gpu: [upper(a.chipset), withUnit(a.vram, "GB")],
    cpu: [upper(s.socket), count(s.cores_total, "núcleo", "núcleos"), count(s.threads, "hilo", "hilos")],
    ram: [withUnit(a.capacity, "GB"), upper(a.type), withUnit(a.speed, "MHz")],
    ssd: [withUnit(a.capacity, "GB"), upper(a.interface)],
    hdd: [withUnit(a.capacity, "GB"), withUnit(a.rpm, " RPM")],
    motherboard: [upper(s.socket), upper(a.chipset), upper(a.formFactor)],
    // La certificación no va: ya la muestra el sello de la tarjeta.
    psu: [withUnit(a.wattage, "W")],
    case: [
      // Dos y no tres: son textos largos y la columna de la tarjeta es angosta.
      labeled(a.formFactor, CASE_FORMAT) ?? capitalized(a.formFactor),
      typeof s.max_gpu_length_mm === "number" ? `Gráfica hasta ${s.max_gpu_length_mm} mm` : null,
    ],
    cpu_cooler: [
      cooler(a.type, a.radiatorMm),
      typeof s.height_mm === "number" ? `${s.height_mm} mm de alto` : null,
      count(s.fan_count, "ventilador", "ventiladores"),
    ],
    case_fan: [
      withUnit(a.sizeMm, " mm"),
      typeof a.quantity === "number" && a.quantity > 1 ? `Pack de ${a.quantity}` : null,
      withUnit(s.rpm_max, " RPM"),
    ],
    keyboard: [wireless(a.wireless ?? s.wireless), labeled(s.keyboard_type, KEYBOARD_TYPE), upper(a.layout)],
    mouse: [wireless(a.wireless ?? s.wireless), typeof s.weight_g === "number" ? `${Math.round(s.weight_g)} g` : null],
    monitor: [
      typeof a.size_in === "number" ? `${String(a.size_in).replace(".", ",")}"` : null,
      RESOLUTION[String(a.resolution)] ?? null,
      withUnit(a.refresh_hz, " Hz"),
    ],
    gamepad: [
      labeled(s.platform, GAMEPAD_PLATFORM),
      typeof s.connection === "string" ? wireless(s.connection.toLowerCase() !== "wired") : null,
      labeled(s.stick_sensor, GAMEPAD_STICKS),
    ],
  };
  return (summary[category] ?? []).filter((spec) => spec !== null).slice(0, 3);
}
