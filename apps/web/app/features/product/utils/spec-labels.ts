import type { ProductSpec } from "@framerate/contracts";

/** Etiqueta y unidad de cada campo de `SPEC_FIELDS` (contracts/normalization.ts). Un campo sin etiqueta no se muestra. */
const SPECS: Record<string, [label: string, unit?: string]> = {
  // GPU
  memory_type: ["Tipo de memoria"],
  memory_bus_bit: ["Bus de memoria", "bits"],
  core_boost_clock_mhz: ["Frecuencia boost", "MHz"],
  tdp_w: ["Consumo (TDP)", "W"],
  length_mm: ["Largo", "mm"],
  slots: ["Ranuras que ocupa"],
  hdmi: ["Puertos HDMI"],
  displayport: ["Puertos DisplayPort"],
  power_connectors: ["Conectores de energía"],
  // CPU
  socket: ["Socket"],
  cores_total: ["Núcleos"],
  cores_performance: ["Núcleos de rendimiento"],
  cores_efficiency: ["Núcleos de eficiencia"],
  threads: ["Hilos"],
  base_ghz: ["Frecuencia base", "GHz"],
  boost_ghz: ["Frecuencia turbo", "GHz"],
  l3_mb: ["Caché L3", "MB"],
  integrated_graphics: ["Gráficos integrados"],
  includes_cooler: ["Incluye disipador"],
  memory_types: ["Memoria compatible"],
  // Placa madre
  memory_slots: ["Ranuras de memoria"],
  memory_max_gb: ["Memoria máxima", "GB"],
  memory_max_speed_mt_s: ["Velocidad máxima de memoria", "MT/s"],
  m2_slots: ["Ranuras M.2"],
  pcie_x16_slots: ["Ranuras PCIe x16"],
  sata_ports: ["Puertos SATA"],
  wifi_standard: ["Wi-Fi"],
  ethernet: ["Red cableada"],
  cpu_fan_headers: ["Conectores de ventilador de CPU"],
  chassis_fan_headers: ["Conectores de ventilador de gabinete"],
  argb_5v_headers: ["Conectores ARGB de 5 V"],
  rgb_12v_headers: ["Conectores RGB de 12 V"],
  usb_c_front_header: ["USB-C frontal interno"],
  bios_flashback: ["BIOS Flashback"],
  // RAM
  timings: ["Latencias"],
  voltage: ["Voltaje", "V"],
  heat_spreader: ["Disipador"],
  xmp_expo: ["Perfil XMP/EXPO"],
  // Fuente
  atx_version: ["Versión ATX"],
  fanless: ["Sin ventilador"],
  pcie_12vhpwr: ["Conector 12VHPWR"],
  pcie_6_plus_2_pin: ["Conectores PCIe 6+2"],
  sata_connectors: ["Conectores SATA"],
  // Almacenamiento
  read_speed_mb_s: ["Lectura", "MB/s"],
  write_speed_mb_s: ["Escritura", "MB/s"],
  nand_type: ["Tipo de NAND"],
  dram_cache: ["Caché DRAM"],
  tbw: ["Durabilidad", "TBW"],
  controller: ["Controlador"],
  cache_mb: ["Caché", "MB"],
  usage: ["Uso"],
  // Refrigeración y gabinete
  height_mm: ["Altura", "mm"],
  fan_size_mm: ["Ventilador", "mm"],
  fan_count: ["Ventiladores"],
  tdp_rating_w: ["Disipa hasta", "W"],
  sockets: ["Sockets compatibles"],
  supported_motherboard_form_factors: ["Placas compatibles"],
  side_panel: ["Panel lateral"],
  max_gpu_length_mm: ["Tarjeta de video de hasta", "mm"],
  max_cpu_cooler_height_mm: ["Disipador de hasta", "mm"],
  included_fans: ["Ventiladores incluidos"],
  radiator_support_mm: ["Radiadores compatibles", "mm"],
  front_ports: ["Puertos frontales"],
  ram_clearance_mm: ["Espacio para la RAM", "mm"],
  max_psu_length_mm: ["Fuente de hasta", "mm"],
  rpm_max: ["Velocidad máxima", "RPM"],
  airflow_cfm_max: ["Flujo de aire", "CFM"],
  pwm: ["Control PWM"],
  static_pressure_mmh2o: ["Presión estática", "mmH2O"],
  noise_dba_max: ["Ruido máximo", "dBA"],
  bearing: ["Rodamiento"],
  lighting: ["Iluminación"],
  fan_controller: ["Necesita controlador"],
  // Teclados y mouses
  form_factor: ["Formato"],
  keyboard_type: ["Tipo"],
  switch_type: ["Tipo de switch"],
  wireless: ["Inalámbrico"],
  connection: ["Tipo de conexión"],
  backlight: ["Retroiluminación"],
  max_dpi: ["DPI máximo", "DPI"],
  polling_hz: ["Frecuencia de sondeo", "Hz"],
  weight_g: ["Peso", "g"],
  sensor: ["Sensor"],
  buttons: ["Botones"],
  side_buttons: ["Botones laterales"],
  grip: ["Agarre"],
  width_mm: ["Ancho", "mm"],
  shape: ["Forma"],
  hand: ["Mano"],
  // Micrófonos
  capsule: ["Cápsula"],
  polar_pattern: ["Patrón polar"],
  sample_rate_khz: ["Frecuencia de muestreo", "kHz"],
  bit_depth: ["Profundidad de bits", "bits"],
  headphone_output: ["Salida de audífonos"],
  mute_button: ["Botón de silencio"],
  rgb: ["RGB"],
  // Mandos
  platform: ["Plataforma"],
  stick_sensor: ["Palancas"],
  back_buttons: ["Botones traseros"],
  gyro: ["Giroscopio"],
  // Monitores
  size_in: ["Tamaño", "pulgadas"],
  resolution: ["Resolución"],
  refresh_hz: ["Frecuencia de refresco", "Hz"],
  curved: ["Pantalla curva"],
  panel: ["Panel"],
  response_ms: ["Tiempo de respuesta", "ms"],
  aspect_ratio: ["Formato"],
  hdr: ["HDR"],
  adaptive_sync: ["Sincronización adaptativa"],
  usb_c: ["USB-C"],
  speakers: ["Parlantes"],
  height_adjustable: ["Altura ajustable"],
  vesa: ["Montaje VESA"],
};

// Los códigos que escribe la referencia de ventiladores (#181); lo que no está aquí se muestra tal cual.
const VALUES: Record<string, string> = {
  fdb: "Fluido dinámico (FDB)",
  lcp_fdb: "Fluido dinámico (FDB)",
  hydraulic: "Hidráulico",
  rifle: "Rifle",
  sleeve: "Manga",
  ball: "Bolas",
  dual_ball: "Doble rodamiento de bolas",
  maglev: "Levitación magnética",
  none: "Sin iluminación",
  rgb_12v: "RGB 12 V (4 pines)",
  argb_5v: "ARGB 5 V (3 pines)",
  proprietary: "Propietaria",
  led_fixed: "LED de un color",
  "magnetic dome": "Domo magnético",
  // `connection` de teclados y mouses.
  wired: "Con cable",
  "2.4ghz": "2,4 GHz",
  bluetooth: "Bluetooth",
  "2.4ghz_bluetooth": "2,4 GHz y Bluetooth",
  // `connection`, `capsule` y `polar_pattern` de micrófonos.
  usb: "USB",
  xlr: "XLR",
  usb_xlr: "USB y XLR",
  condenser: "Condensador",
  dynamic: "Dinámica",
  cardioid: "Cardioide",
  supercardioid: "Supercardioide",
  omnidirectional: "Omnidireccional",
  bidirectional: "Bidireccional",
  multipattern: "Multipatrón",
  // `platform` y `stick_sensor` de mandos.
  ps5: "PlayStation 5",
  ps4: "PlayStation 4",
  xbox: "Xbox",
  switch: "Nintendo Switch",
  pc: "PC",
  ps5_pc: "PlayStation 5 y PC",
  ps4_pc: "PlayStation 4 y PC",
  ps4_ps5_pc: "PlayStation 4, PlayStation 5 y PC",
  xbox_pc: "Xbox y PC",
  switch_pc: "Nintendo Switch y PC",
  potentiometer: "Potenciómetro",
  hall: "Efecto Hall",
  tmr: "TMR",
  // Monitores.
  ips: "IPS",
  va: "VA",
  tn: "TN",
  oled: "OLED",
  qd_oled: "QD-OLED",
  mini_led: "Mini LED",
  "16_9": "16:9",
  "16_10": "16:10",
  "21_9": "21:9",
  "32_9": "32:9",
  hdr10: "HDR10",
  hdr400: "DisplayHDR 400",
  hdr600: "DisplayHDR 600",
  hdr1000: "DisplayHDR 1000",
  true_black_400: "DisplayHDR True Black 400",
  freesync: "FreeSync",
  freesync_premium: "FreeSync Premium",
  freesync_premium_pro: "FreeSync Premium Pro",
  gsync: "G-Sync",
  gsync_compatible: "G-Sync Compatible",
  // `grip` de mouses.
  palm: "Palm",
  claw: "Claw",
  fingertip: "Fingertip",
  // `shape` y `hand` de mouses.
  symmetrical: "Simétrica",
  ergonomic: "Ergonómica",
  asymmetrical: "Asimétrica",
  vertical: "Vertical",
  right: "Derecha",
  left: "Izquierda",
  ambidextrous: "Ambidiestro",
};

const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });

export interface SpecRow {
  label: string;
  value: string;
  knowledge: boolean;
}

/** Las specs de la ficha como filas legibles: sí/no, número con unidad, texto tal cual. */
export function specLines(specs: readonly ProductSpec[]): SpecRow[] {
  return specs.flatMap(({ key, value, knowledge }) => {
    const spec = SPECS[key];
    if (!spec) return [];
    const [label, unit] = spec;
    const text =
      typeof value === "boolean"
        ? value
          ? "Sí"
          : "No"
        : key === "back_buttons" && value === 0
          ? "No tiene"
          : typeof value === "number"
            ? `${number.format(value)}${unit ? ` ${unit}` : ""}`
            : Object.hasOwn(VALUES, value)
              ? VALUES[value]
              : value;
    return [{ label, value: text, knowledge }];
  });
}
