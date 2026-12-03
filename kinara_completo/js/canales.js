/**
 * canales.js — Redes, WhatsApp, medición de visitas y avisos de temporada.
 * Todo sale de CONFIG: lo que esté vacío no se muestra ni se carga.
 *  - redes: links a Instagram y TikTok en el pie y en "Hablemos".
 *  - whatsapp: botón flotante con un mensaje ya escrito.
 *  - medicion: Google Analytics 4, Meta Pixel y TikTok Pixel. Solo se cargan
 *    si la persona acepta en el aviso de cookies.
 *  - aviso: franja en el catálogo y en el carrito; se quita sola después de "hasta".
 */
'use strict';

const ModuloCanales = (() => {
  const CONFIG = {
    redes: {
      instagram: 'kinaramx_',   // ej. 'kinaramx' (sin @)
      tiktok: 'kinaramx_',      // ej. 'kinaramx' (sin @)
    },
    whatsapp: {
      numero: '5645915734',      // 10 dígitos, ej. '5512345678'
      mensaje: 'Hola, vi la tienda de Kinara y tengo una pregunta.',
    },
    medicion: {
      ga4: '',         // ej. 'G-ABC123XYZ'
      metaPixel: '',   // ej. '1234567890123456'
      tiktokPixel: '', // ej. 'C1ABCDEF2GHIJKL3MN4O'
    },
    aviso: {
      texto: 'Pedidos para Navidad: pide antes del 10 de diciembre para recibir antes del 24.',
      enlace: { texto: 'Ver regalos', href: '#catalogo' },
      hasta: '2026-12-10',   // último día que se muestra (hora de CDMX)
    },
  };

  const CLAVE_COOKIES = 'kinara_cookies_v1';
  const hoyCDMX = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
  const guardar = (clave, valor) => { try { localStorage.setItem(clave, valor); } catch { /* modo privado */ } };
  const recuperar = (clave) => { try { return localStorage.getItem(clave); } catch { return null; } };

  const ICONOS = {
    instagram: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    tiktok: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.9 2.2 4.6 5 4.8"/></svg>',
    whatsapp: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2A9.7 9.7 0 0 0 3.6 16.9L2.3 21.7l4.9-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.7-1.2.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z"/></svg>',
  };

  const NOMBRES = { instagram: 'Instagram', tiktok: 'TikTok' };
  const urlRed = (red, usuario) => red === 'instagram'
    ? `https://www.instagram.com/${encodeURIComponent(usuario)}/`
    : `https://www.tiktok.com/@${encodeURIComponent(usuario)}`;

  /* --- Redes en el pie y en la sección de contacto --- */
  const pintarRedes = () => {
    const redes = Object.entries(CONFIG.redes).filter(([, u]) => u);
    if (!redes.length) return;
    const pie = document.querySelector('.footer-links[aria-label="Contacto"]');
    let anterior = pie?.querySelector('a[href^="mailto:"]');
    redes.forEach(([red, usuario]) => {
      if (pie) {
        const a = document.createElement('a');
        a.className = 'footer-link';
        a.href = urlRed(red, usuario);
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = `${NOMBRES[red]} @${usuario}`;
        if (anterior) anterior.after(a); else pie.append(a);
        anterior = a;
      }
    });
    const caja = document.querySelector('.contacto-datos');
    if (caja) {
      const fila = document.createElement('div');
      fila.className = 'redes-fila';
      fila.innerHTML = redes.map(([red, usuario]) =>
        `<a class="red-link" href="${urlRed(red, usuario)}" target="_blank" rel="noopener" aria-label="Kinara en ${NOMBRES[red]}">${ICONOS[red]}<span>@${usuario}</span></a>`).join('');
      caja.append(fila);
    }
  };

  /* --- Botón de WhatsApp --- */
  const pintarWhatsApp = () => {
    const numero = String(CONFIG.whatsapp.numero || '').replace(/\D/g, '');
    if (numero.length !== 10) return;
    const a = document.createElement('a');
    a.className = 'boton-whatsapp';
    a.href = `https://wa.me/52${numero}?text=${encodeURIComponent(CONFIG.whatsapp.mensaje)}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', 'Escríbenos por WhatsApp');
    a.innerHTML = `${ICONOS.whatsapp}<span>¿Dudas? Escríbenos</span>`;
    a.addEventListener('click', () => medir('contacto_whatsapp'));
    document.body.append(a);
  };

  /* --- Aviso de temporada --- */
  const pintarAviso = () => {
    const { texto, enlace, hasta } = CONFIG.aviso;
    if (!texto || (hasta && hoyCDMX() > hasta)) return;
    const crear = () => {
      const p = document.createElement('p');
      p.className = 'aviso-temporada';
      p.setAttribute('role', 'note');
      p.textContent = texto + ' ';
      if (enlace?.href) {
        const a = document.createElement('a');
        a.href = enlace.href;
        a.textContent = enlace.texto;
        a.addEventListener('click', (e) => {
          if (typeof ModuloCarrito !== 'undefined') ModuloCarrito.cerrarDrawer?.();
          // Si hay una colección de temporada (temporadas.js), el enlace la abre
          const coleccion = document.querySelector('.filtro-temporada');
          if (coleccion) { e.preventDefault(); coleccion.click(); }
        });
        p.append(a);
      }
      return p;
    };
    document.querySelector('.catalogo-barra')?.before(crear());
    const carrito = document.querySelector('#carrito-drawer .carrito-header');
    if (carrito) {
      const p = crear();
      p.classList.add('aviso-temporada--carrito');
      p.querySelector('a')?.remove();
      carrito.after(p);
    }
  };

  /* --- Medición (solo con permiso) --- */
  const hayMedicion = () => Object.values(CONFIG.medicion).some(Boolean);

  const cargarScript = (src) => {
    const s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.append(s);
  };

  const iniciarMedicion = () => {
    const { ga4, metaPixel, tiktokPixel } = CONFIG.medicion;
    if (ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', ga4);
      cargarScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }
    if (metaPixel) {
      const f = window.fbq = function fbq() { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      if (!window._fbq) window._fbq = f;
      f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      cargarScript('https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', metaPixel);
      window.fbq('track', 'PageView');
    }
    if (tiktokPixel) {
      const ttq = window.ttq = window.ttq || [];
      ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'];
      ttq.setAndDefer = (t, e) => { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
      ttq.methods.forEach((m) => ttq.setAndDefer(ttq, m));
      cargarScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(tiktokPixel)}&lib=ttq`);
      ttq.page();
    }
  };

  // Eventos que sirven para medir anuncios: agregar al carrito, iniciar pago, compra…
  const medir = (evento, datos = {}) => {
    if (recuperar(CLAVE_COOKIES) !== 'si') return;
    const META = { agregar_carrito: 'AddToCart', iniciar_pago: 'InitiateCheckout', compra: 'Purchase', contacto_whatsapp: 'Contact' };
    const GA = { agregar_carrito: 'add_to_cart', iniciar_pago: 'begin_checkout', compra: 'purchase', contacto_whatsapp: 'generate_lead' };
    const TIKTOK = { agregar_carrito: 'AddToCart', iniciar_pago: 'InitiateCheckout', compra: 'CompletePayment', contacto_whatsapp: 'Contact' };
    const valor = datos.valor != null ? { value: Number(datos.valor), currency: 'MXN' } : {};
    if (window.gtag && GA[evento]) window.gtag('event', GA[evento], valor);
    if (window.fbq && META[evento]) window.fbq('track', META[evento], valor);
    if (window.ttq && TIKTOK[evento]) window.ttq.track(TIKTOK[evento], valor);
  };

  const pedirPermiso = () => {
    const caja = document.createElement('div');
    caja.className = 'aviso-cookies';
    caja.setAttribute('role', 'dialog');
    caja.setAttribute('aria-label', 'Aviso de cookies');
    caja.innerHTML = `<p>Usamos cookies para saber cómo llegas a la tienda y qué te interesa. Más en el <a href="pages/privacidad">aviso de privacidad</a>.</p>
      <div class="aviso-cookies-botones">
        <button type="button" class="btn-secundario btn-chico" data-cookies="no">Solo necesarias</button>
        <button type="button" class="btn-primario btn-chico" data-cookies="si">Aceptar</button>
      </div>`;
    caja.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cookies]');
      if (!b) return;
      guardar(CLAVE_COOKIES, b.dataset.cookies);
      caja.remove();
      if (b.dataset.cookies === 'si') iniciarMedicion();
    });
    document.body.append(caja);
  };

  const iniciar = () => {
    pintarRedes();
    pintarWhatsApp();
    pintarAviso();
    if (!hayMedicion()) return;
    const decision = recuperar(CLAVE_COOKIES);
    if (decision === 'si') iniciarMedicion();
    else if (decision !== 'no') pedirPermiso();
  };

  return { iniciar, medir };
})();

document.addEventListener('DOMContentLoaded', () => { ModuloCanales.iniciar(); });
