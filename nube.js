'use strict';
// Entrada, sincronización, Excel y copia de seguridad.
const puerta = h => { $('#puerta').innerHTML = h; $('#puerta').hidden = !h };
const errores = { 'auth/invalid-credential': 'El mail o la contraseña no coinciden.', 'auth/invalid-email': 'Revisá el mail.', 'auth/too-many-requests': 'Demasiados intentos. Esperá unos minutos.', 'auth/network-request-failed': 'No hay conexión.' };
const formEntrar = () => puerta(`<form id="fent"><h1>Mis gastos</h1><label for="mail">Mail</label><input class="txt" id="mail" type="email" autocomplete="username" required><label for="clave">Contraseña</label><input class="txt" id="clave" type="password" autocomplete="current-password" required><p id="ment" role="alert"></p><button class="gran">Entrar</button><button type="button" class="link" data-a="olvide">Olvidé mi contraseña</button></form>`);
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fent') return; e.preventDefault(); $('#ment').textContent = 'Entrando…';
  try { await Guardado.entrar($('#mail').value.trim(), $('#clave').value) } catch (x) { $('#ment').textContent = errores[x.code] || 'No se pudo entrar (' + x.code + ').' }
});
A.olvide = async () => { const m = $('#mail').value.trim(); if (!m) return $('#ment').textContent = 'Escribí tu mail primero.'; try { await Guardado.olvide(m); $('#ment').textContent = 'Si el mail es el de tu cuenta, te llega un enlace para cambiarla.' } catch (x) { $('#ment').textContent = errores[x.code] || 'No se pudo enviar.' } };
A.salir = () => Guardado.salir();
const barra = t => { $('#prueba').textContent = t; $('#prueba').hidden = !t };
addEventListener('offline', () => barra('Sin conexión. Podés cargar igual: se sincroniza cuando vuelva.'));
addEventListener('online', () => barra(''));

async function entrega(blob, nombre) {
  const f = new File([blob], nombre, { type: blob.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true } catch (e) { if (e.name === 'AbortError') return false } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
const guion = () => new Promise((ok, no) => { if (window.XLSX) return ok(); const s = document.createElement('script'); s.src = 'xlsx.js'; s.onload = ok; s.onerror = no; document.head.append(s) });
function libro(movs) {
  const wb = XLSX.utils.book_new(), l = [...movs].sort((a, b) => a.f.localeCompare(b.f) || a.cr - b.cr);
  const h = XLSX.utils.aoa_to_sheet([['Fecha', 'Tipo', 'Sección', 'Categoría', 'Subcategoría', 'Detalle', 'Importe', 'Medio de pago'], ...l.map(m => { const [c, s] = nombres(m), [a, b, d] = m.f.split('-').map(Number); return [{ t: 'n', v: Date.UTC(a, b - 1, d) / 864e5 + 25569, z: 'dd/mm/yyyy' }, m.t === 'ingreso' ? 'Ingreso' : esAhorro(m) ? 'Ahorro' : 'Gasto', m.t === 'ingreso' ? '' : NOM[m.s], c || '', s || '', m.d, { t: 'n', v: m.m, z: '#,##0.00' }, m.mp] })]);
  h['!cols'] = [12, 10, 11, 20, 26, 36, 15, 15].map(wch => ({ wch })); if (l.length) h['!autofilter'] = { ref: 'A1:H' + (l.length + 1) }; XLSX.utils.book_append_sheet(wb, h, 'Movimientos');
  const r = {}; for (const m of l) if (m.t === 'gasto' && !esAhorro(m)) { const [c, s] = nombres(m), k = [m.f.slice(0, 7), NOM[m.s], c, s || ''].join('\u0001'); r[k] = (r[k] || 0) + Math.round(m.m * 100) }
  const h2 = XLSX.utils.aoa_to_sheet([['Mes', 'Sección', 'Categoría', 'Subcategoría', 'Total'], ...Object.keys(r).sort().map(k => [...k.split('\u0001'), { t: 'n', v: r[k] / 100, z: '#,##0.00' }])]);
  h2['!cols'] = [10, 11, 20, 26, 15].map(wch => ({ wch })); XLSX.utils.book_append_sheet(wb, h2, 'Resumen por mes');
  return new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
A.excel = async b => { const ym = b.dataset.mes; try { await guion(); await entrega(libro(ym ? delMes(ym) : D.movs), ym ? `Gastos ${ym}.xlsx` : 'Gastos completo.xlsx') } catch { toast('No se pudo crear el Excel. Probá con conexión.') } };
A.copia = async () => { if (await entrega(new Blob([JSON.stringify({ app: 'mis-gastos', v: 1, fecha: hoy(), movs: D.movs, cfg: D.cfg })], { type: 'application/json' }), `Copia Mis gastos ${hoy()}.json`)) { try { localStorage.setItem('ultima-copia', hoy()) } catch {} } };
document.addEventListener('change', async e => {
  if (e.target.id !== 'resta') return;
  try {
    const x = JSON.parse(await e.target.files[0].text());
    const ok = x.app === 'mis-gastos' && Array.isArray(x.movs) && x.movs.every(m => m.id && /^\d{4}-\d\d-\d\d$/.test(m.f) && typeof m.m === 'number' && ['gasto', 'ingreso'].includes(m.t)) && ['personal', 'hakora', 'ingresos'].every(g => Array.isArray(x.cfg?.[g]));
    if (!ok) throw 0;
    const antes = structuredClone({ m: D.movs, c: D.cfg }), hay = new Set(D.movs.map(m => m.id)), faltan = x.movs.filter(m => !hay.has(m.id));
    D.movs.push(...faltan); for (const g in D.cfg) for (const c of x.cfg[g] || []) if (!cat(g, c.id)) D.cfg[g].push(c);
    guardar(); pinta(); toast(`Recuperé ${faltan.length} movimientos`, () => { D.movs = antes.m; D.cfg = antes.c });
  } catch { toast('Ese archivo no es una copia de esta app') }
  e.target.value = '';
});
function tusDatos() {
  return `<h1 style="font-size:28px">Tus datos</h1><p class="sua" style="margin-top:6px">Se guardan en tu cuenta y se ven en todos tus dispositivos.</p><div class="chips" style="margin:14px 0">
  <button data-a="excel" data-mes="${mes}">Excel de ${mesLindo(mes)}</button><button data-a="excel">Excel completo</button><button data-a="copia">Copia de seguridad</button></div>
  <label class="rot chico" for="resta">Recuperar desde una copia</label><input type="file" id="resta" accept=".json,application/json"><p><button class="link" data-a="salir">Cerrar sesión</button></p><div style="height:24px"></div>`;
}
let dibujado = false;
puerta('<p>Abriendo…</p>');
Guardado.iniciar({
  sesion(u) { if (!u) { if (F) cerrar(); D.movs = []; formEntrar() } else puerta('<p>Trayendo tus gastos…</p>') },
  datos(x) { const igual = canon([...D.movs].sort((a, b) => a.id < b.id ? -1 : 1)) === canon([...x.movs].sort((a, b) => a.id < b.id ? -1 : 1)) && canon(D.cfg) === canon(x.cfg); D.movs = x.movs; D.cfg = x.cfg; puerta(''); if (!igual || !dibujado) { dibujado = true; F ? ficha() : pinta() } },
  estado(s) { barra(!navigator.onLine ? 'Sin conexión. Podés cargar igual: se sincroniza cuando vuelva.' : '') },
  error(e) { console.error(e); toast(e.code === 'permission-denied' ? 'Tu cuenta no tiene permiso para guardar. Avisale a Claude.' : 'No se pudo guardar: ' + (e.code || e.message)) }
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
