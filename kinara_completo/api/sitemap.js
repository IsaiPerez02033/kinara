/**
 * api/sitemap.js — /sitemap.xml con las páginas fijas y cada producto
 * visible en la tienda. Se arma al pedirlo, así que un producto nuevo
 * aparece solo (la CDN lo guarda una hora).
 */
'use strict';

const { leer, SITIO, urlProducto } = require('./_supabase');

const FIJAS = [
  { loc: `${SITIO}/`, prioridad: '1.0', frecuencia: 'weekly' },
  { loc: `${SITIO}/pages/cotizar`, prioridad: '0.8', frecuencia: 'monthly' },
  { loc: `${SITIO}/pages/envios`, prioridad: '0.4', frecuencia: 'yearly' },
  { loc: `${SITIO}/pages/privacidad`, prioridad: '0.2', frecuencia: 'yearly' },
];

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

module.exports = async (req, res) => {
  // Con sql/16 trae el slug; sin él, la dirección va con el id
  let { data } = await leer('productos_con_stock?select=id,slug,created_at');
  if (!data) ({ data } = await leer('productos_con_stock?select=id,created_at'));

  const urls = [
    ...FIJAS.map((u) => `  <url><loc>${esc(u.loc)}</loc><changefreq>${u.frecuencia}</changefreq><priority>${u.prioridad}</priority></url>`),
    ...(data || []).map((p) => `  <url><loc>${esc(urlProducto(p))}</loc>${p.created_at ? `<lastmod>${String(p.created_at).slice(0, 10)}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.9</priority></url>`),
  ];

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
};
