-- =========================================================
-- reporte_semanal.sql — Números de la junta del lunes
-- Solo lee: no crea ni cambia nada. Se puede correr las veces que sea.
--
-- Cómo usarlo: Supabase → SQL Editor → pegar todo → Run.
-- Compara la semana pasada (lunes a domingo, hora de CDMX) con la
-- anterior. Para ver otra semana, cambia "semanas_atras" (1 = la pasada,
-- 0 = la semana en curso, 2 = hace dos semanas…).
-- Sale una sola tabla: cópiala y pégala en tu Claude Code o en el plan.
-- =========================================================

WITH ajuste AS (
  SELECT 1 AS semanas_atras
),
rango AS (
  SELECT
    date_trunc('week', now() AT TIME ZONE 'America/Mexico_City')
      - (a.semanas_atras * INTERVAL '7 days')                     AS ini,
    date_trunc('week', now() AT TIME ZONE 'America/Mexico_City')
      - ((a.semanas_atras - 1) * INTERVAL '7 days')               AS fin
  FROM ajuste a
),
periodos AS (
  SELECT 'semana'   AS periodo, ini, fin FROM rango
  UNION ALL
  SELECT 'anterior' AS periodo, ini - INTERVAL '7 days', ini FROM rango
),

-- Pedidos con fecha local y si ya se cobraron
pedidos_p AS (
  SELECT
    per.periodo,
    p.id,
    p.estado,
    p.total,
    COALESCE(p.costo_envio, 0) AS envio,
    p.estado IN ('pagado', 'en_produccion', 'enviado', 'entregado') AS cobrado
  FROM pedidos p
  JOIN periodos per
    ON (p.created_at AT TIME ZONE 'America/Mexico_City') >= per.ini
   AND (p.created_at AT TIME ZONE 'America/Mexico_City') <  per.fin
),
resumen AS (
  SELECT
    periodo,
    COUNT(*) FILTER (WHERE cobrado)                        AS pedidos,
    COALESCE(SUM(total) FILTER (WHERE cobrado), 0)         AS ventas,
    COALESCE(SUM(total - envio) FILTER (WHERE cobrado), 0) AS ventas_piezas,
    COUNT(*) FILTER (WHERE estado = 'pendiente')           AS sin_pagar,
    COUNT(*) FILTER (WHERE estado = 'cancelado')           AS cancelados
  FROM pedidos_p
  GROUP BY periodo
),
piezas AS (
  SELECT pp.periodo, COALESCE(SUM(i.cantidad), 0) AS piezas
  FROM pedidos_p pp
  JOIN pedido_items i ON i.pedido_id = pp.id
  WHERE pp.cobrado
  GROUP BY pp.periodo
),
conteos AS (
  SELECT
    per.periodo,
    (SELECT COUNT(*) FROM cotizaciones c
      WHERE (c.created_at AT TIME ZONE 'America/Mexico_City') >= per.ini
        AND (c.created_at AT TIME ZONE 'America/Mexico_City') <  per.fin) AS cotizaciones,
    (SELECT COUNT(*) FROM resenas r
      WHERE (r.created_at AT TIME ZONE 'America/Mexico_City') >= per.ini
        AND (r.created_at AT TIME ZONE 'America/Mexico_City') <  per.fin) AS resenas,
    (SELECT COUNT(*) FROM clientes cl
      WHERE (cl.created_at AT TIME ZONE 'America/Mexico_City') >= per.ini
        AND (cl.created_at AT TIME ZONE 'America/Mexico_City') <  per.fin) AS clientes_nuevos
  FROM periodos per
),
todo AS (
  SELECT
    per.periodo,
    COALESCE(r.pedidos, 0)       AS pedidos,
    COALESCE(r.ventas, 0)        AS ventas,
    COALESCE(r.ventas_piezas, 0) AS ventas_piezas,
    COALESCE(r.sin_pagar, 0)     AS sin_pagar,
    COALESCE(r.cancelados, 0)    AS cancelados,
    COALESCE(pz.piezas, 0)       AS piezas,
    c.cotizaciones, c.resenas, c.clientes_nuevos
  FROM periodos per
  LEFT JOIN resumen r USING (periodo)
  LEFT JOIN piezas pz USING (periodo)
  LEFT JOIN conteos c USING (periodo)
),
s AS (SELECT * FROM todo WHERE periodo = 'semana'),
a AS (SELECT * FROM todo WHERE periodo = 'anterior'),

-- Productos más vendidos de la semana (unidades cobradas)
vendidos AS (
  SELECT
    pr.nombre,
    COALESCE(SUM(i.cantidad) FILTER (WHERE pp.periodo = 'semana'), 0)   AS u_semana,
    COALESCE(SUM(i.cantidad) FILTER (WHERE pp.periodo = 'anterior'), 0) AS u_anterior,
    COALESCE(SUM(i.cantidad * i.precio_unitario) FILTER (WHERE pp.periodo = 'semana'), 0) AS pesos_semana
  FROM pedidos_p pp
  JOIN pedido_items i ON i.pedido_id = pp.id
  JOIN productos pr   ON pr.id = i.producto_id
  WHERE pp.cobrado
  GROUP BY pr.nombre
),
top AS (
  SELECT *, row_number() OVER (ORDER BY u_semana DESC, pesos_semana DESC, nombre) AS n
  FROM vendidos
  WHERE u_semana > 0
)

SELECT orden, concepto, esta_semana, semana_anterior
FROM (
  SELECT 0 AS orden, 'Fechas' AS concepto,
         to_char(r.ini, 'DD/MM') || ' al ' || to_char(r.fin - INTERVAL '1 day', 'DD/MM') AS esta_semana,
         to_char(r.ini - INTERVAL '7 days', 'DD/MM') || ' al ' || to_char(r.ini - INTERVAL '1 day', 'DD/MM') AS semana_anterior
  FROM rango r
  UNION ALL SELECT 1, 'Pedidos pagados', s.pedidos::text, a.pedidos::text FROM s, a
  UNION ALL SELECT 2, 'Ventas (con envío)', to_char(s.ventas, 'FM$999,999,990.00'), to_char(a.ventas, 'FM$999,999,990.00') FROM s, a
  UNION ALL SELECT 3, 'Ventas en piezas (sin envío)', to_char(s.ventas_piezas, 'FM$999,999,990.00'), to_char(a.ventas_piezas, 'FM$999,999,990.00') FROM s, a
  UNION ALL SELECT 4, 'Ticket promedio',
         CASE WHEN s.pedidos > 0 THEN to_char(s.ventas / s.pedidos, 'FM$999,999,990.00') ELSE '—' END,
         CASE WHEN a.pedidos > 0 THEN to_char(a.ventas / a.pedidos, 'FM$999,999,990.00') ELSE '—' END FROM s, a
  UNION ALL SELECT 5, 'Piezas vendidas', s.piezas::text, a.piezas::text FROM s, a
  UNION ALL SELECT 6, 'Pagos sin terminar (llegaron a pagar y no pagaron)', s.sin_pagar::text, a.sin_pagar::text FROM s, a
  UNION ALL SELECT 7, 'Pedidos cancelados', s.cancelados::text, a.cancelados::text FROM s, a
  UNION ALL SELECT 8, 'Cotizaciones nuevas', s.cotizaciones::text, a.cotizaciones::text FROM s, a
  UNION ALL SELECT 9, 'Reseñas nuevas', s.resenas::text, a.resenas::text FROM s, a
  UNION ALL SELECT 10, 'Clientes nuevos', s.clientes_nuevos::text, a.clientes_nuevos::text FROM s, a
  UNION ALL SELECT 10 + n, 'Más vendido ' || n || ': ' || nombre || ' (' || to_char(pesos_semana, 'FM$999,990') || ')',
         u_semana || ' pzas', u_anterior || ' pzas'
  FROM top WHERE n <= 5
) reporte
ORDER BY orden;
