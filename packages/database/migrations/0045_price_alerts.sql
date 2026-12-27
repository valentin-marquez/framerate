-- Alertas de precio (#255): una por cuenta y producto. Activa es `notified_at IS NULL`; volver a crearla sobre el mismo
-- producto la reactiva con el objetivo nuevo.
CREATE TABLE price_alerts (
  id             INTEGER PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  product_id     INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  target_price   INTEGER NOT NULL CHECK (target_price > 0),
  created_at     TEXT NOT NULL,
  notified_at    TEXT,
  notified_price INTEGER,
  UNIQUE (user_id, product_id)
);

CREATE INDEX price_alerts_pending ON price_alerts (product_id) WHERE notified_at IS NULL;
