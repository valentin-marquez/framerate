-- Alertas de precio sobre una búsqueda de categoría (#257): una por cuenta, categoría y filtros. `filters` es la forma
-- canónica de `canonicalFilters` (contracts), '' sin filtros. Activa es `notified_at IS NULL`.
CREATE TABLE filter_alerts (
  id                  INTEGER PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  category            TEXT NOT NULL,
  filters             TEXT NOT NULL,
  target_price        INTEGER NOT NULL CHECK (target_price > 0),
  created_at          TEXT NOT NULL,
  notified_at         TEXT,
  notified_price      INTEGER,
  -- Si el producto del aviso se fusiona o se borra, la alerta cumplida conserva fecha y precio.
  notified_product_id INTEGER REFERENCES products (id) ON DELETE SET NULL,
  UNIQUE (user_id, category, filters)
);

CREATE INDEX filter_alerts_pending ON filter_alerts (category, filters) WHERE notified_at IS NULL;
