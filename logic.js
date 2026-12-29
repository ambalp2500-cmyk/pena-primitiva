/* Cálculos de la peña. Importes siempre en céntimos; fechas "AAAA-MM-DD". */
const PRECIO = 100, PREMIO_5 = 800;
const NOMBRE_CAT = {E:'Especial (6 i reintegrament)',1:'1a (6 encerts)',2:'2a (5 i complementari)',3:'3a (5 encerts)',4:'4a (4 encerts)',5:'5a (3 encerts)'};
const aFecha = s => { const [a,m,d] = s.split('-').map(Number); return new Date(a, m-1, d); };
const aTexto = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const masDias = (s,n) => { const d = aFecha(s); d.setDate(d.getDate()+n); return aTexto(d); };
const masMeses = (s,n) => { const [a,m,d] = s.split('-').map(Number); const fin = new Date(a, m-1+n+1, 0).getDate(); return aTexto(new Date(a, m-1+n, Math.min(d,fin))); };
const suma = l => l.reduce((a,b) => a+b, 0);

/* Cuotas vencidas hasta hoy. Cada tramo de cuota vale hasta que empieza el siguiente. */
function vencidas(cuotas, hoy) {
  const t = [...(cuotas||[])].sort((a,b) => a.desde < b.desde ? -1 : 1), out = [];
  t.forEach((c,i) => {
    const fin = t[i+1]?.desde;
    for (let k = 0; k < 2000; k++) {
      const f = c.frecuencia === 'mensual' ? masMeses(c.desde,k) : masDias(c.desde,7*k);
      if (f > hoy || (fin && f >= fin)) break;
      out.push({fecha:f, importe:c.importe});
    }
  });
  return out;
}
function cuotaActual(cuotas, hoy) {
  const t = [...(cuotas||[])].sort((a,b) => a.desde < b.desde ? -1 : 1);
  return t.filter(c => c.desde <= hoy).pop() || t[0] || null;
}
/* Reparte un total en n partes sin perder céntimos. */
function parte(total, n, i) {
  if (!n) return 0;
  const s = Math.sign(total), t = Math.abs(total), base = Math.floor(t/n);
  return s*(base + (i < t - base*n ? 1 : 0)) || 0;
}
function comprobar(numeros, reintegroBoleto, r) {
  const aciertos = numeros.filter(n => r.numeros.includes(n));
  const re = reintegroBoleto !== null && reintegroBoleto !== undefined && reintegroBoleto === r.reintegro;
  const a = aciertos.length;
  const cat = a === 6 ? (re ? 'E' : '1') : a === 5 ? (numeros.includes(r.complementario) ? '2' : '3') : a === 4 ? '4' : a === 3 ? '5' : null;
  const importe = !cat ? 0 : r.premios?.[cat] ?? (cat === '5' ? PREMIO_5 : null);
  return {aciertos, cat, importe};
}
/* Resultado de un boleto en cada sorteo. pendiente: hay premio pero falta su importe. */
function premiosBoleto(b, resultados) {
  return b.sorteos.map(f => {
    const r = resultados[f];
    if (!r) return {fecha:f, r:null, lineas:[], reintegro:0, total:0, pendiente:false};
    const lineas = b.apuestas.map(n => ({numeros:n, ...comprobar(n, b.reintegro, r)}));
    const reintegro = b.reintegro != null && b.reintegro === r.reintegro ? b.apuestas.length*PRECIO : 0;
    return {fecha:f, r, lineas, reintegro, total:reintegro+suma(lineas.map(l => l.importe||0)), pendiente:lineas.some(l => l.importe === null)};
  });
}
const costeBoleto = b => b.apuestas.length*b.sorteos.length*PRECIO;

function cuentas({config, socios, movimientos, boletos, resultados}, hoy) {
  const L = [];
  if (config.saldoInicial) L.push({id:'inicial', auto:true, tipo:'inicial', fecha:config.inicio||'0000-00-00', concepto:'Saldo inicial del pot', importe:config.saldoInicial});
  boletos.forEach(b => {
    L.push({id:'b-'+b.id, auto:true, tipo:'apuesta', fecha:b.comprado, concepto:`Butlleta: ${b.apuestas.length} ${b.apuestas.length===1?'aposta':'apostes'} en ${b.sorteos.length} ${b.sorteos.length===1?'sorteig':'sortejos'}`, importe:-costeBoleto(b)});
    premiosBoleto(b, resultados).forEach(p => {
      if (p.total) L.push({id:'p-'+b.id+p.fecha, auto:true, tipo:'premio', fecha:p.fecha, concepto:p.total===p.reintegro?'Reintegrament':'Premi del sorteig', importe:p.total});
    });
  });
  movimientos.forEach(m => L.push({...m, importe:(m.tipo==='gasto'||m.tipo==='reparto') ? -m.importe : m.importe}));
  const orden = {inicial:0, aportacion:1, premio:2, apuesta:3, gasto:4, reparto:5};
  L.sort((a,b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (orden[a.tipo]-orden[b.tipo]) || (a.id < b.id ? -1 : 1));
  let saldo = 0; L.forEach(m => { saldo += m.importe; m.saldo = saldo; });
  const tot = t => suma(L.filter(m => m.tipo === t).map(m => m.importe));
  const T = {inicial:tot('inicial'), aportaciones:tot('aportacion'), premios:tot('premio'), apuestas:-tot('apuesta'), gastos:-tot('gasto'), repartos:-tot('reparto'), saldo};
  const debido = suma(vencidas(config.cuotas, hoy).map(v => v.importe)), n = socios.length;
  const personas = socios.map((s,i) => {
    const pagado = suma(L.filter(m => m.tipo==='aportacion' && m.socio===s.id).map(m => m.importe));
    const p = {...s, debido, pagado, debe:debido-pagado, inicial:parte(T.inicial,n,i), apuestas:parte(T.apuestas,n,i), gastos:parte(T.gastos,n,i), premios:parte(T.premios,n,i), repartos:parte(T.repartos,n,i)};
    p.parte = p.pagado+p.inicial+p.premios-p.apuestas-p.gastos-p.repartos;
    return p;
  });
  return {lista:L, totales:T, personas};
}
/* Próximas fechas de sorteo (0 domingo … 6 sábado). */
function proximos(dias, desde, cuantos) {
  const out = []; let f = desde;
  for (let i = 0; i < 60 && out.length < cuantos; i++, f = masDias(f,1)) if (dias.includes(aFecha(f).getDay())) out.push(f);
  return out;
}
/* "12,50" o "1.250" a céntimos; null si no es un importe. */
function aCentimos(t) {
  t = String(t).trim().replace(/\s|€/g,'');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g,'');
  t = t.replace(',','.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(parseFloat(t)*100) : null;
}
