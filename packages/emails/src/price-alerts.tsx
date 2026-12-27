import { Block, DEFAULT_BASE_URL, Details, type Email, EmailLayout } from "./layout";

/** A mano y no con `toLocaleString`: el formato no puede depender de los datos de idioma del runtime. */
const clp = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

export function priceAlertEmail({
  productName,
  productSlug,
  price,
  targetPrice,
  storeName,
  baseUrl = DEFAULT_BASE_URL,
}: {
  productName: string;
  productSlug: string;
  price: number;
  targetPrice: number;
  /** La tienda de la oferta que fija el precio; null si ya no se pudo leer. */
  storeName: string | null;
  baseUrl?: string;
}): Email {
  const where = storeName ? ` en ${storeName}` : "";
  return {
    subject: `Bajó a ${clp(price)}: ${productName}`,
    element: (
      <EmailLayout
        baseUrl={baseUrl}
        preview={`${productName} está a ${clp(price)}${where}. Tu objetivo era ${clp(targetPrice)}.`}
        title="Llegó al precio que esperabas"
        intro={`${productName} está a ${clp(price)}${where}. Los precios cambian rápido: revisa la oferta antes de comprar.`}
        action={{ label: "Ver el producto", href: `${baseUrl}/producto/${encodeURIComponent(productSlug)}` }}
        note={
          <>
            Esta alerta ya se cumplió y no volverá a avisarte. Para seguir el mismo producto con otro precio, créala de
            nuevo desde{" "}
            <a href={`${baseUrl}/ajustes/alertas`} style={{ color: "inherit", textDecoration: "underline" }}>
              tus alertas
            </a>
            .
          </>
        }
        whyReceived="Te llega porque creaste una alerta de precio para este producto en Framerate."
      >
        <Block title="Detalle">
          <Details
            items={[
              ["Precio de hoy", clp(price)],
              ["Tu objetivo", clp(targetPrice)],
              ...(storeName ? ([["Tienda", storeName]] as Array<[string, string]>) : []),
            ]}
          />
        </Block>
      </EmailLayout>
    ),
  };
}

/** Aviso de una alerta sobre una búsqueda de categoría (#257): el producto es el más barato que hoy la cumple. */
export function filterAlertEmail({
  searchLabel,
  searchPath,
  productName,
  productSlug,
  price,
  targetPrice,
  storeName,
  baseUrl = DEFAULT_BASE_URL,
}: {
  /** La búsqueda en palabras (`filterAlertLabel`) y su ruta en la web (`filterAlertPath`). */
  searchLabel: string;
  searchPath: string;
  productName: string;
  productSlug: string;
  price: number;
  targetPrice: number;
  storeName: string | null;
  baseUrl?: string;
}): Email {
  const where = storeName ? ` en ${storeName}` : "";
  const link = { color: "inherit", textDecoration: "underline" };
  return {
    subject: `Tu búsqueda llegó a ${clp(price)}: ${productName}`,
    element: (
      <EmailLayout
        baseUrl={baseUrl}
        preview={`${productName} está a ${clp(price)}${where}. Tu objetivo era ${clp(targetPrice)}.`}
        title="Tu búsqueda llegó al precio que esperabas"
        intro={`${productName} es hoy lo más barato de tu búsqueda y está a ${clp(price)}${where}. Los precios cambian rápido: revisa la oferta antes de comprar.`}
        action={{ label: "Ver el producto", href: `${baseUrl}/producto/${encodeURIComponent(productSlug)}` }}
        note={
          <>
            Esta alerta ya se cumplió y no volverá a avisarte. Puedes ver{" "}
            <a href={`${baseUrl}${searchPath}`} style={link}>
              la búsqueda completa
            </a>{" "}
            y crearla de nuevo con otro precio, o revisar{" "}
            <a href={`${baseUrl}/ajustes/alertas`} style={link}>
              tus alertas
            </a>
            .
          </>
        }
        whyReceived="Te llega porque creaste una alerta de precio para esta búsqueda en Framerate."
      >
        <Block title="Detalle">
          <Details
            items={[
              ["Tu búsqueda", searchLabel],
              ["Precio de hoy", clp(price)],
              ["Tu objetivo", clp(targetPrice)],
              ...(storeName ? ([["Tienda", storeName]] as Array<[string, string]>) : []),
            ]}
          />
        </Block>
      </EmailLayout>
    ),
  };
}
