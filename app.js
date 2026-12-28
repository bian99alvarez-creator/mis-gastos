'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plano = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const plata = n => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const isoDe = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hoy = (menos = 0) => { const d = new Date(); d.setDate(d.getDate() - menos); return isoDe(d) };
const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const DIAS = 'domingo lunes martes miércoles jueves viernes sábado'.split(' ');
const fechaDe = f => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d) };
const lindo = f => f === hoy() ? 'Hoy' : f === hoy(1) ? 'Ayer' : (d => `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`)(fechaDe(f));
const mesLindo = ym => MESES[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);
const corre = (ym, n) => { const [a, m] = ym.split('-').map(Number), d = new Date(a, m - 1 + n, 1); return isoDe(d).slice(0, 7) };
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const NOM = { personal: 'Personal', hakora: 'Hakora' }, MEDIOS = ['Efectivo', 'Mercado Pago'];

const D = Guardado.leer() || { movs: [], cfg: configInicial() };
let abiertas = new Set(), vista = 'inicio', mes = hoy().slice(0, 7), F = null, filtro = { q: '', s: '', c: '' };
const guardar = () => Guardado.escribir(D);

/* ---------- categorías ---------- */
const grupoDe = m => m.t === 'ingreso' ? 'ingresos' : m.s;
const cat = (g, id) => D.cfg[g].find(c => c.id === id);
function nombres(m) {            // si la categoría se borró, queda el nombre con que se guardó
  const c = cat(grupoDe(m), m.c), s = c?.subs.find(x => x.id === m.sc);
  return [c?.n || m.cn, s?.n || m.scn].filter(Boolean);
}
const esAhorro = m => m.t === 'gasto' && (cat(m.s, m.c)?.noGasto ?? m.ah);
const suma = l => l.reduce((a, m) => a + Math.round(m.m * 100), 0) / 100;
function buscaPar(g, par) {
  const i = par.indexOf('|'), cn = i < 0 ? par : par.slice(0, i), sn = i < 0 ? '' : par.slice(i + 1);
  const c = D.cfg[g].find(x => plano(x.n) === plano(cn)); if (!c) return null;
  const s = sn && c.subs.find(x => plano(x.n) === plano(sn));
  return sn && !s ? null : { c: c.id, sc: s ? s.id : '' };
}
function adivina(g, texto) {
  const t = plano(texto).replace(/\b(hakora|personal)\b/g, '').trim(); if (t.length < 3) return null;
  const previo = D.movs.filter(m => grupoDe(m) === g && plano(m.d).replace(/\b(hakora|personal)\b/g, '').trim() === t && cat(g, m.c)).sort((a, b) => b.cr - a.cr)[0];
  if (previo) return { c: previo.c, sc: previo.sc };
  for (const [re, par] of PISTAS[g]) if (re.test(t)) { const r = buscaPar(g, par); if (r) return r }
  for (const c of D.cfg[g]) { for (const s of c.subs) if (s.n !== 'Otros' && t.includes(plano(s.n))) return { c: c.id, sc: s.id }; if (t.includes(plano(c.n))) return { c: c.id, sc: '' } }
  return null;
}
function recientes(g) {
  const vistos = new Map();
  for (const m of [...D.movs].sort((a, b) => b.cr - a.cr)) {
    if (grupoDe(m) !== g || !cat(g, m.c)) continue;
    const k = m.c + '|' + m.sc; if (!vistos.has(k)) vistos.set(k, m); if (vistos.size === 5) break;
  }
  return [...vistos.values()];
}

/* ---------- texto libre ---------- */
function numero(s) {
  s = String(s).replace(/[^\d.,]/g, ''); if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Math.round(parseFloat(s) * 100) / 100 || 0;
}
function interpreta(txt) {
  let t = ' ' + plano(txt) + ' ', r = { t: 'gasto', f: hoy(), mp: '', s: '' };
  const saca = re => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m };
  if (saca(/\banteayer\b/)) r.f = hoy(2); else if (saca(/\bayer\b/)) r.f = hoy(1); else saca(/\bhoy\b/);
  // sin $ ni "mil": el importe es el número más grande ("2 cafes 9000")
  const mayor = () => { const l = [...t.matchAll(/(?<=\s)\d[\d.,]*(?=\s)/g)].sort((a, b) => numero(b[0]) - numero(a[0]))[0]; if (!l) return null; t = t.slice(0, l.index) + ' ' + t.slice(l.index + l[0].length); return [l[0], l[0]] };
  let m;
  if (m = saca(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)) {
    const h = new Date(); let a = m[3] ? +m[3] + (m[3].length < 4 ? 2000 : 0) : h.getFullYear();
    let d = new Date(a, m[2] - 1, +m[1]); if (!m[3] && d > h) d = new Date(a - 1, m[2] - 1, +m[1]);
    if (d.getDate() === +m[1] && d.getMonth() === m[2] - 1) r.f = isoDe(d);
  } else if (m = saca(/\bel (lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/)) {
    const q = DIAS.map(plano).indexOf(m[1]); r.f = hoy(((new Date().getDay() - q + 7) % 7) || 7);
  }
  if (saca(/\b(con |en |por )?(mercado ?pago|mp)\b/)) r.mp = 'Mercado Pago'; else if (saca(/\b(con |en )?efectivo\b/)) r.mp = 'Efectivo';
  if (/\b(cobre|ingreso|me pagaron|sueldo)\b/.test(t)) { r.t = 'ingreso'; saca(/\b(cobre|ingreso|me pagaron)\b/) }
  if (saca(/\b(de |para |en )?hakora\b/)) r.s = 'hakora'; else if (saca(/\bpersonal(es)?\b/)) r.s = 'personal';
  if (m = saca(/\$ ?(\d[\d.,]*)\s*(mil|k|lucas?)?\b/) || saca(/\b(\d[\d.,]*)\s*(mil|k|lucas?)\b/) || mayor()) r.m = numero(m[1].replace(/[.,]+$/, '')) * (m[2] ? 1000 : 1);
  saca(/\b(gaste|pague|compre|puse)\b/);
  t = t.replace(/\$/g, ' ').replace(/\b(con|en|de|por|pesos|debito|credito|tarjeta)\b(?=\s*(con|en|de|por|pesos|debito|credito|tarjeta|\s)*$)/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(en|de|por|un|una|la|el)\s+/, '');
  r.d = t;
  return r;
}

/* ---------- pantallas ---------- */
const delMes = ym => D.movs.filter(m => m.f.startsWith(ym));
function tarjeta(m) {
  const n = nombres(m).join(' · ');
  return `<button class="mov ${m.s === 'hakora' ? 'hak' : ''}" data-a="editar" data-id="${esc(m.id)}">${esc(m.d || n)}: <b>${m.t === 'ingreso' ? '+' : ''}${plata(m.m)}</b>
  <small><em>${m.t === 'ingreso' ? 'Ingreso' : NOM[m.s]}</em> · ${esc(n)}${m.mp ? ' · ' + esc(m.mp) : ''}</small></button>`;
}
function lista(l) {
  let f = '', h = '';
  for (const m of [...l].sort((a, b) => b.f.localeCompare(a.f) || b.cr - a.cr)) { if (m.f !== f) { f = m.f; h += `<p class="dia">${lindo(f)}</p>` } h += tarjeta(m) }
  return h;
}
const selMes = () => `<div class="fila entre mes"><button data-a="mes" data-n="-1" aria-label="Mes anterior">‹</button><b>${mesLindo(mes)}</b><button data-a="mes" data-n="1" aria-label="Mes siguiente">›</button></div>`;
const COL = { personal: ['#2546d2', '#12a594', '#f2a20c', '#dc4a7d', '#7c52d9', '#3c9ce0'], hakora: ['#c8461a', '#e6a817', '#2f8f62', '#a13d72', '#5566cc', '#8d6e3f'] }, GRIS = '#9aa1ae';
let sec = 'personal';
const gastosDe = (ym, s) => delMes(ym).filter(m => m.t === 'gasto' && m.s === s && !esAhorro(m));
function dona(partes, tot) {
  const R = 58, C = 2 * Math.PI * R; let a = 0;
  return `<svg class="dona" viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="${R}" class="riel"/>${partes.map(x => { const l = x.v / tot * C, g = partes.length > 1 ? Math.min(3, l / 2) : 0, h = `<circle cx="75" cy="75" r="${R}" stroke="${x.col}" stroke-dasharray="${(l - g).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-a).toFixed(2)}"/>`; a += l; return h }).join('')}</svg>`;
}
function panel(s) {
  const g = gastosDe(mes, s), tot = suma(g), l = delMes(mes), ing = s === 'personal' ? suma(l.filter(m => m.t === 'ingreso')) : 0, ah = suma(l.filter(m => m.s === s && esAhorro(m)));
  const ant = corre(mes, -1), curso = mes === hoy().slice(0, 7), dia = hoy().slice(8), ga = suma(gastosDe(ant, s).filter(m => !curso || m.f.slice(8) <= dia)), dif = tot - ga;
  const por = {}; for (const m of g) (por[m.c] ||= { id: m.c, n: nombres(m)[0], l: [] }).l.push(m);
  const cs = Object.values(por).map(x => ({ ...x, v: suma(x.l) })).sort((a, b) => b.v - a.v).map((x, i) => ({ ...x, col: COL[s][i] || GRIS }));
  const queda = Math.round((ing - tot - ah) * 100) / 100, pct = v => { const p = v / tot * 100; return p < 1 ? 'menos de 1%' : Math.round(p) + '%' };
  const subs = c => { const o = {}; for (const m of c.l) { const n = nombres(m)[1] || 'Sin subcategoría'; (o[n] ||= []).push(m) } return Object.entries(o).map(([n, x]) => [n, suma(x)]).sort((a, b) => b[1] - a[1]) };
  const evo = [...Array(6)].map((_, i) => corre(mes, i - 5)).map(ym => ({ ym, v: suma(gastosDe(ym, s)) })).filter(x => x.v), mx = Math.max(...evo.map(x => x.v), 1);
  return `<div class="panel ${s === 'hakora' ? 'hak' : ''} ${sec === s ? 'act' : ''}">
  <div class="tapa"><p>Gastos ${s === 'hakora' ? 'de Hakora' : 'personales'}</p><p class="total">${plata(tot)}</p>${ga ? `<p>${plata(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} que en ${MESES[+ant.slice(5) - 1]}${curso ? ' a esta altura' : ''}</p>` : ''}</div>
  ${s === 'personal' ? `<div class="cuentas"><div><span>Ingresos</span><b>${plata(ing)}</b></div>${ah ? `<div><span>Ahorro</span><b>${plata(ah)}</b></div>` : ''}<div><span>${queda < 0 && ing ? 'Te pasaste por' : 'Te queda'}</span><b>${ing ? plata(Math.abs(queda)) : '–'}</b></div></div>${ing ? '' : '<button class="link chico" data-a="ingreso">Cargar un ingreso para ver cuánto te queda</button>'}` : '<p class="sua chico nota">Los ingresos de Hakora van a aparecer acá cuando conectemos las ventas.</p>'}
  ${cs.length ? `<h2>Por categoría</h2>${dona(cs, tot)}${cs.map(c => `<details class="cat" data-k="i${c.id}" ${abiertas.has('i' + c.id) ? 'open' : ''}><summary><span class="pt" style="background:${c.col}"></span><span class="cn">${esc(c.n)}: <b>${plata(c.v)}</b><small>${pct(c.v)} de tus gastos</small><i><u style="width:${c.v / cs[0].v * 100}%;background:${c.col}"></u></i></span></summary>${subs(c).map(([n, v]) => `<p>${esc(n)}: <b>${plata(v)}</b></p>`).join('')}<button class="link chico" data-a="versec" data-s="${s}" data-n="${esc(c.n)}">Ver movimientos</button></details>`).join('')}` : `<p class="vacio">Todavía no hay gastos ${s === 'hakora' ? 'de Hakora' : 'personales'} en ${MESES[+mes.slice(5) - 1]}.</p>`}
  ${evo.length > 1 ? `<h2>Mes a mes</h2>${evo.map(x => `<div class="evo"><span>${MESES[+x.ym.slice(5) - 1]}: <b>${plata(x.v)}</b></span><i><u style="width:${x.v / mx * 100}%"></u></i></div>`).join('')}` : ''}</div>`;
}
function inicio() {
  const tab = s => `<button class="${s === 'hakora' ? 'hak' : ''}" data-a="vsec" data-s="${s}" aria-pressed="${sec === s}"><span>${NOM[s]}</span><b>${plata(suma(gastosDe(mes, s)))}</b></button>`, l = delMes(mes);
  return selMes() + `<h1 class="oculto">Resumen del mes</h1><div class="tabs">${tab('personal')}${tab('hakora')}</div><div class="paneles">${panel('personal')}${panel('hakora')}</div>
  ${l.length ? `<section><h2>Últimos movimientos</h2>${lista([...l].sort((a, b) => b.cr - a.cr).slice(0, 5))}<button class="link" data-a="ir" data-v="movimientos">Ver todos</button></section>` : ''}`;
}
function resultados() {
  const q = plano(filtro.q);
  const l = delMes(mes).filter(m => (!filtro.s || (filtro.s === 'ingreso' ? m.t === 'ingreso' : m.t === 'gasto' && m.s === filtro.s)) && (!filtro.c || nombres(m)[0] === filtro.c) && (!q || plano([m.d, ...nombres(m), m.mp, m.m].join(' ')).includes(q)));
  const g = l.filter(m => m.t === 'gasto' && !esAhorro(m));
  return `<p class="dato">Gastos en esta lista: <b>${plata(suma(g))}</b></p>` + (l.length ? lista(l) : '<p class="sua">No hay movimientos con ese filtro.</p>');
}
function movimientos() {
  const cs = [...new Set(delMes(mes).map(m => nombres(m)[0]))].sort();
  return selMes() + `<div class="seg">${[['', 'Todo'], ['personal', 'Personal'], ['hakora', 'Hakora'], ['ingreso', 'Ingresos']].map(([v, n]) => `<button class="chico" data-a="fsec" data-s="${v}" aria-pressed="${filtro.s === v}">${n}</button>`).join('')}</div>
  <div class="campo"><input class="txt" id="buscar" placeholder="Buscar" aria-label="Buscar" value="${esc(filtro.q)}"></div>
  <div style="margin-top:8px"><select id="fcat" aria-label="Categoría"><option value="">Todas las categorías</option>${cs.map(c => `<option ${c === filtro.c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div id="res" style="margin-top:12px">${resultados()}</div>`;
}
function categorias() {
  const g = x => `<section class="${x === 'hakora' ? 'hak' : ''}"><h2>${x === 'ingresos' ? 'Ingresos' : NOM[x]}</h2>${D.cfg[x].map(c => `<details data-k="${c.id}" ${abiertas.has(c.id) ? 'open' : ''}><summary>${esc(c.n)}${c.h ? ' <span class="sua chico">(oculta)</span>' : ''}</summary>
    ${linea(x, c)}${x === 'ingresos' ? '' : `<p class="rot chico" style="margin-top:12px">Subcategorías</p>${c.subs.map(s => linea(x, c, s)).join('')}<button class="link" data-a="addsub" data-g="${x}" data-c="${c.id}">+ Subcategoría</button>`}</details>`).join('')}
    <button class="link" data-a="addcat" data-g="${x}" style="margin-top:8px">+ Categoría</button></section>`;
  const linea = (x, c, s) => `<div class="ed"><input class="txt" data-ren data-g="${x}" data-c="${c.id}" data-s="${s?.id || ''}" value="${esc((s || c).n)}" aria-label="Nombre"><span><button data-a="ocultar" data-g="${x}" data-c="${c.id}" data-s="${s?.id || ''}">${(s || c).h ? 'Mostrar' : 'Ocultar'}</button> <button data-a="borcat" data-g="${x}" data-c="${c.id}" data-s="${s?.id || ''}" aria-label="Eliminar ${esc((s || c).n)}">Eliminar</button></span></div>`;
  return (typeof tusDatos === 'function' ? tusDatos() : '') + `<h1 style="font-size:28px">Categorías</h1><p class="sua" style="margin-top:6px">Tocá una para cambiarle el nombre, ocultarla o eliminarla. Los gastos ya cargados no se pierden.</p>` + g('personal') + g('hakora') + g('ingresos');
}
function pinta() {
  $('#vista').innerHTML = { inicio, movimientos, categorias }[vista]();
  $('#nav').innerHTML = [['inicio', 'Inicio'], ['movimientos', 'Movimientos'], ['categorias', typeof tusDatos === 'function' ? 'Ajustes' : 'Categorías']].map(([v, n]) => `<button data-a="ir" data-v="${v}" ${v === vista ? 'aria-current="page"' : ''}>${n}</button>`).join('');
}

/* ---------- carga ---------- */
const enTexto = n => n ? n.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '';
function abrir(m, modo) {
  const ult = [...D.movs].sort((a, b) => b.cr - a.cr)[0];
  F = { t: 'gasto', s: 'personal', m: '', d: '', f: hoy(), c: '', sc: '', mp: ult?.mp || '', todas: false, auto: true, div: null, ...m, modo };
  if (typeof F.m === 'number') F.m = enTexto(F.m);
  if (modo) F.auto = false;
  $('#hoja').innerHTML = `<div id="fm"><div class="fila entre"><h2 id="ftit"></h2><button class="link" data-a="cerrar">Cancelar</button></div>
  <div id="rapida" class="campo" ${modo ? 'hidden' : ''}><label for="libre">Escribilo como te salga</label><div class="fila" style="flex-wrap:nowrap"><input class="txt" id="libre" placeholder="15.000 super en efectivo" enterkeyhint="go" autocomplete="off"><button class="link" style="flex:none" data-a="leer">Completar</button></div></div>
  <div class="campo"><label for="monto">Importe</label><div class="imp">$<input id="monto" inputmode="decimal" autocomplete="off" placeholder="0"></div></div>
  <div class="seg" id="fsec"></div><button class="link chico" data-a="tipo" id="ftipo"></button>
  <div class="campo" id="frec"></div><div class="campo" id="fcats"></div><div class="campo" id="fsubs"></div>
  <div class="campo"><label for="desc">Detalle <span class="sua" style="font-weight:400">(opcional)</span></label><input class="txt" id="desc" autocomplete="off" placeholder="Por ejemplo: verdulería"></div>
  <div class="campo" id="fmp"></div><div class="campo" id="ffec"></div><div class="campo" id="fdiv"></div>
  ${modo === 'editar' ? '<div class="fila" style="margin-top:20px"><button class="link" data-a="duplicar">Duplicar</button><button class="link" data-a="borrar">Eliminar</button></div>' : ''}</div>
  <div class="guardar" id="fg"><div><div id="faviso"></div><button class="gran" data-a="guardar" id="bg">Guardar</button></div></div>`;
  $('#toast').hidden = true; $('#hoja').hidden = false; $('#pie').hidden = true; document.body.style.overflow = 'hidden'; $('#fm').scrollTop = 0;
  $('#monto').value = F.m; $('#desc').value = F.d; ficha(); if (!modo) $('#monto').focus();
}
function cerrar() { F = null; $('#hoja').hidden = true; $('#hoja').innerHTML = ''; $('#pie').hidden = false; document.body.style.overflow = ''; Guardado.borrador(null); pinta() }
const chip = (a, on, txt, extra = '') => `<button data-a="${a}" aria-pressed="${!!on}" ${extra}>${esc(txt)}</button>`;
function ficha() {
  const g = grupoDe(F), ing = F.t === 'ingreso', vis = D.cfg[g].filter(c => F.todas || !c.h || c.id === F.c), c = cat(g, F.c), hk = !ing && F.s === 'hakora';
  $('#fm').className = $('#fg').className = hk ? 'hak' : ''; $('#fg').classList.add('guardar');
  $('#ftit').textContent = F.modo === 'editar' ? 'Editar movimiento' : ing ? 'Nuevo ingreso' : 'Nuevo gasto';
  $('#fsec').hidden = ing; $('#fsec').innerHTML = ['personal', 'hakora'].map(s => chip('sec', F.s === s, NOM[s], `data-s="${s}"`)).join('');
  $('#ftipo').textContent = ing ? 'Es un gasto' : 'Es un ingreso'; $('#ftipo').hidden = F.modo === 'editar';
  const rec = F.modo || ing ? [] : recientes(g);
  $('#frec').hidden = !rec.length; $('#frec').innerHTML = `<span class="rot">Últimas que usaste</span><div class="chips">${rec.map(m => chip('par', F.c === m.c && F.sc === m.sc, nombres(m).at(-1) === 'Otros' ? nombres(m).join(' · ') : nombres(m).at(-1), `data-c="${m.c}" data-s="${m.sc}"`)).join('')}</div>`;
  $('#fcats').innerHTML = `<span class="rot">${ing ? 'De dónde viene' : 'Categoría'}</span><div class="chips">${vis.map(x => chip('cat', F.c === x.id, x.n, `data-c="${x.id}"`)).join('')}${D.cfg[g].some(x => x.h) && !F.todas ? '<button data-a="todas" aria-pressed="false">Ver más…</button>' : ''}</div>`;
  const subs = (c?.subs || []).filter(s => F.todas || !s.h || s.id === F.sc || c.h);
  $('#fsubs').hidden = !subs.length; $('#fsubs').innerHTML = `<span class="rot">Subcategoría de ${esc(c?.n)}</span><div class="chips">${subs.map(s => chip('sub', F.sc === s.id, s.n, `data-s="${s.id}"`)).join('')}${!F.todas && c?.subs.some(s => s.h) && !c.h ? '<button data-a="todas" aria-pressed="false">Ver más…</button>' : ''}</div>`;
  $('#fmp').innerHTML = `<span class="rot">${ing ? 'Cómo lo cobraste' : 'Medio de pago'}</span><div class="chips">${MEDIOS.map(x => chip('mp', F.mp === x, x)).join('')}</div>`;
  $('#ffec').innerHTML = `<label for="fecha">Fecha</label><div class="chips">${chip('fec', F.f === hoy(), 'Hoy', 'data-n="0"')}${chip('fec', F.f === hoy(1), 'Ayer', 'data-n="1"')}<input type="date" class="txt" id="fecha" style="width:auto;flex:1" value="${F.f}" max="${hoy()}"></div>`;
  const o = F.s === 'hakora' ? 'personal' : 'hakora';
  $('#fdiv').hidden = ing || !!F.modo;
  if (!F.div) $('#fdiv').innerHTML = `<button class="link" data-a="dividir">Una parte es de ${NOM[o]}</button>`;
  else if (!$('#dm') || $('#dm').dataset.o !== o) $('#fdiv').innerHTML = `<div class="aviso ${o === 'hakora' ? 'hak' : ''}"><label class="rot" for="dm">¿Cuánto es de ${NOM[o]}?</label><input class="txt" id="dm" data-o="${o}" inputmode="decimal" value="${esc(F.div.m)}" placeholder="$"><label class="rot" for="dc" style="margin-top:12px">Categoría en ${NOM[o]}</label><select id="dc"><option value="">Elegí</option>${D.cfg[o].filter(x => !x.h && !x.noGasto).map(x => `<optgroup label="${esc(x.n)}">${x.subs.filter(s => !s.h).map(s => `<option value="${x.id}|${s.id}" ${F.div.p === x.id + '|' + s.id ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</optgroup>`).join('')}</select><p class="sua" id="dr" style="margin-top:10px"></p><button class="link" data-a="nodividir">No dividir</button></div>`;
  $('#faviso').innerHTML = ''; resto(); borrador();
}
function resto() { if ($('#dr')) { const t = numero(F.m), p = numero(F.div?.m); $('#dr').textContent = t && p && p < t ? `Quedan ${plata(Math.round((t - p) * 100) / 100)} en ${NOM[F.s]}` : '' } }
const borrador = () => { if (F && !F.modo) Guardado.borrador({ ...F, dia: hoy() }) };
function sugiere() { if (!F.auto) return; const r = adivina(grupoDe(F), F.d); if (r) { F.c = r.c; F.sc = r.sc } }
function aviso(h) { $('#faviso').innerHTML = `<div class="aviso" role="alert">${h}</div>` }
let ocupado = false;
function guardarF(igual) {
  if (ocupado) return;
  const g = grupoDe(F), total = numero(F.m), c = cat(g, F.c), sub = c?.subs.find(s => s.id === F.sc);
  if (!total) return aviso('Falta el importe.');
  if (!c) return aviso('Falta elegir la categoría.');
  if (c.subs.length && !sub) return aviso(`Falta elegir la subcategoría de ${esc(c.n)}.`);
  if (!F.mp && F.modo !== 'editar') return aviso('Falta elegir Efectivo o Mercado Pago.');
  if (!F.f || F.f > hoy()) return aviso('Revisá la fecha: no puede ser futura.');
  const base = { t: F.t, s: F.t === 'ingreso' ? 'personal' : F.s, f: F.f, d: F.d.trim(), mp: F.mp };
  const arma = (s, m, cc, ss) => ({ ...base, s, m, c: cc.id, cn: cc.n, sc: ss?.id || '', scn: ss?.n || '', ah: !!cc.noGasto });
  const nuevos = [];
  if (F.div) {
    const p = numero(F.div.m), o = F.s === 'hakora' ? 'personal' : 'hakora', [ci, si] = (F.div.p || '').split('|'), dc = cat(o, ci);
    if (!p || p >= total) return aviso(`La parte de ${NOM[o]} tiene que ser mayor a cero y menor al total.`);
    if (!dc) return aviso(`Falta la categoría de ${NOM[o]}.`);
    nuevos.push(arma(F.s, Math.round((total - p) * 100) / 100, c, sub), arma(o, p, dc, dc.subs.find(s => s.id === si)));
  } else nuevos.push(arma(base.s, total, c, sub));
  const igualA = n => D.movs.find(m => m.id !== F.id && m.t === n.t && m.s === n.s && m.f === n.f && m.m === n.m && (m.c === n.c || plano(m.d) === plano(n.d)));
  const rep = !igual && nuevos.map(igualA).find(Boolean);
  if (rep) return aviso(`<b>Ya hay uno igual:</b> ${esc(rep.d || nombres(rep).join(' · '))}, ${plata(rep.m)}, ${lindo(rep.f)}.<div class="fila"><button class="link" data-a="igual">Guardar igual</button><button class="link" data-a="cerrar">Descartar</button></div>`);
  ocupado = true; setTimeout(() => ocupado = false, 500);
  if (F.modo === 'editar') { const i = D.movs.findIndex(m => m.id === F.id), v = D.movs[i]; if (!v) { cerrar(); return toast('Ese movimiento ya se había eliminado') } D.movs[i] = { ...v, ...nuevos[0], ed: Date.now() }; guardar(); cerrar(); return toast('Cambios guardados', () => { D.movs[D.movs.findIndex(m => m.id === v.id)] = v }) }
  const ids = nuevos.map((n, i) => { n.id = nuevoId() + i; n.cr = Date.now() + i; D.movs.push(n); return n.id });
  mes = F.f.slice(0, 7); guardar(); const txt = `Guardado: ${plata(total)}`; cerrar(); toast(txt, () => { D.movs = D.movs.filter(m => !ids.includes(m.id)) });
}
let tt; let deshace;
function toast(txt, des) { clearTimeout(tt); deshace = des; $('#toast').innerHTML = `<span>${esc(txt)}</span>${des ? '<button data-a="deshacer">Deshacer</button>' : ''}`; $('#toast').hidden = false; tt = setTimeout(() => $('#toast').hidden = true, 6000) }

/* ---------- acciones ---------- */
const A = {
  nuevo() { const b = Guardado.borrador(); if (b && b.dia === hoy() && (b.m || b.d)) { abrir(b); toast('Recuperé lo que estabas cargando') } else abrir({ s: sec }) },
  cerrar, ir(b) { vista = b.dataset.v; pinta(); scrollTo(0, 0) }, mes(b) { mes = corre(mes, +b.dataset.n); filtro.c = ''; pinta() },
  versec(b) { vista = 'movimientos'; filtro = { q: '', s: b.dataset.s, c: b.dataset.n || '' }; pinta(); scrollTo(0, 0) }, vsec(b) { sec = b.dataset.s; pinta() }, ingreso() { abrir({ t: 'ingreso' }) }, fsec(b) { filtro.s = b.dataset.s; pinta() },
  editar(b) { abrir({ ...D.movs.find(m => m.id === b.dataset.id) }, 'editar') },
  duplicar() { const { id, cr, ed, modo, ...m } = F; abrir({ ...m, f: hoy() }, 'duplicar'); $('#ftit').textContent = 'Duplicar: revisá y guardá' },
  borrar() { const v = D.movs.find(m => m.id === F.id); D.movs = D.movs.filter(m => m !== v); guardar(); cerrar(); toast('Eliminado', () => D.movs.push(v)) },
  deshacer() { deshace?.(); guardar(); $('#toast').hidden = true; pinta() },
  sec(b) { if (F.s === b.dataset.s) return; F.s = b.dataset.s; F.c = F.sc = ''; F.auto = true; F.todas = false; F.div = null; sugiere(); ficha() },
  tipo() { F.t = F.t === 'gasto' ? 'ingreso' : 'gasto'; F.c = F.sc = ''; F.auto = true; F.div = null; sugiere(); ficha() },
  cat(b) { F.auto = false; F.c = b.dataset.c; const s = cat(grupoDe(F), F.c).subs.filter(x => !x.h); F.sc = s.length === 1 ? s[0].id : ''; ficha() },
  sub(b) { F.auto = false; F.sc = b.dataset.s; ficha() }, par(b) { F.auto = false; F.c = b.dataset.c; F.sc = b.dataset.s; ficha() },
  todas() { F.todas = true; ficha() }, mp(b) { F.mp = b.textContent; ficha() }, fec(b) { F.f = hoy(+b.dataset.n); ficha() },
  dividir() { F.div = { m: '', p: '' }; ficha(); $('#dm').focus() }, nodividir() { F.div = null; ficha() },
  leer() {
    const v = $('#libre').value; if (!v.trim()) return; const r = interpreta(v);
    F.t = r.t; if (r.s) F.s = r.s; F.f = r.f; if (r.mp) F.mp = r.mp; if (r.m) F.m = enTexto(r.m); F.d = r.d; F.c = F.sc = ''; F.auto = true; F.div = null; sugiere();
    $('#monto').value = F.m; $('#desc').value = F.d; ficha(); $('#libre').blur();
    const n = cat(grupoDe(F), F.c);
    aviso(n && F.m && F.mp ? 'Revisá los datos y tocá Guardar.' : 'Completé lo que entendí. Falta: ' + [!F.m && 'el importe', !n && 'la categoría', !F.mp && 'el medio de pago'].filter(Boolean).join(', ') + '.'); $('#monto').scrollIntoView({ block: 'center' });
  },
  guardar() { guardarF(false) }, igual() { guardarF(true) },
  ocultar(b) { const c = cat(b.dataset.g, b.dataset.c), x = b.dataset.s ? c.subs.find(s => s.id === b.dataset.s) : c; x.h = !x.h; guardar(); pinta() },
  borcat(b) {
    const { g, c, s } = b.dataset, l = D.cfg[g], antes = structuredClone(l), k = cat(g, c);
    for (const m of D.movs) if (grupoDe(m) === g && m.c === c && (!s || m.sc === s)) [m.cn, m.scn] = [k.n, k.subs.find(x => x.id === m.sc)?.n || ''];
    if (s) k.subs = k.subs.filter(x => x.id !== s); else D.cfg[g] = l.filter(x => x.id !== c);
    guardar(); pinta(); toast('Eliminada. Tus gastos la conservan', () => D.cfg[g] = antes);
  },
  addcat(b) { const n = { id: b.dataset.g[0] + '-' + nuevoId(), n: 'Nueva categoría', subs: [] }; D.cfg[b.dataset.g].push(n); abiertas.add(n.id); guardar(); pinta(); enfoca(n.id, '') },
  addsub(b) { const n = { id: b.dataset.c + '.' + nuevoId(), n: 'Nueva subcategoría', t: 'V' }; cat(b.dataset.g, b.dataset.c).subs.push(n); guardar(); pinta(); enfoca(b.dataset.c, n.id) }
};
const enfoca = (c, s) => { const e = [...document.querySelectorAll('[data-ren]')].find(x => x.dataset.c === c && x.dataset.s === s); e?.focus(); e?.select() };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b) });
document.addEventListener('toggle', e => { const k = e.target.dataset?.k; if (k) e.target.open ? abiertas.add(k) : abiertas.delete(k) }, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'libre') A.leer(); if (e.key === 'Escape' && F) cerrar() });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'monto' || t.id === 'dm') {
    const desdeFin = t.value.length - t.selectionStart;
    let v = t.value; if (/\.$/.test(v) && e.data === '.') v = v.slice(0, -1) + ',';       // teclado con punto en vez de coma
    v = v.replace(/[^\d,]/g, ''); let [a, ...r] = v.split(','); a = a.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    t.value = a + (r.length ? ',' + r.join('').slice(0, 2) : ''); const p = Math.max(0, t.value.length - desdeFin); t.setSelectionRange(p, p);
    if (t.id === 'monto') F.m = t.value; else F.div.m = t.value; resto(); borrador();
  } else if (t.id === 'desc') { F.d = t.value; sugiere(); ficha() }
  else if (t.id === 'fecha') { if (t.value) { F.f = t.value; borrador() } }
  else if (t.id === 'buscar') { filtro.q = t.value; $('#res').innerHTML = resultados() }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'dc') { F.div.p = t.value; borrador() } else if (t.id === 'fcat') { filtro.c = t.value; $('#res').innerHTML = resultados() }
  else if (t.id === 'fecha') ficha();
  else if ('ren' in t.dataset) { const { g, c, s } = t.dataset, k = cat(g, c), x = s ? k.subs.find(y => y.id === s) : k, v = t.value.trim(); if (v) x.n = v; else t.value = x.n; guardar(); pinta() }
});
pinta();
