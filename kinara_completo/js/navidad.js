/**
 * navidad.js — Decoraciones de temporada: serie de luces bajo el encabezado,
 * gorro en el logo y nieve que cae en todo el sitio y se va amontonando al
 * final del pie. Solo se activan entre DESDE y HASTA (hora de CDMX); fuera de
 * esas fechas no cargan nada y el sitio queda igual.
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
  css.href = 'css/navidad.css?v=2';
  document.head.append(css);
  document.documentElement.classList.add('navidad');

  /* --- Serie de luces colgando del encabezado ---
     Focos de vidrio con su casquillo, luz propia y un halo. Casi quietos:
     el halo respira muy despacio y cada foco a su ritmo. */
  const FOCOS = [
    { luz: '#fff1d6', color: '#ff3a24' },  // rojo
    { luz: '#fffbe8', color: '#ffb52e' },  // ámbar
    { luz: '#f1fff2', color: '#2fd35c' },  // verde
    { luz: '#eef6ff', color: '#3d8bff' },  // azul
    { luz: '#ffffff', color: '#ffd88a' },  // blanco cálido
  ];

  const pintarLuces = (caja) => {
    const ancho = caja.clientWidth || innerWidth;
    const chico = ancho < 600;
    const tramos = Math.max(3, Math.round(ancho / (chico ? 95 : 130)));
    const paso = ancho / tramos;
    const caida = chico ? 10 : 18;   // en celular cuelgan menos
    const alto = caida + 44;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);
    svg.setAttribute('width', ancho);
    svg.setAttribute('height', alto);

    let defs = '<defs>';
    FOCOS.forEach((f, i) => {
      defs += `<radialGradient id="nv-vidrio-${i}" cx="45%" cy="38%" r="70%">`
        + `<stop offset="0" stop-color="${f.luz}"/><stop offset="0.35" stop-color="${f.color}"/>`
        + `<stop offset="1" stop-color="${f.color}" stop-opacity="0.85"/></radialGradient>`
        + `<radialGradient id="nv-halo-${i}"><stop offset="0" stop-color="${f.color}" stop-opacity="0.95"/>`
        + `<stop offset="0.3" stop-color="${f.color}" stop-opacity="0.5"/>`
        + `<stop offset="1" stop-color="${f.color}" stop-opacity="0"/></radialGradient>`;
    });
    defs += '</defs>';

    // Cable: dos hilos trenzados, verde muy oscuro
    let cable = 'M0 2', cable2 = 'M0 3';
    let focos = '';
    let n = 0;
    for (let i = 0; i < tramos; i++) {
      const x0 = i * paso;
      cable += ` Q${x0 + paso / 2} ${2 + caida} ${x0 + paso} 2`;
      cable2 += ` Q${x0 + paso / 2} ${3.6 + caida} ${x0 + paso} 3`;
      [0.22, 0.5, 0.78].forEach((t) => {
        const x = x0 + paso * t;
        const y = 2 + 2 * (1 - t) * t * caida;
        const k = n % FOCOS.length;
        const giro = ((n * 47) % 19) - 9;          // cada foco cuelga un poco chueco
        const ritmo = 5 + ((n * 13) % 7);          // 5–11 s
        const retraso = -((n * 1.7) % ritmo);
        focos += `<g class="navidad-foco" transform="rotate(${giro} ${x} ${y})" style="--ritmo:${ritmo}s;--retraso:${retraso}s">`
          + `<circle class="navidad-halo" cx="${x}" cy="${y + 13}" r="${chico ? 18 : 24}" fill="url(#nv-halo-${k})"/>`
          + `<rect x="${x - 2.3}" y="${y}" width="4.6" height="5.5" rx="1" fill="#1f2a1f"/>`
          + `<path d="M${x - 2.6} ${y + 5.2}C${x - 4.6} ${y + 8} ${x - 4.4} ${y + 13} ${x - 2} ${y + 17}C${x - 1} ${y + 18.6} ${x + 1} ${y + 18.6} ${x + 2} ${y + 17}C${x + 4.4} ${y + 13} ${x + 4.6} ${y + 8} ${x + 2.6} ${y + 5.2}Z" fill="url(#nv-vidrio-${k})" class="navidad-vidrio" style="--brillo:${FOCOS[k].color}"/>`
          + `<ellipse cx="${x - 1.3}" cy="${y + 9}" rx="0.9" ry="2.4" fill="#fff" opacity="0.7"/>`
          + '</g>';
        n++;
      });
    }
    svg.innerHTML = defs
      + `<path class="navidad-cable" d="${cable}"/><path class="navidad-cable navidad-cable--2" d="${cable2}"/>`
      + focos;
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

  /* --- Nieve en todo el sitio + montón al final del pie ---
     Un solo lienzo fijo del tamaño de la pantalla. Cuando el final del pie
     está a la vista, los copos que tocan el montón se quedan ahí y lo hacen
     crecer. El montón se guarda mientras dure la visita. */
  const nevar = () => {
    const pie = document.getElementById('footer');
    const lienzo = document.createElement('canvas');
    lienzo.className = 'navidad-nieve';
    lienzo.setAttribute('aria-hidden', 'true');
    document.body.append(lienzo);
    const ctx = lienzo.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);

    const COLUMNAS = 160;
    const CLAVE = 'kinara_nieve_v1';
    let w = 0, h = 0, copos = [], cuadro = 0, antes = 0, guardado = 0;
    const tope = () => (w < 600 ? 44 : 62);   // altura máxima del montón

    // Montón inicial: una capa delgada con lomas suaves
    const inicial = () => Array.from({ length: COLUMNAS }, (_, i) =>
      10 + 4 * Math.sin(i / 9) + 3 * Math.sin(i / 3.7 + 1) + Math.random() * 1.5);
    let monton;
    try { monton = JSON.parse(sessionStorage.getItem(CLAVE)); } catch { monton = null; }
    if (!Array.isArray(monton) || monton.length !== COLUMNAS) monton = inicial();

    const copo = (arriba) => ({
      x: Math.random() * w,
      y: arriba ? -6 - Math.random() * 40 : Math.random() * h,
      r: 0.9 + Math.random() * 2.1,
      v: 22 + Math.random() * 34,          // px por segundo
      fase: Math.random() * Math.PI * 2,
      vaiven: 5 + Math.random() * 12,
      a: 0.55 + Math.random() * 0.4,
    });

    const medir = () => {
      w = innerWidth; h = innerHeight;
      lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const total = Math.round(Math.min(130, (w * h) / 10000 * 0.95));
      while (copos.length < total) copos.push(copo(false));
      copos.length = total;
    };

    // Suma nieve alrededor de una columna, sin pasar del tope
    const PESOS = [0.15, 0.4, 0.75, 1, 0.75, 0.4, 0.15];
    const depositar = (col, r) => {
      const max = tope();
      PESOS.forEach((p, j) => {
        const c = col + j - 3;
        if (c >= 0 && c < COLUMNAS) monton[c] = Math.min(max, monton[c] + r * 2.4 * p);
      });
    };
    // La nieve se escurre si una columna queda muy por encima de su vecina
    const asentar = () => {
      for (let vuelta = 0; vuelta < 2; vuelta++) {
        for (let i = 0; i < COLUMNAS - 1; i++) {
          const d = monton[i] - monton[i + 1];
          if (Math.abs(d) > 1.2) {
            const m = (Math.abs(d) - 1.2) * 0.3 * Math.sign(d);
            monton[i] -= m; monton[i + 1] += m;
          }
        }
      }
    };

    const dibujarMonton = (base) => {
      const anchoCol = w / (COLUMNAS - 1);
      const alto = (i) => base - monton[i];
      ctx.beginPath();
      ctx.moveTo(0, base + 2);
      ctx.lineTo(0, alto(0));
      for (let i = 1; i < COLUMNAS; i++) {
        const xm = (i - 0.5) * anchoCol;
        ctx.quadraticCurveTo((i - 1) * anchoCol, alto(i - 1), xm, (alto(i - 1) + alto(i)) / 2);
      }
      ctx.lineTo(w, alto(COLUMNAS - 1));
      ctx.lineTo(w, base + 2);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, base - tope(), 0, base);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, '#f1f3f6');
      g.addColorStop(1, '#d9dee6');
      ctx.fillStyle = g;
      ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    };

    const dibujar = (dt) => {
      ctx.clearRect(0, 0, w, h);
      // Final del pie en la pantalla (si está a la vista)
      const base = pie ? pie.getBoundingClientRect().bottom : Infinity;
      const conMonton = base <= h + tope() && base > 0;
      const anchoCol = w / (COLUMNAS - 1);

      for (const c of copos) {
        c.y += c.v * dt;
        c.fase += dt * 0.8;
        const x = c.x + Math.sin(c.fase) * c.vaiven;
        if (conMonton && x >= 0 && x <= w) {
          const col = Math.round(x / anchoCol);
          if (c.y >= base - monton[col]) { if (dt) depositar(col, c.r); Object.assign(c, copo(true)); continue; }
        }
        if (c.y > h + 10) { Object.assign(c, copo(true)); continue; }
        ctx.globalAlpha = c.a;
        // Sombra tenue debajo del copo: así se ve también sobre fondo claro
        ctx.fillStyle = 'rgba(60, 72, 94, 0.22)';
        ctx.beginPath();
        ctx.arc(x + 0.3, c.y + 0.7, c.r + 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (conMonton) {
        asentar();
        dibujarMonton(base);
      }
    };

    const guardar = (t) => {
      if (t - guardado < 2000) return;
      guardado = t;
      try { sessionStorage.setItem(CLAVE, JSON.stringify(monton.map((v) => Math.round(v * 10) / 10))); } catch { /* sin espacio */ }
    };

    const paso = (t) => {
      const dt = Math.min(0.05, (t - (antes || t)) / 1000);
      antes = t;
      dibujar(dt);
      guardar(t);
      cuadro = requestAnimationFrame(paso);
    };
    const arrancar = () => {
      if (cuadro || document.hidden) return;
      antes = 0;
      cuadro = requestAnimationFrame(paso);
    };
    const parar = () => { cancelAnimationFrame(cuadro); cuadro = 0; };

    medir();
    addEventListener('resize', medir);
    if (sinMovimiento) {
      // Sin animación: sin copos cayendo, solo el montón quieto
      copos = [];
      const quieto = () => { cuadro = 0; dibujar(0); };
      const pedir = () => { if (!cuadro) cuadro = requestAnimationFrame(quieto); };
      addEventListener('scroll', pedir, { passive: true });
      addEventListener('resize', pedir);
      pedir();
      return;
    }
    arrancar();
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
    nevar();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
