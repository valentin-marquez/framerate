import { isBlackFriday } from "~/shared/lib/black-friday";
import type { HomeData } from "../types";
import { BlackFridayBanner } from "./black-friday-banner";
import { CategoryLinks, StoresStrip } from "./home-blocks";
import { HomeIntro } from "./home-intro";
import { ProductRow } from "./product-row";
import { PublicQuotes } from "./public-quotes";

/** Home directa a precios: encabezado con cifras, bajadas, lo más popular y una fila por categoría; cotizaciones y tiendas al cierre. */
export function HomeContent({ categories, rows, drops, trendingIds, quotes, stores }: HomeData) {
  const trending = new Set(trendingIds);
  const [popular, ...byCategory] = rows;
  const event = isBlackFriday();
  return (
    <>
      <HomeIntro productCount={categories.reduce((sum, c) => sum + c.productCount, 0)} storeCount={stores.length} />
      <div className="flex flex-col gap-10 pb-16 md:gap-12">
        {event && <BlackFridayBanner drops={drops} />}
        <ProductRow
          title="Bajadas de precio"
          href={event ? "/black-friday" : "/buscar?sort=discount"}
          more="Ver todo"
          products={drops}
          priority
        />
        {popular && <ProductRow title={popular.title} href={popular.href} products={popular.products} />}
        {byCategory.map((row) => (
          <ProductRow key={row.key} title={row.title} href={row.href} products={row.products} trendingIds={trending} />
        ))}
        <CategoryLinks categories={categories.filter((c) => !rows.some((r) => r.key === c.slug))} />
        <PublicQuotes quotes={quotes} />
        <StoresStrip stores={stores} />
      </div>
    </>
  );
}
