const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { habilidades, ofertas } = window.DATOS;
const nombreHab = Object.fromEntries(habilidades.map(h => [h[0], h[1]]));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ---------- Constelación: cada punto es una oferta ---------- */
(() => {
  const lienzo = $('.escena canvas'), c = lienzo.getContext('2d'), globo = $('.globo'), pasos = $$('.paso');
  const AZUL = [53, 182, 255], VERDE = [52, 245, 164], APAGADO = [70, 104, 134];
  const SQL = habilidades.find(h => h[1] === 'SQL')[0];
  const n = ofertas.length, oro = Math.PI * (3 - Math.sqrt(5));
  let W = 0, H = 0, paso = 0, visible = true, cuadro = 0, movil = false, zona, raton = null, giro = 0, inclina = 0, lineas = 1, activo = null;

  // Halo dibujado una sola vez por color: mucho más barato que usar sombras en cada cuadro
  const halo = (color, brillo) => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, `rgba(${color},1)`); d.addColorStop(.2, `rgba(${color},.95)`);
    d.addColorStop(.28, `rgba(${color},${brillo})`); d.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = d; g.fillRect(0, 0, 64, 64); return s;
  };
  const crear = brillo => [AZUL, VERDE, APAGADO].map(color => halo(color, brillo));
  const halos = crear(.32), halosColumna = crear(.09); // en columnas los puntos están juntos y el brillo se suma

  const nodos = ofertas.map((o, i) => {
    const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * oro, anios = o[7];
    return { o, anios, e: [Math.cos(a) * r, y, Math.sin(a) * r], sql: o[8].includes(SQL),
      grupo: anios === null ? 0 : anios <= 2 ? 1 : anios <= 4 ? 2 : 3, x: 0, y: 0, vx: 0, vy: 0, t: 3, a: 1, k: 0 };
  });
  const uniones = [];
  nodos.forEach((p, i) => nodos.map((q, j) => [p.e.reduce((s, v, k) => s + (v - q.e[k]) ** 2, 0), j])
    .sort((a, b) => a[0] - b[0]).slice(1, 4).forEach(([, j]) => { if (i < j) uniones.push([i, j]); }));

  let metas = [], rotulos = [];
  function apilar(grupos, porFila) {
    const ancho = zona.w / grupos.length, altas = Math.max(...grupos.map(g => Math.ceil(g.length / porFila)));
    const sep = Math.min(ancho * .8 / porFila, zona.h * .8 / altas), base = zona.y + zona.h * .88, m = new Map();
    grupos.forEach((g, k) => g.forEach((p, i) => m.set(p,
      [zona.x + ancho * (k + .5) + (i % porFila - (porFila - 1) / 2) * sep, base - Math.floor(i / porFila) * sep, sep * .3])));
    return { m, base: base + sep, centros: grupos.map((g, k) => zona.x + ancho * (k + .5)) };
  }
  function preparar() {
    const porAnios = [1, 2, 3, 0].map(k => nodos.filter(p => p.grupo === k).sort((a, b) => a.anios - b.anios));
    const porSql = [nodos.filter(p => p.sql), nodos.filter(p => !p.sql)];
    const uno = apilar(porAnios, 4), dos = apilar(porSql, movil ? 7 : 8), tres = new Map();
    const R = Math.min(zona.w, zona.h) * .34, cx = zona.x + zona.w / 2, cy = zona.y + zona.h / 2;
    const cerca = nodos.filter(p => p.grupo === 1);
    cerca.forEach((p, i) => { const r = R * Math.sqrt((i + .5) / cerca.length), a = i * oro; tres.set(p, [cx + Math.cos(a) * r, cy + Math.sin(a) * r, movil ? 4.5 : 7.5]); });
    nodos.filter(p => p.grupo !== 1).forEach((p, i) => { const r = R * (1.3 + .7 * (i * 37 % 100) / 100), a = i * oro; tres.set(p, [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2]); });
    metas = [null, uno.m, dos.m, tres];
    const rotular = (d, nombres, grupos) => d.centros.map((x, i) => [nombres[i], grupos[i].length, x, d.base]);
    rotulos = [[], rotular(uno, ['0 a 2 años', '3 a 4 años', '5 o más', 'No lo dice'], porAnios), rotular(dos, ['Piden SQL', 'No lo piden'], porSql), []];
  }
  function medir() {
    const d = Math.min(devicePixelRatio || 1, 2), nuevo = !W;
    W = lienzo.clientWidth; H = lienzo.clientHeight; movil = W <= 900;
    lienzo.width = W * d; lienzo.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    const lado = Math.max(24, (W - 1120) / 2);
    zona = movil ? { x: 16, y: 76, w: W - 32, h: H * .4 } : { x: W * .5, y: H * .13, w: W - lado - W * .5, h: H * .76 };
    preparar();
    if (nuevo) nodos.forEach(p => { p.x = Math.random() * W; p.y = Math.random() * H; });
    if (quieto) { nodos.forEach(p => { [p.x, p.y, p.t, p.a, p.k] = meta(p, 0); }); lineas = +!paso; pintar(); }
  }
  function meta(p, t) {
    if (paso) {
      const [x, y, r] = metas[paso].get(p), viva = paso === 1 ? p.grupo !== 0 : paso === 2 ? p.sql : p.grupo === 1;
      const baile = quieto ? 0 : Math.sin(t / 900 + p.e[1] * 9) * (paso === 3 ? 4 : .8);
      return [x, y + baile, r, viva ? 1 : .5, !viva ? 2 : paso === 1 && p.grupo > 1 ? 0 : 1];
    }
    const R = Math.min(zona.w, zona.h) * (movil ? .5 : .47), s = Math.sin(giro), k = Math.cos(giro), si = Math.sin(inclina), ci = Math.cos(inclina);
    const x = p.e[0] * k + p.e[2] * s, z0 = p.e[2] * k - p.e[0] * s, y = p.e[1] * ci - z0 * si, z = p.e[1] * si + z0 * ci, f = 1.55 / (1.9 - z * .55);
    return [zona.x + zona.w / 2 + x * R * f, zona.y + zona.h / 2 + y * R * f, (movil ? 2.6 : 3.7) * f * f, .3 + .35 * (z + 1), +p.sql];
  }
  function pintar() {
    c.clearRect(0, 0, W, H);
    if (lineas > .02) for (const [i, j] of uniones) {
      const p = nodos[i], q = nodos[j];
      c.strokeStyle = `rgba(${AZUL},${(p.a + q.a) * .13 * lineas})`; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
    }
    const h = paso === 1 || paso === 2 ? halosColumna : halos;
    for (const p of nodos) { const r = p.t * 4 * (p === activo ? 1.7 : 1); c.globalAlpha = p.a; c.drawImage(h[p.k], p.x - r, p.y - r, r * 2, r * 2); }
    c.globalAlpha = 1 - lineas; c.textAlign = 'center';
    for (const [txt, num, x, y] of rotulos[paso]) {
      c.fillStyle = '#eaf5fa'; c.font = `700 ${movil ? 19 : 26}px Archivo, sans-serif`; c.fillText(num, x, y + (movil ? 14 : 20));
      c.fillStyle = '#9fb6c6'; c.font = `500 ${movil ? 12 : 15}px Archivo, sans-serif`; c.fillText(txt, x, y + (movil ? 31 : 42));
    }
    c.globalAlpha = 1;
  }
  function mover(t) {
    cuadro = 0;
    giro += .0022; inclina += ((raton ? (raton.y / H - .5) * .7 : .18) - inclina) * .04;
    if (raton && !paso && raton.x > zona.x) giro += (raton.x - zona.x - zona.w / 2) / W * .012;
    lineas += (+!paso - lineas) * .07;
    for (const p of nodos) {
      const [x, y, r, a, k] = meta(p, t);
      p.vx = (p.vx + (x - p.x) * .035) * .8; p.vy = (p.vy + (y - p.y) * .035) * .8;
      p.x += p.vx; p.y += p.vy; p.t += (r - p.t) * .09; p.a += (a - p.a) * .09; p.k = k;
    }
    senalar(); pintar(); seguir();
  }
  const seguir = () => { if (visible && !quieto && !cuadro && !document.hidden) cuadro = requestAnimationFrame(mover); };
  function senalar() {
    let mejor = null, d = 324;
    if (raton) for (const p of nodos) { const q = (p.x - raton.x) ** 2 + (p.y - raton.y) ** 2 - p.a * 20; if (q < d) { d = q; mejor = p; } }
    if (mejor !== activo) {
      activo = mejor; globo.classList.toggle('ver-globo', !!activo);
      if (activo) {
        const o = activo.o, b = document.createElement('b'), s = document.createElement('span');
        b.textContent = `${o[1]}, ${o[2].toLowerCase()}`;
        s.textContent = `${o[7] === null ? 'No indica años' : o[7] ? 'Pide ' + plural(o[7], 'año', 'años') : 'No exige experiencia'}. ${o[8].slice(0, 5).map(i => nombreHab[i]).join(', ')}`;
        globo.replaceChildren(b, s);
      }
    }
    if (activo) globo.style.transform = `translate(${Math.min(raton.x + 18, innerWidth - 290)}px, ${Math.min(raton.y + 18, innerHeight - 130)}px)`;
  }
  const relato = $('.relato');
  relato.addEventListener('pointermove', e => {
    const r = lienzo.getBoundingClientRect(); raton = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (quieto) { senalar(); pintar(); }
  });
  relato.addEventListener('pointerleave', () => { raton = null; senalar(); });
  addEventListener('scroll', () => {
    if (raton) { raton = null; senalar(); }
    const cual = Math.max(0, pasos.findLastIndex(s => s.getBoundingClientRect().top < innerHeight * .5));
    if (cual !== paso) { paso = cual; if (quieto) medir(); }
  }, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; seguir(); }).observe(lienzo);
  document.addEventListener('visibilitychange', seguir);
  new ResizeObserver(medir).observe(lienzo);
  if (quieto) document.fonts.ready.then(pintar);
})();

/* ---------- Consola SQL ---------- */
(() => {
  const EJEMPLOS = [
    ['¿Qué piden en datos?', `SELECT h.habilidad, COUNT(*) AS ofertas
FROM ofertas o
JOIN oferta_habilidad USING (oferta_id)
JOIN habilidades h USING (habilidad_id)
WHERE o.area = 'Datos / BI'
GROUP BY h.habilidad
ORDER BY ofertas DESC
LIMIT 8;`],
    ['¿Cuánto pagan?', `SELECT seniority,
       COUNT(*) AS con_sueldo,
       ROUND(AVG(sueldo_max_usd)) AS promedio_max_usd
FROM ofertas
WHERE sueldo_max_usd IS NOT NULL
GROUP BY seniority
HAVING COUNT(*) >= 5
ORDER BY promedio_max_usd;`],
    ['¿Qué acompaña a SQL?', `WITH con_sql AS (
  SELECT oferta_id
  FROM oferta_habilidad
  JOIN habilidades USING (habilidad_id)
  WHERE habilidad = 'SQL'
)
SELECT h.habilidad, COUNT(*) AS ofertas
FROM con_sql
JOIN oferta_habilidad USING (oferta_id)
JOIN habilidades h USING (habilidad_id)
WHERE h.habilidad <> 'SQL'
GROUP BY h.habilidad
ORDER BY ofertas DESC
LIMIT 8;`],
    ['Lo más pedido por área', `WITH conteo AS (
  SELECT o.area, h.habilidad, COUNT(*) AS ofertas
  FROM ofertas o
  JOIN oferta_habilidad USING (oferta_id)
  JOIN habilidades h USING (habilidad_id)
  GROUP BY o.area, h.habilidad
), ranking AS (
  SELECT *, ROW_NUMBER() OVER (
    PARTITION BY area ORDER BY ofertas DESC, habilidad
  ) AS puesto
  FROM conteo
)
SELECT area, habilidad, ofertas
FROM ranking
WHERE puesto = 1
ORDER BY ofertas DESC;`]];
  const caja = $('#sql'), boton = $('#ejecutar'), estado = $('.estado'), tabla = $('.tabla'), chips = $('.ejemplos');
  let base;
  const cargar = () => base ??= new Promise((ok, mal) => {
    const s = document.createElement('script'); s.src = 'lib/sql-wasm.js'; s.onload = ok; s.onerror = mal; document.head.append(s);
  }).then(() => initSqlJs({ locateFile: f => 'lib/' + f })).then(SQL => {
    const bd = new SQL.Database();
    bd.run(`CREATE TABLE ofertas(oferta_id INTEGER PRIMARY KEY, area TEXT, seniority TEXT, modalidad TEXT, publicada TEXT, sueldo_min_usd INTEGER, sueldo_max_usd INTEGER, anios_min INTEGER);
      CREATE TABLE habilidades(habilidad_id INTEGER PRIMARY KEY, habilidad TEXT, categoria TEXT);
      CREATE TABLE oferta_habilidad(oferta_id INTEGER, habilidad_id INTEGER); BEGIN;`);
    for (const h of habilidades) bd.run('INSERT INTO habilidades VALUES(?,?,?)', h);
    for (const o of ofertas) {
      bd.run('INSERT INTO ofertas VALUES(?,?,?,?,?,?,?,?)', o.slice(0, 8));
      for (const h of o[8]) bd.run('INSERT INTO oferta_habilidad VALUES(?,?)', [o[0], h]);
    }
    bd.run('COMMIT; PRAGMA query_only = ON;'); return bd;
  }).catch(e => { base = undefined; throw e; });

  function mostrar(r) {
    const t = document.createElement('table'), cab = t.createTHead().insertRow(), cuerpo = t.createTBody(), filas = r.values.slice(0, 100);
    const num = r.columns.map((_, i) => filas.every(f => f[i] === null || typeof f[i] === 'number'));
    const ult = r.columns.length - 1, max = ult > 0 && num[ult] ? Math.max(...filas.map(f => f[ult] || 0)) : 0;
    r.columns.forEach((nombre, i) => { const h = document.createElement('th'); h.scope = 'col'; h.textContent = nombre; if (num[i]) h.className = 'num'; cab.append(h); });
    filas.forEach((f, k) => {
      const tr = cuerpo.insertRow();
      f.forEach((v, i) => {
        const td = tr.insertCell(); td.textContent = v ?? 'NULL'; if (num[i]) td.className = 'num';
        if (!i && max > 0) { const b = document.createElement('i'); b.className = 'medida'; b.style.width = 100 * (f[ult] || 0) / max + '%'; b.style.animationDelay = k * 45 + 'ms'; td.append(b); }
      });
    });
    tabla.replaceChildren(t);
  }
  async function ejecutar() {
    boton.disabled = true; estado.classList.remove('falla'); estado.textContent = 'Ejecutando…';
    let bd;
    try { bd = await cargar(); }
    catch { falla('No se pudo cargar el motor SQL. Revisa tu conexión y vuelve a intentar.'); return; }
    try {
      const t0 = performance.now(), r = bd.exec(caja.value).at(-1), ms = Math.round(performance.now() - t0);
      if (r) { mostrar(r); estado.textContent = `${plural(r.values.length, 'fila', 'filas')} en ${ms || 'menos de 1'} ms${r.values.length > 100 ? '. Se muestran las primeras 100' : ''}`; }
      else { tabla.replaceChildren(); estado.textContent = 'La consulta no devolvió filas. Prueba con otro filtro.'; }
      boton.disabled = false;
    } catch (e) { falla(/readonly/.test(e.message) ? 'Esta base es de solo lectura. Usa SELECT.' : 'SQLite respondió: ' + e.message); }
  }
  function falla(txt) { tabla.replaceChildren(); estado.classList.add('falla'); estado.textContent = txt; boton.disabled = false; }
  EJEMPLOS.forEach(([nombre, sql], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = nombre; b.setAttribute('aria-pressed', !i);
    b.onclick = () => { $$('.chip', chips).forEach(x => x.setAttribute('aria-pressed', x === b)); caja.value = sql; ejecutar(); };
    chips.append(b);
  });
  caja.value = EJEMPLOS[0][1]; boton.onclick = ejecutar;
  caja.oninput = () => $$('.chip', chips).forEach(x => x.setAttribute('aria-pressed', false));
  caja.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ejecutar(); } };
  // El motor pesa unos 700 KB: se descarga recién cuando la consola está por aparecer
  const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); ejecutar(); } }, { rootMargin: '300px' });
  o.observe($('.consola'));
})();

/* ---------- Simulador de Job Radar ---------- */
(() => {
  const { postule, pesos } = window.CURVA, rango = $('#peso');
  const bolas = postule.map(si => {
    const b = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [k, v] of Object.entries({ r: 8, cy: si ? 48 : 128, fill: si ? '#34f5a4' : '#35b6ff', 'fill-opacity': .72, stroke: '#050c16' })) b.setAttribute(k, v);
    $('#bolas').append(b); return b;
  });
  const poner = () => {
    const [auc, puntajes] = pesos[rango.value / 10]; bolas.forEach((b, i) => b.style.cx = 8 + puntajes[i] * 4.44 + 'px');
    $('#pesoTxt').textContent = rango.value + ' %'; rango.setAttribute('aria-valuetext', rango.value + ' % reglas');
    $('.veredicto').textContent = `Pone una oferta que me sirvió por sobre una que descarté ${Math.round(auc * 100)} de cada 100 veces. `
      + (auc < .56 ? 'Es casi como lanzar una moneda.' : auc < .88 ? 'Mejora, pero todavía se le cuelan descartes.' : 'Las reglas simples ganan. Con 18 ofertas es una señal, no una prueba.');
  };
  rango.oninput = poner; poner();
})();

/* ---------- Habilidades con evidencia ---------- */
(() => {
  const FAMILIAS = {
    'Datos': {
      'SQL': ['Cumplo y Mercado tech', 'Analicé la evolución de empresas en AWS Athena y validé el resultado contra producción, con 92 % de coincidencia. También modelé los datos de este sitio.'],
      'Python': ['Job Radar CL y Cumplo', 'Pipeline de ofertas con tests, y un monitor que revisa workflows en producción todos los días.'],
      'AWS Athena': ['Cumplo', 'Una de las fuentes del dashboard de Marketing y la base de mis análisis.'],
      'Pipelines ETL': ['Job Radar CL y Mercado tech', 'Extraigo de APIs públicas y correo, limpio el texto y lo dejo en tablas listas para consultar.'],
      'Calidad de datos': ['Cumplo', 'Comparé el dashboard contra la fuente original y dejé alertas para detectar fallas.'] },
    'Automatización': {
      'n8n': ['Cumplo', '14 workflows para 3 campañas de correo y WhatsApp. Ahorran más de 12 horas semanales.'],
      'HubSpot': ['Cumplo', 'Integré el CRM con el dashboard y con las automatizaciones de Marketing.'],
      'GitHub Actions': ['Job Radar CL y Cumplo', 'Corre los tests en cada cambio y ejecuta el monitor de forma programada.'],
      'APIs y webhooks': ['Cumplo y Job Radar CL', 'Conecté HubSpot y WhatsApp, y leo las APIs públicas de los portales de empleo.'] },
    'Desarrollo': {
      'TypeScript y Next.js': ['Cumplo', 'El dashboard de Marketing, construido desde cero.'],
      'Supabase': ['Cumplo', 'Base de datos del dashboard de Marketing, sobre PostgreSQL.'],
      'Java y Spring Boot': ['404 Service', 'API REST por capas, hecha en equipo. Estuve a cargo de backend y QA.'],
      'Scrum': ['Cumplo y Generation Chile', 'Trabajo en sprints, con dailies y tablero.'] } };
  const ev = $('.evidencia'), todos = [];
  for (const [familia, habs] of Object.entries(FAMILIAS)) {
    const d = document.createElement('div'), h = document.createElement('h3'), z = document.createElement('div');
    d.className = 'familia'; h.textContent = familia;
    for (const [nombre, [donde, que]] of Object.entries(habs)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = nombre; todos.push(b);
      b.onclick = () => {
        todos.forEach(x => x.setAttribute('aria-pressed', x === b));
        $('h3', ev).textContent = nombre; $('.donde', ev).textContent = donde; $('.que', ev).textContent = que;
        if (!quieto) ev.animate([{ opacity: .35, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      };
      z.append(b);
    }
    d.append(h, z); $('#familias').append(d);
  }
  todos[0].click();
})();

/* ---------- Comparar cargos ---------- */
const botones = $$('.selector button'), filas = $$('.filas .fila');
botones.forEach(b => b.onclick = () => {
  botones.forEach(x => x.setAttribute('aria-pressed', x === b));
  b.dataset.v.split(',').forEach((v, i) => { filas[i].style.setProperty('--v', v); $('b', filas[i]).textContent = v + ' %'; });
});

/* ---------- Aparición y conteo ---------- */
function contar(el) {
  const n = +el.dataset.n, t0 = performance.now();
  const paso = t => { const k = Math.min(Math.max(t - t0, 0) / 1100, 1); el.textContent = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
const ojo = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  ojo.unobserve(e.target); e.target.classList.add('visto'); e.target.classList.remove('espera');
  if (!quieto) $$('[data-n]', e.target).forEach(contar);
}), { rootMargin: '0px 0px -8% 0px' });
$$('.ap, .espera').forEach(e => ojo.observe(e));

$$('.tarjeta').forEach(t => t.onpointermove = e => {
  const r = t.getBoundingClientRect(); t.style.setProperty('--x', e.clientX - r.left + 'px'); t.style.setProperty('--y', e.clientY - r.top + 'px');
});

/* ---------- Resumen y barra ---------- */
const resumen = $('#resumen');
$('#abrir').onclick = () => resumen.showModal();
$('.cerrar').onclick = () => resumen.close();
resumen.onclick = e => { if (e.target === resumen) resumen.close(); };

const barra = $('.barra'), enlaces = $$('.menu a'), secciones = enlaces.map(a => $(a.hash));
function alBajar() {
  barra.classList.toggle('baja', scrollY > 10);
  barra.style.setProperty('--p', scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
  const i = secciones.findLastIndex(s => s.getBoundingClientRect().top < innerHeight * .4);
  enlaces.forEach((a, j) => j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', alBajar, { passive: true }); alBajar();
