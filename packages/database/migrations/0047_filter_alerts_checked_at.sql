-- Cuándo se le preguntó por última vez al catálogo por la búsqueda de esta alerta (#257). La revisión horaria toma las
-- menos recientes primero: con más búsquedas que el tope por corrida, ninguna queda sin turno.
ALTER TABLE filter_alerts ADD COLUMN checked_at TEXT;
