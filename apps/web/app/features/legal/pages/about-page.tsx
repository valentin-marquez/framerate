import { IconChartLine, IconMail, IconScale, IconSearch } from "@tabler/icons-react";
import { SUPPORT_EMAIL } from "~/features/support/services/support";

export function meta() {
  const title = "Acerca de Framerate - Framerate";
  const description =
    "Qué es Framerate.cl, cómo reunimos y comparamos los precios de componentes de PC en tiendas chilenas, cómo se financia y cómo contactarnos.";

  return [
    { title },
    { name: "description", content: description },
    { property: "og:site_name", content: "Framerate.cl" },
    { property: "og:locale", content: "es_CL" },
    { property: "og:type", content: "website" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: "/og-image.png" },
    { name: "twitter:card", content: "summary" },
  ];
}

const SECTIONS = [
  {
    icon: IconSearch,
    title: "Qué es",
    body: (
      <>
        <p>
          Framerate.cl es un comparador de precios de componentes de PC en Chile: procesadores, tarjetas de video,
          placas madre, memorias, almacenamiento, fuentes, gabinetes y más. Es un proyecto independiente hecho en Chile;
          no vendemos productos ni cobramos a las tiendas por aparecer.
        </p>
        <p>
          La idea es simple: que antes de comprar puedas ver en una sola página quién tiene un componente, a qué precio
          y si ese precio es bueno de verdad.
        </p>
      </>
    ),
  },
  {
    icon: IconChartLine,
    title: "Cómo funciona",
    body: (
      <>
        <p>
          Revisamos las fichas públicas de las tiendas cada 6 horas. Cada oferta pasa por una normalización que lee la
          marca, el modelo y las especificaciones, y después la juntamos con las ofertas del mismo producto en otras
          tiendas. Cuando no estamos seguros de que dos fichas sean el mismo producto, preferimos dejarlas separadas a
          mezclar productos distintos.
        </p>
        <p>
          Guardamos el historial de cada precio desde que lo vemos por primera vez. Por eso cada producto muestra su
          precio más bajo, cómo se movió en el tiempo y si una "oferta" es realmente más barata que de costumbre. Las
          bajadas de precio y los productos más vistos tienen sus propias páginas.
        </p>
        <p>
          La compra siempre ocurre en la tienda. Antes de pagar, revisa el precio y el stock en su sitio: pueden haber
          cambiado desde nuestra última revisión.
        </p>
      </>
    ),
  },
  {
    icon: IconScale,
    title: "Cómo se financia",
    body: (
      <p>
        El sitio es gratis. Algunas páginas muestran un anuncio de Google AdSense, siempre rotulado "Anuncio" y separado
        de los resultados. Los anuncios no cambian el orden de los productos ni los precios: el orden lo decide sólo el
        precio y el stock.
      </p>
    ),
  },
  {
    icon: IconMail,
    title: "Contacto",
    body: (
      <>
        <p>
          Para reportar un precio o producto mal identificado, sugerir una tienda o cualquier otra consulta, escríbenos
          a{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
        <p>
          Si tienes una tienda, puedes{" "}
          <a href="/reclamar" className="font-medium text-primary hover:underline">
            reclamarla
          </a>{" "}
          para corregir sus datos y responder reseñas.
        </p>
      </>
    ),
  },
];

export default function About() {
  return (
    <div className="container mx-auto max-w-4xl px-6 py-12 lg:py-20">
      <header className="mb-12 space-y-4">
        <h1 className="text-title-h3 lg:text-title-h2">Acerca de Framerate</h1>
        <p className="text-lg text-muted-foreground">
          Precios de componentes de PC en tiendas chilenas, en un solo lugar.
        </p>
      </header>

      <div className="space-y-12">
        {SECTIONS.map(({ icon: Icon, title, body }) => (
          <section key={title} className="grid gap-6 md:grid-cols-[200px_1fr]">
            <div className="flex items-start gap-2 pt-1 text-primary">
              <Icon className="size-5" />
              <h2 className="pt-1 font-medium text-xs uppercase tracking-wider">{title}</h2>
            </div>
            <div className="space-y-4 text-lg leading-relaxed">{body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
