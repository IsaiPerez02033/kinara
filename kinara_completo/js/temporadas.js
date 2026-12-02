/**
 * temporadas.js — Colecciones de temporada (Navidad, Día de las madres…)
 * Se crean en el admin (tabla temporadas). Cada una junta productos de
 * varias secciones. Aquí se pinta su banner arriba de las categorías y
 * su botón en los filtros; al abrirla, el catálogo agrupa sus productos
 * por sección. El link kinaramx.com/#coleccion-<slug> la abre directo.
 * Solo sale si tiene al menos un producto visible y está en fechas
 * (eso último lo decide la base de datos).
 */
'use strict';

const ModuloTemporadas = (() => {
  const COLORES = ['terracota', 'cobalto', 'salvia', 'bermellon', 'rubor', 'ocre', 'pino'];
  const OSCUROS = ['cobalto', 'bermellon', 'pino', 'salvia'];
  let lista = [];

  const filtroDe = (t) => `temporada:${t.id}`;
  const quieto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const abrir = (t, desplazar = true) => {
    if (typeof ModuloCatalogo === 'undefined') return;
    ModuloCatalogo.activarFiltro(filtroDe(t));
    if (desplazar) document.getElementById('catalogo')?.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' });
  };

  const desdeHash = () => {
    const m = location.hash.match(/^#coleccion-([a-z0-9-]+)$/);
    const t = m && lista.find((x) => x.slug === m[1]);
    if (t) abrir(t);
  };

  const alAbrir = (t) => (e) => {
    e.preventDefault();
    history.replaceState(null, '', `#coleccion-${t.slug}`);
    abrir(t);
  };

  const banner = (t) => {
    const a = document.createElement('a');
    a.href = `#coleccion-${t.slug}`;
    a.className = `temporada-banner cama reveal${t.imagen_url ? ' con-foto' : ''}${OSCUROS.includes(t.color) ? ' oscuro' : ''}`;
    a.style.setProperty('--filamento', `var(--${t.color})`);
    a.innerHTML = `${t.imagen_url ? '<img class="temporada-foto" alt="" loading="lazy" decoding="async">' : ''}
      <div class="temporada-texto">
        <span class="temporada-etiqueta">Colección de temporada</span>
        <h3></h3>${t.descripcion ? '<p></p>' : ''}
        <span class="temporada-cta">Ver la colección <span aria-hidden="true">→</span>
          <small></small></span>
      </div>`;
    if (t.imagen_url) a.querySelector('img').src = t.imagen_url;
    a.querySelector('h3').textContent = t.nombre;
    if (t.descripcion) a.querySelector('p').textContent = t.descripcion;
    a.querySelector('small').textContent = `${t.total} ${t.total === 1 ? 'pieza' : 'piezas'}`;
    a.addEventListener('click', alAbrir(t));
    return a;
  };

  const boton = (t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filtro-btn filtro-temporada';
    b.dataset.coleccion = filtroDe(t);
    b.style.setProperty('--filamento', `var(--${t.color})`);
    b.setAttribute('aria-pressed', 'false');
    b.textContent = t.nombre;
    b.addEventListener('click', alAbrir(t));
    return b;
  };

  const iniciar = async () => {
    const caja = document.getElementById('temporadas');
    if (!window.SupabaseDB || !caja) return;
    const db = SupabaseDB.cliente;
    const [tR, pR, vR] = await Promise.all([
      db.from('temporadas').select('id, nombre, slug, descripcion, imagen_url, color, orden').order('orden').order('created_at'),
      db.from('producto_temporadas').select('producto_id, temporada_id'),
      db.from('productos_con_stock').select('id'),
    ]);
    // Sin sql/15 las tablas no existen: la página se queda como está
    if (tR.error || pR.error || vR.error) return;

    const visibles = new Set((vR.data || []).map((p) => p.id));
    const productos = new Map();
    (pR.data || []).forEach(({ producto_id, temporada_id }) => {
      if (!visibles.has(producto_id)) return;
      if (!productos.has(temporada_id)) productos.set(temporada_id, new Set());
      productos.get(temporada_id).add(producto_id);
    });
    lista = (tR.data || [])
      .filter((t) => productos.has(t.id))
      .map((t, i) => ({ ...t, color: COLORES.includes(t.color) ? t.color : COLORES[(i + 3) % COLORES.length], total: productos.get(t.id).size }));
    if (!lista.length) return;

    if (typeof ModuloCatalogo !== 'undefined') {
      ModuloCatalogo.ponerTemporadas(new Map(lista.map((t) => [filtroDe(t), { nombre: t.nombre, productos: productos.get(t.id) }])));
    }

    caja.classList.toggle('temporadas--varias', lista.length > 1);
    const banners = lista.map(banner);
    caja.append(...banners);
    caja.hidden = false;
    if (window.Movimiento) Movimiento.revelar(banners);
    else banners.forEach((el) => el.classList.add('visible'));

    // Los botones van justo después de "Todas"
    const todas = document.querySelector('.filtros-coleccion .filtro-btn[data-coleccion="Todos"]');
    if (todas) todas.after(...lista.map(boton));

    desdeHash();
    window.addEventListener('hashchange', desdeHash);
  };

  return { iniciar };
})();

document.addEventListener('DOMContentLoaded', () => { ModuloTemporadas.iniciar(); });
