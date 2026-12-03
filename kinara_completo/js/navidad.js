/**
 * navidad.js — Decoraciones de temporada: luces bajo el encabezado, gorro en
 * el logo y nieve en la portada y el pie. Solo se activan entre DESDE y HASTA
 * (hora de CDMX); fuera de esas fechas no cargan nada y el sitio queda igual.
 * Para revisarlas fuera de temporada: ?navidad=1 (y ?navidad=0 las apaga).
 */
'use strict';

(() => {
  const DESDE = '2026-12-01';
  const HASTA = '2027-01-06'; // Día de Reyes, último día con adornos

  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
  const forzar = new URLSearchParams(location.search).get('navidad');
  const activa = forzar === '1' || (forzar !== '0' && hoy >= DESDE && hoy <= HASTA);
  if (!activa) return;

  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'css/navidad.css?v=1';
  document.head.append(css);
  document.documentElement.classList.add('navidad');

  /* --- Luces colgando del encabezado --- */
  const COLORES = ['#c24a1f', '#f2a577', '#f3f1ec', '#7f9a6b'];
  const pintarLuces = (caja) => {
    const ancho = caja.clientWidth || innerWidth;
    const tramo = ancho < 600 ? 90 : 120;
    const tramos = Math.max(3, Math.round(ancho / tramo));
    const paso = ancho / tramos;
    const caida = ancho < 600 ? 10 : 20;   // en celular cuelgan menos
    const alto = caida + 14;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);
    svg.setAttribute('width', ancho);
    svg.setAttribute('height', alto);
    let cable = 'M0 2';
    let n = 0;
    for (let i = 0; i < tramos; i++) {
      const x0 = i * paso;
      cable += ` Q${x0 + paso / 2} ${2 + caida} ${x0 + paso} 2`;
      // Tres focos por tramo, sobre la curva del cable
      [0.25, 0.5, 0.75].forEach((t) => {
        const x = x0 + paso * t;
        const y = 2 + 2 * (1 - t) * t * caida; // sobre la curva cuadrática del cable
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'navidad-foco');
        g.style.setProperty('--retraso', `${(n * 0.37) % 2.4}s`);
        g.style.setProperty('--foco', COLORES[n % COLORES.length]);
        g.innerHTML = `<rect x="${x - 2}" y="${y - 1}" width="4" height="4" rx="1" fill="#4a4d52"/>`
          + `<ellipse cx="${x}" cy="${y + 8}" rx="3.6" ry="5.4"/>`;
        svg.append(g);
        n++;
      });
    }
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', cable);
    p.setAttribute('class', 'navidad-cable');
    svg.prepend(p);
    caja.replaceChildren(svg);
  };

  /* --- Gorro en el logo del encabezado --- */
  const ponerGorro = () => {
    const logo = document.querySelector('#header .logo');
    if (!logo || logo.querySelector('.navidad-gorro')) return;
    const gorro = document.createElementNS(NS, 'svg');
    gorro.setAttribute('class', 'navidad-gorro');
    gorro.setAttribute('viewBox', '0 0 40 32');
    gorro.setAttribute('aria-hidden', 'true');
    gorro.innerHTML = '<path d="M6 24C9 12 18 3 30 5c4 1 6 5 5 9-1-3-3-4-5-4-5 1-8 7-9 14Z" fill="#c24a1f"/>'
      + '<rect x="3" y="21" width="24" height="7" rx="3.5" fill="#f3f1ec"/>'
      + '<circle cx="35" cy="15" r="4" fill="#f3f1ec"/>';
    logo.append(gorro);
  };

  /* --- Nieve: un lienzo por zona oscura, solo se mueve mientras se ve --- */
  const nevar = (zona, densidad) => {
    if (!zona) return;
    const lienzo = document.createElement('canvas');
    lienzo.className = 'navidad-nieve';
    lienzo.setAttribute('aria-hidden', 'true');
    const ref = zona.querySelector('#hero-canvas');
    if (ref) ref.after(lienzo); else zona.prepend(lienzo);
    const ctx = lienzo.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let w = 0, h = 0, copos = [], visible = false, cuadro = 0, antes = 0;

    const copo = (arriba) => ({
      x: Math.random() * w,
      y: arriba ? -10 : Math.random() * h,
      r: 0.8 + Math.random() * 2.2,
      v: 18 + Math.random() * 32,          // px por segundo
      fase: Math.random() * Math.PI * 2,
      vaiven: 6 + Math.random() * 14,
      a: 0.35 + Math.random() * 0.5,
    });

    const medir = () => {
      w = lienzo.clientWidth; h = lienzo.clientHeight;
      lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const total = Math.round(Math.min(140, (w * h) / 10000 * densidad));
      copos = Array.from({ length: total }, () => copo(false));
      if (sinMovimiento) dibujar(0);
    };

    const dibujar = (dt) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#f3f1ec';
      for (const c of copos) {
        c.y += c.v * dt;
        c.fase += dt * 0.8;
        if (c.y > h + 10) Object.assign(c, copo(true));
        ctx.globalAlpha = c.a;
        ctx.beginPath();
        ctx.arc(c.x + Math.sin(c.fase) * c.vaiven, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const paso = (t) => {
      const dt = Math.min(0.05, (t - (antes || t)) / 1000);
      antes = t;
      dibujar(dt);
      cuadro = requestAnimationFrame(paso);
    };
    const arrancar = () => {
      if (sinMovimiento || cuadro || !visible || document.hidden) return;
      antes = 0;
      cuadro = requestAnimationFrame(paso);
    };
    const parar = () => { cancelAnimationFrame(cuadro); cuadro = 0; };

    new ResizeObserver(medir).observe(lienzo);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? arrancar() : parar(); }).observe(lienzo);
    document.addEventListener('visibilitychange', () => (document.hidden ? parar() : arrancar()));
  };

  const iniciar = () => {
    const header = document.getElementById('header');
    if (header) {
      const luces = document.createElement('div');
      luces.className = 'navidad-luces';
      luces.setAttribute('aria-hidden', 'true');
      header.append(luces);
      pintarLuces(luces);
      let ancho = innerWidth;
      addEventListener('resize', () => { if (innerWidth !== ancho) { ancho = innerWidth; pintarLuces(luces); } });
    }
    ponerGorro();
    nevar(document.querySelector('#hero .hero-fijo'), 1.1);
    nevar(document.getElementById('footer'), 0.7);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
