import { fold } from "@framerate/kit";

/**
 * Diccionario de marcas: nombre canónico → alias (en forma `fold`).
 * Se prueban primero los alias más largos, para que "western digital"
 * gane sobre "wd" y "cooler master" no se confunda con otras.
 */
const BRANDS: Record<string, string[]> = {
  ASUS: ["asus", "rog", "tuf gaming"],
  MSI: ["msi"],
  Gigabyte: ["gigabyte", "aorus"],
  ASRock: ["asrock", "asrok"],
  Zotac: ["zotac"],
  PNY: ["pny"],
  Galax: ["galax"],
  Palit: ["palit"],
  Inno3D: ["inno3d"],
  Gainward: ["gainward"],
  EVGA: ["evga"],
  Sapphire: ["sapphire"],
  PowerColor: ["powercolor"],
  XFX: ["xfx"],
  Intel: ["intel"],
  AMD: ["amd"],
  NVIDIA: ["nvidia"],
  Kingston: ["kingston", "kingston fury", "kinsgton", "hyperx"],
  Corsair: ["corsair"],
  "G.Skill": ["g.skill", "gskill", "g skill"],
  Crucial: ["crucial"],
  ADATA: ["adata", "a data", "xpg", "adata xpg"],
  Kingspec: ["kingspec"],
  TWSC: ["twsc"],
  Netac: ["netac"],
  Oreton: ["oreton"],
  Norvm: ["norvm"],
  TeamGroup: ["teamgroup", "team group", "t-force", "tforce"],
  Patriot: ["patriot"],
  Samsung: ["samsung"],
  "Western Digital": ["western digital", "wester digital", "wd"],
  Seagate: ["seagate"],
  Toshiba: ["toshiba"],
  Lexar: ["lexar"],
  Hikvision: ["hikvision", "hiksemi"],
  Seasonic: ["seasonic"],
  Thermaltake: ["thermaltake"],
  "Cooler Master": ["cooler master", "coolermaster"],
  "be quiet!": ["be quiet"],
  Cougar: ["cougar"],
  Xigmatek: ["xigmatek"],
  Newgen: ["newgen", "nwg"],
  Kronos: ["kronos"],
  BIWIN: ["biwin"],
  Primus: ["primus"],
  PCTronix: ["pctronix"],
  Acer: ["acer"],
  Deepcool: ["deepcool"],
  Arctic: ["arctic", "artic"],
  Noctua: ["noctua"],
  NZXT: ["nzxt"],
  "Lian Li": ["lian li", "lian-li"],
  "Fractal Design": ["fractal design", "fractal"],
  Antec: ["antec"],
  Montech: ["montech"],
  Gamdias: ["gamdias"],
  GameMax: ["gamemax"],
  Ocypus: ["ocypus"],
  Redragon: ["redragon"],
  Fantech: ["fantech", "fantech esports"],
  "Formula V Line": ["formula v line", "formula v", "formula"],
  EsGaming: ["esgaming"],
  Xtech: ["xtech"],
  Tryx: ["tryx"],
  Biostar: ["biostar"],
  AZZA: ["azza"],
  Raidmax: ["raidmax"],
  Einarex: ["einarex"],
  Checkpoint: ["checkpoint"],
  Riotoro: ["riotoro", "rio toro"],
  NOX: ["nox"],
  Exodia: ["exodia"],
  "Hype Legend": ["hype legend"],
  "X-Micro": ["x micro"],
  Copious: ["copious", "copius"],
  SanDisk: ["sandisk"],
  Mushkin: ["mushkin"],
  HPE: ["hpe", "hewlett packard enterprise"],
  Lenovo: ["lenovo"],
  Dell: ["dell"],
  HP: ["hp"],
  Clio: ["clio", "ciio"],
  Macrovip: ["macrovip"],
  GamePro: ["gamepro"],
  "Thermal Hero": ["thermal hero"],
  StarTech: ["startech", "startech com"],
  "Snake Gamer": ["snake gamer"],
  Morpheus: ["morpheus"],
  LaCie: ["lacie"],
  LovingCool: ["lovingcool"],
  Thermalright: ["thermalright"],
  Zalman: ["zalman"],
  "Iceberg Thermal": ["iceberg thermal"],
  Apevia: ["apevia"],
  "SK hynix": ["sk hynix", "hynix"],
  Fanxiang: ["fanxiang"],
  Timetec: ["timetec"],
  "Lite-On": ["lite on", "liteon"],
  // Marcas vistas en productos de producción que quedaban sin marca y por eso sin clave de atributos (#146).
  Micron: ["micron"],
  Transcend: ["transcend"],
  FSP: ["fsp"],
  Aurion: ["aurion"],
  Advantech: ["advantech"],
  Puskill: ["puskill"],
  Shanghao: ["shanghao"],
  Kston: ["kston"],
  HEX: ["hex"],
  // Marcas de las tiendas nuevas del 10 y 11-10-2026 (#159).
  Sama: ["sama"],
  Stylos: ["stylos"],
  Jonsbo: ["jonsbo"],
  BitFenix: ["bitfenix"],
  Segotep: ["segotep"],
  GamerStorm: ["gamerstorm"],
  Alseye: ["alseye"],
  Coolmoon: ["coolmoon"],
  "WJ Coolman": ["wj coolman"],
  PCCOOLER: ["pccooler", "pc cooler"],
  // Periféricos (#218): sin estas, el 67 % de las ofertas de mouse quedaba sin marca y sin referencia por modelo.
  Logitech: ["logitech", "logitec"],
  Microsoft: ["microsoft"],
  Razer: ["razer"],
  Kensington: ["kensington"],
  SteelSeries: ["steelseries", "steel series"],
  Genius: ["genius"],
  "Klip Xtreme": ["klip xtreme", "klipxtreme", "klip"],
  "Royal Kludge": ["royal kludge"],
  Glorious: ["glorious"],
  // Sólo formas inequívocas en el título: "Pulsar" a secas es un modelo de cooler (XYZ Thermax Pulsar 6). Como marca
  // declarada por la tienda se reconoce igual.
  Pulsar: ["pulsar gaming", "pulsar x2", "pulsar xlite"],
  Lamzu: ["lamzu"],
  Zowie: ["zowie", "benq zowie"],
  Alienware: ["alienware"],
  // Micrófonos (#248).
  Shure: ["shure"],
  Samson: ["samson"],
  Behringer: ["behringer"],
  PreSonus: ["presonus"],
  AKG: ["akg"],
  JBL: ["jbl"],
  Philco: ["philco"],
  Boya: ["boya"],
  Rode: ["rode", "røde"],
  "Audio-Technica": ["audio technica", "audio-technica", "audiotechnica"],
  Blue: ["blue yeti", "blue snowball"],
  Elgato: ["elgato"],
  Fifine: ["fifine"],
  Maono: ["maono"],
  Trust: ["trust gaming", "trust gxt"],
  // Monitores (#249).
  LG: ["lg", "lg ultragear", "lg electronics"],
  AOC: ["aoc"],
  ViewSonic: ["viewsonic", "view sonic"],
  BenQ: ["benq"],
  Philips: ["philips"],
  Xiaomi: ["xiaomi", "mi monitor"],
  KOORUI: ["koorui"],
  // Mandos (#259).
  Sony: ["sony"],
  Nintendo: ["nintendo"],
  "8BitDo": ["8bitdo", "8 bitdo"],
  GameSir: ["gamesir"],
  PowerA: ["powera", "power a"],
  PDP: ["pdp"],
  Hori: ["hori"],
};

/** Texto comparable: sin tildes, minúsculas, separadores unificados a un espacio. */
const brandText = (s: string) =>
  fold(s)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const ALIASES: Array<[alias: string, brand: string]> = Object.entries(BRANDS)
  .flatMap(([brand, aliases]) => aliases.map((a) => [brandText(a), brand] as [string, string]))
  .sort((a, b) => b[0].length - a[0].length);

const ALIAS_TO_BRAND = new Map(ALIASES);
for (const brand of Object.keys(BRANDS)) ALIAS_TO_BRAND.set(brandText(brand), brand);

/** Marca canónica a partir de un valor explícito (atributo de la tienda). */
export function canonicalBrand(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return ALIAS_TO_BRAND.get(brandText(raw)) ?? null;
}

/**
 * Detecta la marca en un título. Busca palabras completas para que "amd" no
 * aparezca dentro de otra palabra. NVIDIA/AMD/Intel como chip (ej. "Radeon",
 * "GeForce") NO cuentan como marca de una GPU de ensamblador: por eso la marca
 * explícita de la tienda tiene prioridad y los ensambladores se prueban antes.
 */
export function detectBrand(title: string): string | null {
  const text = ` ${brandText(title)} `;
  const chipMakers = new Set(["AMD", "NVIDIA", "Intel"]);
  let chipMaker: string | null = null;
  for (const [alias, brand] of ALIASES) {
    if (!text.includes(` ${alias} `)) continue;
    if (chipMakers.has(brand)) {
      chipMaker ??= brand;
      continue;
    }
    return brand;
  }
  return chipMaker;
}
