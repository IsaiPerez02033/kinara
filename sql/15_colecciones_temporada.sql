-- =======================================================
-- 15 — COLECCIONES DE TEMPORADA (Navidad, Día de las madres…)
-- Una colección agrupa productos de cualquier sección. Un producto
-- puede estar en varias. En la tienda sale un banner y, al abrirla,
-- sus productos se ven agrupados por sección.
-- La tabla se llama "temporadas" porque "colecciones" ya guarda
-- las secciones (Lámparas, Juguetes…).
-- Con fechas, la colección aparece y desaparece sola (hora de CDMX).
-- Se puede correr más de una vez.
-- =======================================================

CREATE TABLE IF NOT EXISTS temporadas (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      TEXT NOT NULL,
  slug        TEXT NOT NULL,
  descripcion TEXT,
  imagen_url  TEXT,
  color       TEXT,
  inicio      DATE,
  fin         DATE,
  activa      BOOLEAN NOT NULL DEFAULT TRUE,
  orden       INT NOT NULL DEFAULT 100,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE temporadas DROP CONSTRAINT IF EXISTS temporadas_nombre_largo;
ALTER TABLE temporadas ADD CONSTRAINT temporadas_nombre_largo
  CHECK (char_length(btrim(nombre)) BETWEEN 2 AND 40);
ALTER TABLE temporadas DROP CONSTRAINT IF EXISTS temporadas_slug_valido;
ALTER TABLE temporadas ADD CONSTRAINT temporadas_slug_valido
  CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 50);
ALTER TABLE temporadas DROP CONSTRAINT IF EXISTS temporadas_descripcion_largo;
ALTER TABLE temporadas ADD CONSTRAINT temporadas_descripcion_largo
  CHECK (descripcion IS NULL OR char_length(descripcion) <= 160);
ALTER TABLE temporadas DROP CONSTRAINT IF EXISTS temporadas_color_valido;
ALTER TABLE temporadas ADD CONSTRAINT temporadas_color_valido
  CHECK (color IS NULL OR color IN ('terracota','cobalto','salvia','bermellon','rubor','ocre','pino'));
ALTER TABLE temporadas DROP CONSTRAINT IF EXISTS temporadas_fechas;
ALTER TABLE temporadas ADD CONSTRAINT temporadas_fechas
  CHECK (inicio IS NULL OR fin IS NULL OR fin >= inicio);

CREATE UNIQUE INDEX IF NOT EXISTS temporadas_nombre_unico ON temporadas (lower(btrim(nombre)));
CREATE UNIQUE INDEX IF NOT EXISTS temporadas_slug_unico   ON temporadas (slug);

-- Qué productos van en cada colección
CREATE TABLE IF NOT EXISTS producto_temporadas (
  producto_id  UUID NOT NULL REFERENCES productos(id)  ON DELETE CASCADE,
  temporada_id UUID NOT NULL REFERENCES temporadas(id) ON DELETE CASCADE,
  PRIMARY KEY (producto_id, temporada_id)
);
CREATE INDEX IF NOT EXISTS producto_temporadas_temporada ON producto_temporadas (temporada_id);

-- ¿La colección se ve hoy en la tienda?
CREATE OR REPLACE FUNCTION temporada_vigente(t temporadas)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT t.activa
     AND (t.inicio IS NULL OR t.inicio <= (now() AT TIME ZONE 'America/Mexico_City')::date)
     AND (t.fin    IS NULL OR t.fin    >= (now() AT TIME ZONE 'America/Mexico_City')::date);
$$;

-- -------------------------------------------------------
-- Permisos: los visitantes solo ven las colecciones vigentes;
-- el admin ve y cambia todo.
-- -------------------------------------------------------
ALTER TABLE temporadas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE producto_temporadas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "temporadas_lectura_publica" ON temporadas;
DROP POLICY IF EXISTS "temporadas_es_admin"        ON temporadas;
CREATE POLICY "temporadas_lectura_publica" ON temporadas FOR SELECT
  USING (temporada_vigente(temporadas));
CREATE POLICY "temporadas_es_admin" ON temporadas FOR ALL TO authenticated
  USING (es_admin()) WITH CHECK (es_admin());

DROP POLICY IF EXISTS "producto_temporadas_lectura_publica" ON producto_temporadas;
DROP POLICY IF EXISTS "producto_temporadas_es_admin"        ON producto_temporadas;
-- La subconsulta pasa por el RLS de temporadas: solo salen las vigentes
CREATE POLICY "producto_temporadas_lectura_publica" ON producto_temporadas FOR SELECT
  USING (EXISTS (SELECT 1 FROM temporadas t WHERE t.id = temporada_id));
CREATE POLICY "producto_temporadas_es_admin" ON producto_temporadas FOR ALL TO authenticated
  USING (es_admin()) WITH CHECK (es_admin());

GRANT SELECT ON temporadas, producto_temporadas TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON temporadas, producto_temporadas TO authenticated;
GRANT EXECUTE ON FUNCTION temporada_vigente(temporadas) TO anon, authenticated;
