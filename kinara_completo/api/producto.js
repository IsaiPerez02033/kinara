/**
 * api/producto.js — Página propia de cada producto: /producto/<slug>
 * (vercel.json la manda aquí). Sirve la página de inicio con los datos
 * del producto en el <head> — título, descripción, foto para WhatsApp e
 * Instagram, y datos para Google (schema.org/Product) — y la tienda abre
 * su ficha sola al cargar (js/productos.js lee window.KINARA_PRODUCTO).
 * /producto/<id> también funciona, y si el producto ya tiene slug
 * redirige a esa dirección.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { leer, ES_UUID, SITIO, urlProducto, absoluta } = require('./_supabase');

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Dentro de <script>: que nada cierre la etiqueta
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const recortar = (t, n) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[\s.,;:]+$/, '') + '…' : s;
};
// La plantilla es la página publicada del mismo despliegue (la CDN la sirve rápido).
// En local, si existe el archivo, se lee del disco.
const plantilla = async (req, ruta) => {
  const local = path.join(process.cwd(), ruta === '/' ? 'index.html' : ruta.replace(/^\//, '') + '.html');
  if (!process.env.VERCEL && fs.existsSync(local)) return fs.readFileSync(local, 'utf8');
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  const origen = host ? `https://${host}` : SITIO;
  const r = await fetch(origen + ruta, { headers: { 'User-Agent': 'kinara-producto' } });
  if (!r.ok) throw new Error(`No pude leer ${ruta}: ${r.status}`);
  return r.text();
};

const noEncontrado = async (req, res) => {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=60');
  try { res.end(await plantilla(req, '/404')); }
  catch { res.end('<!DOCTYPE html><meta charset="utf-8"><title>Página no encontrada — Kinara</title><p>Esta pieza ya no está. <a href="/">Ver la tienda</a></p>'); }
};

const buscar = async (clave) => {
  const campo = ES_UUID.test(clave) ? 'id' : 'slug';
  const { data, error } = await leer(`productos_con_stock?select=*&${campo}=eq.${encodeURIComponent(clave)}&limit=1`);
  return error ? null : (data && data[0]) || null;
};

const paginaDe = (p, base) => {
  const url = urlProducto(p);
  const precio = Number(p.precio);
  const fotos = [...new Set([...(p.imagenes || []), p.imagen_url].filter(Boolean).map(absoluta))];
  const titulo = `${p.nombre} — Kinara`;
  const descripcion = recortar(p.descripcion || `${p.nombre}, impreso en 3D en nuestro taller en México.`, 155);
  const resumen = `$${precio.toLocaleString('es-MX')} MXN · ${descripcion}`;

  const datosGoogle = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.nombre,
    description: recortar(p.descripcion, 4900) || undefined,
    image: fotos.length ? fotos : undefined,
    sku: p.id,
    category: p.coleccion_nombre || undefined,
    material: Array.isArray(p.materiales) && p.materiales.length ? p.materiales.join(', ') : undefined,
    brand: { '@type': 'Brand', name: 'Kinara' },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'MXN',
      price: precio.toFixed(2),
      itemCondition: 'https://schema.org/NewCondition',
      availability: p.stock_actual > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: 'Kinara' },
    },
  };

  let html = base;
  const reemplazar = (patron, nuevo) => { html = html.replace(patron, nuevo); };

  // Las rutas del sitio son relativas a la raíz; esta página vive en /producto/
  reemplazar('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n  <base href="/" />');
  reemplazar(/<title>[\s\S]*?<\/title>/, `<title>${esc(titulo)}</title>`);
  reemplazar(/<meta name="description"[\s\S]*?\/>/, `<meta name="description" content="${esc(descripcion)}" />`);
  reemplazar(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(url)}" />`);
  reemplazar(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.nombre)}" />`);
  reemplazar(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(resumen)}" />`);
  reemplazar(/<meta property="og:type"[^>]*>/, '<meta property="og:type" content="product" />');
  reemplazar(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(url)}" />`);
  reemplazar(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(p.nombre)}" />`);
  reemplazar(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(resumen)}" />`);
  if (fotos[0]) {
    // La foto del producto no es de 1200×630: quito las medidas fijas de la portada
    reemplazar(/\s*<meta property="og:image:(?:width|height|type)"[^>]*>/g, '');
    reemplazar(/<meta property="og:image" [^>]*>/, `<meta property="og:image" content="${esc(fotos[0])}" />`);
    reemplazar(/<meta property="og:image:secure_url"[^>]*>/, `<meta property="og:image:secure_url" content="${esc(fotos[0])}" />`);
    reemplazar(/<meta property="og:image:alt"[^>]*>/, `<meta property="og:image:alt" content="${esc(p.nombre)}" />`);
    reemplazar(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${esc(fotos[0])}" />`);
  }
  reemplazar('</head>', `  <meta property="product:price:amount" content="${precio.toFixed(2)}" />
  <meta property="product:price:currency" content="MXN" />
  <script type="application/ld+json">${json(datosGoogle)}</script>
  <script>window.KINARA_PRODUCTO = ${json({ id: p.id, slug: p.slug || null, nombre: p.nombre })};</script>
</head>`);
  return html;
};

const manejar = async (req, res) => {
  const clave = String(req.query.slug || '').toLowerCase();
  if (!clave || clave.length > 80 || !(SLUG.test(clave) || ES_UUID.test(clave))) return noEncontrado(req, res);

  const p = await buscar(clave);
  if (!p) return noEncontrado(req, res);

  // /producto/<id> → /producto/<slug>, para que cada producto tenga una sola dirección
  if (ES_UUID.test(clave) && p.slug) {
    res.statusCode = 301;
    res.setHeader('Location', `${SITIO}/producto/${p.slug}`);
    return res.end();
  }

  let base;
  try { base = await plantilla(req, '/'); }
  catch {
    // Sin plantilla, al menos la tienda con la ficha abierta
    res.statusCode = 302;
    res.setHeader('Location', '/');
    return res.end();
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Unos minutos en la CDN: precio y existencias se refrescan solos
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
  res.end(paginaDe(p, base));
};

module.exports = manejar;
module.exports.paginaDe = paginaDe;
module.exports.buscar = buscar;
