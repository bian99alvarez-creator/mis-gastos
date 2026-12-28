// Categorías tomadas de los dos Excel. "-" adelante = sin uso en 2026: queda oculta, no borrada.
// Letra final de cada subcategoría: F fijo, V variable, X extraordinario.
const BASE = {
  personal: {
    'Supermercado': 'Almacén/V|Verdulería/V|Carnicería y pescadería/V|Dietética/V|-Delivery/V|Artículos de limpieza/V',
    'Servicios': 'Expensas/F|Luz/F|-Agua/F|Internet/F|-Cable/F|-Celular/F|-Otros/F',
    'Vivienda': 'Muebles/X|Decoración/X|Electrodomésticos/X|Reparaciones/X|Otros/V',
    'Gata': 'Veterinaria/V|Alimento y piedritas/V|Otros/V',
    'Transporte': 'Combustible/V|Cochera y estacionamiento/V|Mantenimiento auto/V|Uber/taxi/V|-Otros/V',
    'Salud': '-Obra social/F|Farmacia/V|Psicóloga/F|Terapias y masajes/V|Otros/V',
    'Actividad física': 'Gimnasio/F|Pilates/F|Boxeo/Kick/V|Fútbol/V|Pádel/V|-Equipamiento y otros/V',
    'Ocio': 'Salidas y comidas afuera/V|Wakeboard/V|Regalos/V|Talleres/V|Otros/V',
    'Viajes': 'Pasajes y traslados/X|Alojamiento/X|Viaje completo/otros/X',
    'Cuidado personal': 'Ropa y calzado/V|Accesorios/V|-Higiene y estética/V|-Otros/V',
    '-Formación': 'Cursos/V|Libros/V|Posgrados/X|Tecnología/V|Otros/V',
    '-Nutrición': 'Redes sociales/V|Consultorio/F|Inversiones nutrición/V|Material/V|Otros/V',
    'Ahorro': 'Compra de dólares/V|-Otras inversiones/V'
  },
  hakora: {
    'Alimentos': 'Dietetica/V|Verdulería/V|Carnicería/V|Supermercado/V|-Chino/V|Lacteos/V',
    '-Gastos fijos': 'Luz/F|Gas/F|Agua/F|Internet/F|Cable/F|Celular/F|Otros/F',
    'Packaging': 'Bandejas/V|Cajas/V|Bolsas/V|Embalaje/V|Empaquetar/V|-Otros/V',
    'Limpieza': 'Articulos de limpieza/V|-Trapos/V|-Contratacion/V|-Otros/V',
    'Transporte': 'Delivery/V|Combustible/V|-Garage/V|-Taxi/Bus/Tren/V|-Otros/V',
    'Cocina': '-Muebles/X|Electrodomésticos/X|-Reparaciones/X|-Utensilios/X|-Decoración/X|-Instalaciones/X|-Otros/X',
    'MKT': 'Publicidad/V|Contratacion servicios/V|-Folletos/V'
  },
  ingresos: { 'Sueldo Fleni': '', 'Consultorio': '', 'Otros ingresos': '' }
};
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function configInicial() {
  const out = {};
  for (const sec in BASE) out[sec] = Object.entries(BASE[sec]).map(([c, subs]) => {
    const h = c[0] === '-', n = h ? c.slice(1) : c, id = sec[0] + '-' + slug(n);
    return { id, n, h, noGasto: n === 'Ahorro', subs: subs ? subs.split('|').map(x => {
      const o = x[0] === '-', t = x.slice(-1), m = x.slice(o ? 1 : 0, -2);
      return { id: id + '.' + slug(m), n: m, t, h: o };
    }) : [] };
  });
  return out;
}
// Palabras que usás en tus detalles -> categoría|subcategoría
const PISTAS = {
  personal: [
    [/verdu/, 'Supermercado|Verdulería'], [/carnic|pollo|carne|pescad/, 'Supermercado|Carnicería y pescadería'], [/dieteti/, 'Supermercado|Dietética'],
    [/mopa|limpieza|detergente/, 'Supermercado|Artículos de limpieza'], [/expensa/, 'Servicios|Expensas'], [/edenor|\bluz\b/, 'Servicios|Luz'], [/internet|wifi/, 'Servicios|Internet'],
    [/piedrita|margarita|alimento/, 'Gata|Alimento y piedritas'], [/veterinari|vacuna/, 'Gata|Veterinaria'], [/\bgata\b/, 'Gata|Otros'],
    [/nafta|combustible/, 'Transporte|Combustible'], [/estacionam|cochera|garage|nido|parking/, 'Transporte|Cochera y estacionamiento'], [/uber|cabify|taxi/, 'Transporte|Uber/taxi'], [/\bauto\b|rueda/, 'Transporte|Mantenimiento auto'],
    [/farmacia|ibuprofeno|remedio|suplement|probiotic/, 'Salud|Farmacia'], [/psicolog|coun?s?cell|terapia\b/, 'Salud|Psicóloga'], [/osteop|masaj|homeop/, 'Salud|Terapias y masajes'],
    [/pilates/, 'Actividad física|Pilates'], [/box|kick/, 'Actividad física|Boxeo/Kick'], [/futbol/, 'Actividad física|Fútbol'], [/padd?el|paddle/, 'Actividad física|Pádel'], [/gimnasio|\bgym\b|bigg/, 'Actividad física|Gimnasio'],
    [/wake/, 'Ocio|Wakeboard'], [/regalo/, 'Ocio|Regalos'], [/taller/, 'Ocio|Talleres'], [/cena|salida|rabieta|cafe|cine|almuerzo|bolich|comer afuera|juntada|\bbar\b/, 'Ocio|Salidas y comidas afuera'],
    [/hotel|alojam|airbnb/, 'Viajes|Alojamiento'], [/pasaje|vuelo|avion/, 'Viajes|Pasajes y traslados'], [/viaje|vacacion/, 'Viajes|Viaje completo/otros'],
    [/ropa|remera|zapat|pantalon|campera/, 'Cuidado personal|Ropa y calzado'], [/bolso|anteojo|funda|cartera/, 'Cuidado personal|Accesorios'],
    [/dolar/, 'Ahorro|Compra de dólares'], [/mueble|mesa|silla/, 'Vivienda|Muebles'], [/decoraci|planta|cuadro/, 'Vivienda|Decoración'], [/arreglo|canilla|ferreteria/, 'Vivienda|Reparaciones'],
    [/super|\bdia\b|almacen|yogur|\bpan\b|chino/, 'Supermercado|Almacén']
  ],
  hakora: [
    [/verdu/, 'Alimentos|Verdulería'], [/carnic|bondiola|pollo|carne|salchicha/, 'Alimentos|Carnicería'], [/lacteo|queso|bufano|crema/, 'Alimentos|Lacteos'], [/dieteti|condiment|lenteja/, 'Alimentos|Dietetica'],
    [/bandeja|budinera/, 'Packaging|Bandejas'], [/bolsa/, 'Packaging|Bolsas'], [/caja/, 'Packaging|Cajas'], [/etiqueta/, 'Packaging|Embalaje'], [/pote/, 'Packaging|Empaquetar'],
    [/cabify|envio|entrega|delivery|uber/, 'Transporte|Delivery'], [/nafta|combustible/, 'Transporte|Combustible'],
    [/pagina|web|diseno/, 'MKT|Contratacion servicios'], [/publicidad|\bads\b|instagram/, 'MKT|Publicidad'], [/freezer|horno|heladera/, 'Cocina|Electrodomésticos'], [/mopa|limpieza/, 'Limpieza|Articulos de limpieza'],
    [/super|almacen|alimenticia|huevo|\bpan\b|mayonesa|\bdia\b|salsa|compras/, 'Alimentos|Supermercado']
  ],
  ingresos: [[/fleni|sueldo/, 'Sueldo Fleni'], [/consult|paciente|antropo/, 'Consultorio']]
};
