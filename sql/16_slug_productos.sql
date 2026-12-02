-- =======================================================
-- 16 — DIRECCIÓN PROPIA PARA CADA PRODUCTO
-- kinaramx.com/producto/<slug>, por ejemplo /producto/lampara-asanoha.
-- El slug se arma solo con el nombre al crear el producto y NO cambia
-- si después lo renombras, para no romper links ya compartidos.
-- Se puede correr más de una vez.
-- =======================================================

ALTER TABLE productos ADD COLUMN IF NOT EXISTS slug TEXT;

-- "Lámpara Asanoha (alta)" → "lampara-asanoha-alta"
CREATE OR REPLACE FUNCTION slug_de(p_texto TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT left(trim(BOTH '-' FROM regexp_replace(
           translate(lower(coalesce(p_texto, '')), 'áéíóúüñàèìòùâêîôû', 'aeiouunaeiouaeiou'),
           '[^a-z0-9]+', '-', 'g')), 60);
$$;

-- Primer slug libre: lampara-asanoha, lampara-asanoha-2, …
CREATE OR REPLACE FUNCTION slug_libre_producto(p_nombre TEXT, p_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_base TEXT := nullif(slug_de(p_nombre), '');
  v_slug TEXT;
  v_n    INT := 1;
BEGIN
  v_base := coalesce(v_base, 'pieza');
  v_slug := v_base;
  WHILE EXISTS (SELECT 1 FROM productos WHERE slug = v_slug AND id <> p_id) LOOP
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  END LOOP;
  RETURN v_slug;
END;
$$;

CREATE OR REPLACE FUNCTION poner_slug_producto()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    NEW.slug := slug_libre_producto(NEW.nombre, NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_productos_slug ON productos;
CREATE TRIGGER trg_productos_slug
  BEFORE INSERT OR UPDATE OF slug ON productos
  FOR EACH ROW EXECUTE FUNCTION poner_slug_producto();

-- Los que ya existen (en orden de creación, para que el más viejo se quede el nombre limpio)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id, nombre FROM productos WHERE slug IS NULL ORDER BY created_at LOOP
    UPDATE productos SET slug = slug_libre_producto(r.nombre, r.id) WHERE id = r.id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS productos_slug_unico ON productos (slug);
ALTER TABLE productos ALTER COLUMN slug SET NOT NULL;

-- La vista de la tienda: igual que en 07, con slug al final
CREATE OR REPLACE VIEW productos_con_stock AS
  SELECT
    p.id,
    p.nombre,
    p.descripcion,
    p.precio,
    p.imagen_url,
    p.materiales,
    p.dimensiones,
    p.acabado,
    p.destacado,
    p.nuevo,
    p.tags,
    p.created_at,
    c.id          AS coleccion_id,
    c.nombre      AS coleccion_nombre,
    c.filosofia   AS coleccion_filosofia,
    i.stock_actual,
    i.stock_minimo,
    i.actualizado_en AS stock_actualizado_en,
    CASE
      WHEN i.stock_actual = 0              THEN 'agotado'
      WHEN i.stock_actual <= i.stock_minimo THEN 'pocas'
      ELSE                                      'disponible'
    END AS estado_stock,
    p.imagenes,
    p.slug
  FROM productos p
  LEFT JOIN inventario i ON i.producto_id = p.id
  INNER JOIN colecciones c ON c.id = p.coleccion_id
  WHERE c.activa = TRUE AND p.activo = TRUE
  ORDER BY p.destacado DESC, p.nombre ASC;
