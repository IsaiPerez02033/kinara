/**
 * productos.js — Catálogo conectado a Supabase (Fase 2)
 * Reemplazo el array local de la fase 1 por consultas reales
 * a Supabase. La misma API pública del módulo para que el
 * HTML no necesite cambios: mismos métodos, datos reales.
 */
'use strict';

/* Dibujo de la categoría, definido como <symbol> en index.html */
const SIMBOLOS_CATEGORIA = {
  'Lámparas': 'pieza-lampara', Herramientas: 'pieza-herramienta', Moldes: 'pieza-molde',
  Juguetes: 'pieza-juguete', Figuras: 'pieza-figura'
};
// Estrellas de calificación (1 a 5, con medias)
const estrellasHTML = (valor, clase = '') => {
  const v = Math.max(0, Math.min(5, Number(valor) || 0));
  return `<span class="estrellas ${clase}" style="--valor:${(v / 5) * 100}%" aria-hidden="true">★★★★★</span>`;
};

const piezaSVG = (categoria) =>
  `<svg class="pieza-svg" viewBox="0 0 120 120" aria-hidden="true"><use href="#${SIMBOLOS_CATEGORIA[categoria] || 'pieza-medida'}"/></svg>`;

const ModuloCatalogo = (() => {
  let todosLosProductos = [];
  let filtroActivo = 'Todos';
  let ordenActivo  = 'destacado';
  let canalTiempoReal = null;
  let resenas = new Map();   // producto_id → { promedio, total }
  let temporadas = new Map(); // 'temporada:<id>' → { nombre, productos: Set }  (temporadas.js)

  /* --- Carga inicial desde Supabase --- */
  const cargarProductos = async () => {
    mostrarCargando();
    const [{ data, error }, resumen] = await Promise.all([
      SupabaseDB.obtenerProductos(),
      SupabaseDB.cliente.rpc('resumen_resenas').then((r) => r, () => ({ data: null })),
    ]);
    resenas = new Map((resumen?.data || []).map((r) => [r.producto_id, { promedio: Number(r.promedio), total: r.total }]));
    if (error) { mostrarErrorConexion(); return; }
    if (data)  { todosLosProductos = data; renderizarCatalogo(); }
  };

  /* --- Suscripción tiempo real al inventario --- */
  const iniciarTiempoReal = () => {
    canalTiempoReal = SupabaseDB.suscribirseAlInventario((cambio) => {
      const p = todosLosProductos.find(x => x.id === cambio.producto_id);
      if (!p) return;
      p.stock_actual  = cambio.stock_actual;
      p.estado_stock  = calcularEstadoStock(cambio.stock_actual, cambio.stock_minimo ?? p.stock_minimo);
      actualizarBadgeEnDOM(cambio.producto_id, p.estado_stock, cambio.stock_actual);
    });
  };

  /* --- Lógica de estado de stock --- */
  const calcularEstadoStock = (actual, minimo = 3) => {
    if (actual === 0)       return 'agotado';
    if (actual <= minimo)   return 'pocas';
    return 'disponible';
  };

  const obtenerInfoBadge = (estadoStock, stockActual) => {
    if (estadoStock === 'agotado')    return { clase: 'badge-agotado', texto: 'Agotado',                     disponible: false };
    if (estadoStock === 'pocas')      return { clase: 'badge-pocas',   texto: `Últimas ${stockActual} piezas`, disponible: true  };
    return                                   { clase: 'badge-disponible', texto: 'Disponible',               disponible: true  };
  };

  const obtenerEstadoStock = (stock) => obtenerInfoBadge(calcularEstadoStock(stock), stock);

  /* --- Filtrado y ordenamiento en memoria --- */
  const obtenerProductosFiltrados = () => {
    const temporada = temporadas.get(filtroActivo);
    let filtrados = filtroActivo === 'Todos'
      ? [...todosLosProductos]
      : temporada
        ? todosLosProductos.filter(p => temporada.productos.has(p.id))
        : todosLosProductos.filter(p => (p.coleccion_nombre || '').replace('Kinara ', '') === filtroActivo);

    switch (ordenActivo) {
      case 'precio-asc':  filtrados.sort((a,b) => parseFloat(a.precio) - parseFloat(b.precio)); break;
      case 'precio-desc': filtrados.sort((a,b) => parseFloat(b.precio) - parseFloat(a.precio)); break;
      case 'nuevo':       filtrados.sort((a,b) => (b.nuevo?1:0) - (a.nuevo?1:0));               break;
      default:            filtrados.sort((a,b) => (b.destacado?1:0) - (a.destacado?1:0));
    }
    return filtrados;
  };

  /* --- Formateo de precio --- */
  const formatearPrecio = (precio) =>
    parseFloat(precio).toLocaleString('es-MX', { minimumFractionDigits: 0 });

  /* --- Genera HTML de una tarjeta --- */
  const generarTarjeta = (p, visible = false) => {
    const badge    = obtenerInfoBadge(p.estado_stock, p.stock_actual);
    const categoria = p.coleccion_nombre?.replace('Kinara ', '') || '';

    return `
      <article class="tarjeta-producto reveal${visible ? ' visible' : ''}" style="view-transition-name: t-${p.id}"
               data-id="${p.id}" data-coleccion="${escHTML(categoria)}" data-estado="${p.estado_stock}"
               role="listitem">
        <button type="button" class="tarjeta-imagen cama" data-categoria="${escHTML(categoria)}"
                onclick="ModuloProducto.abrirDetalle('${p.id}')" aria-label="Ver detalle de ${escHTML(p.nombre)}">
          ${piezaSVG(categoria)}
          ${p.imagen_url ? `<img src="${escHTML(p.imagen_url)}" alt="${escHTML(p.nombre)}" loading="lazy" decoding="async" onerror="this.remove()">` : ''}
          <span class="tarjeta-badge" id="badge-${p.id}">
            <span class="badge-stock ${badge.clase}"><span class="punto"></span>${badge.texto}</span>
          </span>
          ${p.nuevo ? '<span class="tarjeta-nuevo">Nuevo</span>' : ''}
        </button>
        <div class="tarjeta-cuerpo">
          <span class="tarjeta-coleccion">${escHTML(p.coleccion_nombre)}</span>
          <h3 class="tarjeta-nombre">${escHTML(p.nombre)}</h3>
          ${resenas.get(p.id) ? `
            <p class="tarjeta-resenas">
              ${estrellasHTML(resenas.get(p.id).promedio)}
              <span>${resenas.get(p.id).promedio.toFixed(1)} · ${resenas.get(p.id).total} ${resenas.get(p.id).total === 1 ? 'reseña' : 'reseñas'}</span>
            </p>` : ''}
          <p class="tarjeta-descripcion">${escHTML(p.descripcion)}</p>
          ${Array.isArray(p.materiales) && p.materiales.length ? `
            <div class="tarjeta-materiales">
              ${p.materiales.map(m=>`<span class="chip-material">${escHTML(m)}</span>`).join('')}
            </div>` : ''}
        </div>
        <div class="tarjeta-pie">
          <div class="tarjeta-precio">$${formatearPrecio(p.precio)}<small>MXN</small></div>
          ${badge.disponible
            ? `<button type="button" class="btn-primario btn-chico" onclick="ModuloCarrito.agregar('${p.id}', null, this)"
                       aria-label="Agregar ${escHTML(p.nombre)} al carrito">Agregar</button>`
            : '<span class="tarjeta-agotado">Agotado</span>'}
        </div>
      </article>`;
  };

  /* --- Actualiza badge en DOM sin re-renderizar --- */
  const actualizarBadgeEnDOM = (id, estado, stock) => {
    const el = document.getElementById(`badge-${id}`);
    if (!el) return;
    const b = obtenerInfoBadge(estado, stock);
    el.style.opacity = '0';
    setTimeout(() => {
      el.innerHTML = `<span class="badge-stock ${b.clase}"><span class="punto"></span>${b.texto}</span>`;
      el.style.transition = 'opacity .3s ease';
      el.style.opacity = '1';
    }, 200);
  };

  /* --- Estados de carga y error --- */
  const mostrarCargando = () => {
    const grid = document.getElementById('catalogo-grid');
    if (grid) grid.innerHTML = '<div class="tarjeta-esqueleto"></div>'.repeat(6);
  };

  const mostrarErrorConexion = () => {
    const grid = document.getElementById('catalogo-grid');
    if (!grid) return;
    grid.innerHTML = `
      <div class="catalogo-mensaje">
        <h3>No pudimos cargar el catálogo</h3>
        <p>Revisa tu conexión e inténtalo otra vez.</p>
        <button type="button" onclick="ModuloCatalogo.reintentar()" class="btn-secundario">Reintentar</button>
      </div>`;
  };

  /* --- Renderizado principal --- */
  // enCambio: viene de un filtro u orden; las tarjetas ya se ven y se reacomodan
  const renderizarCatalogo = (enCambio = false) => {
    const grid = document.getElementById('catalogo-grid');
    if (!grid) return;
    const productos = obtenerProductosFiltrados();
    const contador  = document.getElementById('catalogo-contador');
    if (contador) contador.textContent = `${productos.length} producto${productos.length!==1?'s':''}`;
    if (!productos.length) {
      grid.innerHTML = `<div class="catalogo-mensaje">
        <h3>Aún no hay piezas en esta categoría</h3>
        <p>Si ya sabes lo que necesitas, te lo cotizamos a la medida.</p>
        <a href="pages/cotizar" class="btn-primario">Cotizar una pieza</a>
      </div>`;
      return;
    }
    // En una colección de temporada, los productos van agrupados por sección
    const agrupar = temporadas.has(filtroActivo);
    grid.classList.toggle('agrupado', agrupar);
    grid.setAttribute('role', agrupar ? 'presentation' : 'list');
    if (agrupar) {
      const orden = [...document.querySelectorAll('.filtros-coleccion .filtro-btn:not(.filtro-temporada)')].map((b) => b.dataset.coleccion);
      const grupos = new Map();
      productos.forEach((p) => {
        const cat = (p.coleccion_nombre || '').replace('Kinara ', '');
        if (!grupos.has(cat)) grupos.set(cat, []);
        grupos.get(cat).push(p);
      });
      const pos = (c) => { const i = orden.indexOf(c); return i < 0 ? 99 : i; };
      grid.innerHTML = [...grupos].sort(([a], [b]) => pos(a) - pos(b)).map(([cat, lista]) => `
        <section class="catalogo-grupo" data-categoria="${escHTML(cat)}" aria-label="${escHTML(cat)}">
          <h3 class="catalogo-grupo-titulo">${escHTML(cat)} <span>${lista.length}</span></h3>
          <div class="catalogo-grupo-grid" role="list">${lista.map((p) => generarTarjeta(p, enCambio)).join('')}</div>
        </section>`).join('');
    } else {
      grid.innerHTML = productos.map((p) => generarTarjeta(p, enCambio)).join('');
    }
    if (enCambio) return;
    if (window.Movimiento) Movimiento.revelar(grid.querySelectorAll('.reveal'));
    else setTimeout(() => grid.querySelectorAll('.reveal').forEach(el=>el.classList.add('visible')), 50);
  };

  const activarFiltro = (col) => {
    filtroActivo = col;
    // Al salir de una colección, el link deja de apuntarle
    if (!temporadas.has(col) && location.hash.startsWith('#coleccion-')) history.replaceState(null, '', location.pathname + location.search);
    document.querySelectorAll('.filtro-btn').forEach(b => {
      const activo = b.dataset.coleccion===col;
      b.classList.toggle('activo', activo);
      b.setAttribute('aria-pressed', String(activo));
    });
    reacomodar();
  };

  const reacomodar = () => {
    if (window.Movimiento) Movimiento.transicion(() => renderizarCatalogo(true));
    else renderizarCatalogo();
  };

  const cambiarOrden = (orden) => { ordenActivo = orden; reacomodar(); };
  const reintentar  = () => cargarProductos();

  const configurarEventos = () => {
    document.querySelectorAll('.filtro-btn').forEach(b => b.addEventListener('click', ()=>activarFiltro(b.dataset.coleccion)));
    const sel = document.getElementById('selector-orden');
    if (sel) sel.addEventListener('change', e => cambiarOrden(e.target.value));
  };

  const iniciar = async () => {
    configurarEventos();
    await cargarProductos();
    iniciarTiempoReal();
  };

  const ponerTemporadas = (mapa) => { temporadas = mapa; if (temporadas.has(filtroActivo)) renderizarCatalogo(); };

  return { iniciar, activarFiltro, cambiarOrden, reintentar, ponerTemporadas,
           obtenerProducto: (id) => todosLosProductos.find(p=>p.id===id), obtenerEstadoStock,
           resumenResenas: (id) => resenas.get(id) };
})();

/* --- Módulo detalle de producto (panel lateral) --- */
const ModuloProducto = (() => {
  let origenFoco = null;

  const cerrar = () => {
    const drawer = document.getElementById('producto-drawer');
    const overlay = document.getElementById('drawer-overlay');
    if (!drawer) return;
    drawer.classList.remove('abierto');
    overlay?.classList.remove('visible');
    document.body.style.overflow = '';
    setTimeout(() => { drawer.remove(); overlay?.remove(); }, 350);
    origenFoco?.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('kinara:detalle-cerrado'));
  };

  const abrirDetalle = async (id) => {
    origenFoco = document.activeElement;
    const { data, error } = await SupabaseDB.obtenerProductoPorId(id);
    if (error || !data) {
      ModuloCarrito.mostrarMensaje('No pudimos abrir esta pieza. Inténtalo otra vez.', 'error');
      return;
    }
    mostrarDrawer(data);
  };

  /* --- Compartir: cada producto tiene su dirección (/producto/<slug>, api/producto.js) --- */
  const urlDe = (p) => `${location.origin}/producto/${p.slug || p.id}`;
  const compartir = async (p, boton) => {
    const url = urlDe(p);
    if (navigator.share) {
      try { await navigator.share({ title: p.nombre, text: `${p.nombre} — Kinara`, url }); } catch { /* lo cerró */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      const texto = boton.querySelector('span');
      texto.textContent = 'Link copiado';
      setTimeout(() => { texto.textContent = 'Compartir'; }, 2200);
    } catch {
      try { window.prompt('Copia el link de esta pieza:', url); }
      catch { ModuloCarrito.mostrarMensaje(url); }
    }
  };

  const dato = (nombre, valor) => valor ? `<div><dt>${nombre}</dt><dd>${escHTML(valor)}</dd></div>` : '';

  const mostrarDrawer = (p) => {
    document.getElementById('producto-drawer')?.remove();
    document.getElementById('drawer-overlay')?.remove();
    const badge = ModuloCatalogo.obtenerEstadoStock(p.stock_actual);
    const categoria = p.coleccion_nombre || p.colecciones?.nombre || ModuloCatalogo.obtenerProducto(p.id)?.coleccion_nombre || '';
    const materiales = Array.isArray(p.materiales) ? p.materiales.join(', ') : '';
    const fotos = p.imagenes?.length ? p.imagenes : (p.imagen_url ? [p.imagen_url] : []);

    const drawer = document.createElement('aside');
    drawer.id = 'producto-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', p.nombre);
    drawer.innerHTML = `
      <button type="button" class="btn-icono detalle-cerrar" id="detalle-cerrar" aria-label="Cerrar detalle">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <div class="detalle-imagen cama" data-categoria="${escHTML(categoria)}">
        ${piezaSVG(categoria)}
        ${fotos[0] ? `<img id="detalle-foto" src="${escHTML(fotos[0])}" alt="${escHTML(p.nombre)}" decoding="async" onerror="this.remove()">` : ''}
      </div>
      ${fotos.length > 1 ? `<div class="detalle-galeria" role="group" aria-label="Fotos de ${escHTML(p.nombre)}">
        ${fotos.map((url, i) => `<button type="button" data-foto="${escHTML(url)}" aria-label="Ver foto ${i + 1}" ${i === 0 ? 'aria-current="true"' : ''}><img src="${escHTML(url)}" alt="" loading="lazy"></button>`).join('')}
      </div>` : ''}
      <div class="detalle-cabeza">
        <span class="tarjeta-coleccion">${escHTML(categoria)}</span>
        <button type="button" class="detalle-compartir" id="detalle-compartir" aria-label="Compartir ${escHTML(p.nombre)}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>
          <span>Compartir</span>
        </button>
      </div>
      <h2 class="detalle-titulo">${escHTML(p.nombre)}</h2>
      <span class="badge-stock ${badge.clase}"><span class="punto"></span>${badge.texto}</span>
      <p class="detalle-descripcion">${escHTML(p.descripcion)}</p>
      <dl class="detalle-specs">
        ${dato('Material', materiales)}
        ${dato('Medidas', p.dimensiones)}
        ${dato('Acabado', p.acabado)}
      </dl>
      <section class="detalle-resenas" aria-labelledby="detalle-resenas-titulo">
        <h3 class="detalle-resenas-titulo" id="detalle-resenas-titulo">Reseñas</h3>
        <div id="detalle-resenas-lista"><div class="tarjeta-esqueleto detalle-resenas-cargando"></div></div>
      </section>
      <div class="detalle-compra">
        <div class="detalle-precio">$${parseFloat(p.precio).toLocaleString('es-MX')} <small>MXN</small>
          ${typeof ModuloCarrito !== 'undefined' && ModuloCarrito.textoIva(Number(p.precio)) ? `<span class="detalle-iva">${ModuloCarrito.textoIva(Number(p.precio))}</span>` : ''}
        </div>
        ${badge.disponible
          ? `<button type="button" class="btn-primario" onclick="ModuloCarrito.agregar('${p.id}', null, this)">Agregar al carrito</button>`
          : '<span class="tarjeta-agotado">No disponible</span>'}
      </div>`;

    const overlay = document.createElement('div');
    overlay.id = 'drawer-overlay';
    overlay.addEventListener('click', cerrar);
    document.body.append(overlay, drawer);
    document.body.style.overflow = 'hidden';
    drawer.querySelector('#detalle-cerrar').addEventListener('click', cerrar);
    drawer.querySelector('#detalle-compartir').addEventListener('click', (e) => compartir(p, e.currentTarget));
    const verFoto = (i) => {
      const principal = drawer.querySelector('#detalle-foto');
      const botones = [...drawer.querySelectorAll('[data-foto]')];
      if (!principal || !botones.length) return;
      const n = (i + botones.length) % botones.length;
      principal.src = botones[n].dataset.foto;
      botones.forEach((b, j) => b.toggleAttribute('aria-current', j === n));
      botones[n].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    };
    const fotoActual = () => [...drawer.querySelectorAll('[data-foto]')].findIndex((b) => b.hasAttribute('aria-current'));
    drawer.querySelector('.detalle-galeria')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-foto]');
      if (btn) verFoto([...drawer.querySelectorAll('[data-foto]')].indexOf(btn));
    });
    if (window.Movimiento) {
      // Con el dedo: deslizar a la derecha cierra; sobre la foto, cambia de foto
      Movimiento.deslizable(drawer, { ignorar: fotos.length > 1 ? '.detalle-galeria, .detalle-imagen' : '.detalle-galeria', alCerrar: cerrar });
      if (fotos.length > 1) Movimiento.deslizarFotos(drawer.querySelector('.detalle-imagen'), {
        siguiente: () => verFoto(fotoActual() + 1),
        anterior:  () => verFoto(fotoActual() - 1),
      });
    }
    requestAnimationFrame(() => {
      overlay.classList.add('visible');
      drawer.classList.add('abierto');
      drawer.querySelector('#detalle-cerrar').focus({ preventScroll: true });
    });
    pintarResenas(p.id, drawer);
  };

  /* --- Reseñas de compradores --- */
  const pintarResenas = async (id, drawer) => {
    const caja = drawer.querySelector('#detalle-resenas-lista');
    const { data, error } = await SupabaseDB.cliente.rpc('resenas_de_producto', { p_producto_id: id });
    if (!caja.isConnected) return;
    if (error) { caja.innerHTML = '<p class="detalle-resenas-vacio">No pudimos cargar las reseñas.</p>'; return; }
    const lista = data || [];
    if (!lista.length) {
      caja.innerHTML = `<p class="detalle-resenas-vacio">Aún no hay reseñas. Si ya recibiste esta pieza, cuéntanos qué tal en <a href="pages/cuenta#pedidos">Mis pedidos</a>.</p>`;
      return;
    }
    const promedio = lista.reduce((s, r) => s + r.calificacion, 0) / lista.length;
    const fecha = (f) => new Date(f).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    caja.innerHTML = `
      <p class="detalle-resenas-resumen">
        ${estrellasHTML(promedio, 'estrellas--grande')}
        <strong>${promedio.toFixed(1)}</strong>
        <span>${lista.length} ${lista.length === 1 ? 'reseña' : 'reseñas'} de compradores</span>
      </p>
      <ul class="resenas-lista">
        ${lista.map((r) => `
          <li class="resena">
            <p class="resena-cabeza">
              ${estrellasHTML(r.calificacion)}
              <span class="sr-only">${r.calificacion} de 5</span>
              ${r.titulo ? `<strong>${escHTML(r.titulo)}</strong>` : ''}
            </p>
            <p class="resena-texto">${escHTML(r.texto)}</p>
            <p class="resena-autor">${escHTML(r.autor)} · ${fecha(r.fecha)} · <span class="resena-verificada">Compra verificada</span></p>
            ${r.respuesta ? `<p class="resena-respuesta"><strong>Kinara:</strong> ${escHTML(r.respuesta)}</p>` : ''}
          </li>`).join('')}
      </ul>`;
  };

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });

  return { abrirDetalle, cerrar };
})();

/* --- Formulario de contacto --- */
const ModuloContacto = (() => {
  const REGLAS = [
    { id: 'nombre',  msg: 'Escribe tu nombre.',                     ok: (v) => v.length >= 2 },
    { id: 'email',   msg: 'Escribe un correo válido.',              ok: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) },
    { id: 'mensaje', msg: 'Cuéntanos qué pieza necesitas.',         ok: (v) => v.length >= 5 }
  ];

  const validar = () => {
    let primero = null;
    REGLAS.forEach(({ id, msg, ok }) => {
      const campo = document.getElementById(id);
      const error = document.getElementById(`error-${id}`);
      const valido = ok(campo.value.trim());
      campo.setAttribute('aria-invalid', String(!valido));
      error.textContent = valido ? '' : msg;
      if (!valido && !primero) primero = campo;
    });
    primero?.focus();
    return !primero;
  };

  const enviar = async (e) => {
    e.preventDefault();
    const estado = document.getElementById('contacto-estado');
    estado.textContent = '';
    estado.classList.remove('error');
    if (!validar()) return;

    const btn = document.getElementById('btn-enviar-contacto');
    btn.textContent = 'Enviando…';
    btn.disabled = true;

    const { error } = await SupabaseDB.guardarContacto({
      nombre:        document.getElementById('nombre').value.trim(),
      email:         document.getElementById('email').value.trim(),
      tipo_consulta: document.getElementById('tipo').value,
      mensaje:       document.getElementById('mensaje').value.trim()
    });

    btn.textContent = 'Enviar consulta';
    btn.disabled = false;
    if (error) {
      estado.textContent = 'No pudimos enviar tu mensaje. Inténtalo otra vez o escríbenos a hola@kinaramx.com.';
      estado.classList.add('error');
      return;
    }
    estado.textContent = 'Recibimos tu consulta. Te respondemos por correo en 24 a 48 horas.';
    e.target.reset();
  };

  // Abro el formulario con el tipo de consulta ya elegido
  const preparar = (tipo) => {
    const sel = document.getElementById('tipo');
    if (sel) sel.value = tipo;
  };

  return { enviar, preparar };
})();

/* --- Inicialización --- */
document.addEventListener('DOMContentLoaded', async () => {
  // En /producto/<slug> (api/producto.js) la ficha se abre sola; al cerrarla queda la tienda en /
  const desdeLink = window.KINARA_PRODUCTO;
  if (desdeLink?.id) {
    ModuloProducto.abrirDetalle(desdeLink.id);
    document.addEventListener('kinara:detalle-cerrado', () => {
      if (!location.pathname.startsWith('/producto/')) return;
      history.replaceState(null, '', '/' + location.search);
      document.title = 'Kinara — Impresión 3D a tu medida';
    }, { once: true });
  }
  if (document.getElementById('catalogo-grid')) await ModuloCatalogo.iniciar();
  document.getElementById('form-contacto')?.addEventListener('submit', ModuloContacto.enviar);
});
