/**
 * _supabase.js — Lectura pública de Supabase desde las funciones de Vercel.
 * Usa la misma llave publicable que el sitio (js/lib/supabase.js): solo
 * ve lo que RLS deja ver a cualquier visitante.
 */
'use strict';

const SUPABASE_URL = 'https://vrazcrtbdmwjahgrljag.supabase.co';
const SUPABASE_ANON = 'sb_publishable_uUgQWuBlPXr4r_YQOmF2ig_TbcIywn1';
const SITIO = 'https://kinaramx.com';

// GET a la API REST; regresa { data, error }
const leer = async (ruta) => {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
      headers: { apikey: SUPABASE_ANON, Accept: 'application/json' },
    });
    if (!r.ok) return { data: null, error: { status: r.status, texto: await r.text() } };
    return { data: await r.json(), error: null };
  } catch (err) {
    return { data: null, error: { status: 0, texto: String(err) } };
  }
};

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Dirección pública de un producto: con slug si ya existe (sql/16), si no con su id
const urlProducto = (p) => `${SITIO}/producto/${p.slug || p.id}`;

// Las fotos guardadas con ruta del sitio pasan a dirección completa
const absoluta = (url) => {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  return `${SITIO}/${String(url).replace(/^\.?\/+/, '')}`;
};

module.exports = { leer, ES_UUID, SITIO, urlProducto, absoluta };
