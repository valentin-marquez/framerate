-- La foto del producto resultó ser una imagen vetada por su huella visual (placeholder de otro sitio, #250) y ninguna
-- otra oferta tenía una foto usable: ingest no la copia y la API no entrega la URL de la tienda.
ALTER TABLE products ADD COLUMN image_blocked INTEGER NOT NULL DEFAULT 0;
