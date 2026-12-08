-- Condición de la oferta (#253): una Tray o una OEM queda en el mismo producto que la versión normal, pero no fija su
-- precio destacado salvo que no haya ninguna normal con stock. open_box, refurbished y used existen para un cambio
-- posterior: hoy esas ofertas van a cuarentena (`condition:not_new`).
ALTER TABLE listings ADD COLUMN condition TEXT NOT NULL DEFAULT 'retail'
  CHECK (condition IN ('retail', 'tray', 'oem', 'open_box', 'refurbished', 'used'));

-- Condición de la oferta que fijó `best_price` (retail si hay alguna con stock); null sin ofertas con stock.
ALTER TABLE products ADD COLUMN best_price_condition TEXT;

-- Mismas palabras que `offerCondition` de apps/ingest (domain/normalize.ts). GLOB con espacios alrededor hace de
-- límite de palabra.
UPDATE listings SET condition = CASE WHEN category = 'cpu' THEN 'tray' ELSE 'oem' END
WHERE ' ' || lower(coalesce(raw_title, title)) || ' ' GLOB '*[^a-z]tray[^a-z]*'
   OR ' ' || lower(coalesce(raw_title, title)) || ' ' GLOB '*[^a-z]oem[^a-z]*'
   OR ' ' || lower(coalesce(raw_title, title)) || ' ' GLOB '*[^a-z]bulk[^a-z]*'
   OR lower(coalesce(raw_title, title)) GLOB '*solo cpu*'
   OR lower(coalesce(raw_title, title)) GLOB '*sin caja*'
   OR lower(coalesce(raw_title, title)) GLOB '*sin embalaje*'
   OR lower(coalesce(raw_title, title)) GLOB '*sin empaque*';

-- Recalcula el resumen de todos los productos con la regla nueva (mismo SQL que el trigger, sin alcance).
UPDATE products SET
    (best_price, best_price_card, offer_count, in_stock_offer_count) = (
      SELECT
        CASE WHEN MAX(in_stock = 1 AND condition = 'retail') = 1
          THEN MIN(CASE WHEN in_stock = 1 AND condition = 'retail' THEN price_cash END)
          ELSE MIN(CASE WHEN in_stock = 1 THEN price_cash END) END,
        CASE WHEN MAX(in_stock = 1 AND condition = 'retail') = 1
          THEN MIN(CASE WHEN in_stock = 1 AND condition = 'retail' THEN price_card END)
          ELSE MIN(CASE WHEN in_stock = 1 THEN price_card END) END,
        COUNT(DISTINCT store_id), COUNT(DISTINCT CASE WHEN in_stock = 1 THEN store_id END)
      FROM listings WHERE product_id = products.id AND is_active = 1 AND visible = 1
        AND id NOT IN (SELECT listing_id FROM match_reviews WHERE status = 'pending')),
    best_price_condition = (
      SELECT condition FROM listings WHERE product_id = products.id AND is_active = 1 AND visible = 1 AND in_stock = 1
        AND id NOT IN (SELECT listing_id FROM match_reviews WHERE status = 'pending')
      ORDER BY condition <> 'retail', price_cash LIMIT 1),
    prices_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
UPDATE catalog_version SET version = version + 1 WHERE id = 1;

-- El trigger de 0037 repite `summarySql` de packages/database/src/price-summary.ts: mantenerlos iguales.
DROP TRIGGER stores_deactivated_au;
CREATE TRIGGER stores_deactivated_au AFTER UPDATE OF is_active ON stores
WHEN old.is_active = 1 AND new.is_active = 0 BEGIN
  UPDATE listings SET is_active = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE store_id = new.id AND is_active = 1;

  UPDATE products SET
    (best_price, best_price_card, offer_count, in_stock_offer_count) = (
      SELECT
        CASE WHEN MAX(in_stock = 1 AND condition = 'retail') = 1
          THEN MIN(CASE WHEN in_stock = 1 AND condition = 'retail' THEN price_cash END)
          ELSE MIN(CASE WHEN in_stock = 1 THEN price_cash END) END,
        CASE WHEN MAX(in_stock = 1 AND condition = 'retail') = 1
          THEN MIN(CASE WHEN in_stock = 1 AND condition = 'retail' THEN price_card END)
          ELSE MIN(CASE WHEN in_stock = 1 THEN price_card END) END,
        COUNT(DISTINCT store_id), COUNT(DISTINCT CASE WHEN in_stock = 1 THEN store_id END)
      FROM listings WHERE product_id = products.id AND is_active = 1 AND visible = 1
        AND id NOT IN (SELECT listing_id FROM match_reviews WHERE status = 'pending')),
    best_price_condition = (
      SELECT condition FROM listings WHERE product_id = products.id AND is_active = 1 AND visible = 1 AND in_stock = 1
        AND id NOT IN (SELECT listing_id FROM match_reviews WHERE status = 'pending')
      ORDER BY condition <> 'retail', price_cash LIMIT 1),
    prices_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id IN (SELECT product_id FROM listings WHERE store_id = new.id AND product_id IS NOT NULL);

  INSERT INTO catalog_version (id, version) VALUES (1, 1) ON CONFLICT (id) DO UPDATE SET version = version + 1;
END;
