const fs=require('fs'),assert=require('assert'),test=require('node:test');
const L=new Function(fs.readFileSync(__dirname+'/../logic.js','utf8')+';return {vencidas,parte,comprobar,premiosBoleto,cuentas,proximos,aCentimos,masMeses,cuotaActual}')();
const r={numeros:[2,11,16,27,45,48],complementario:21,reintegro:2,premios:{E:0,1:0,2:5000000,3:200000,4:6000,5:800}};
test('categorías',()=>{const c=(n,re=9)=>L.comprobar(n,re,r).cat;
 assert.equal(c([2,11,16,27,45,48]),'1');assert.equal(c([2,11,16,27,45,48],2),'E');
 assert.equal(c([2,11,16,27,45,21]),'2');assert.equal(c([2,11,16,27,45,1]),'3');
 assert.equal(c([2,11,16,27,21,1]),'4');assert.equal(c([2,11,16,1,3,4]),'5');assert.equal(c([2,11,21,1,3,4]),null)});
test('reintegro devuelve lo jugado en ese sorteo; 0 es un reintegro válido',()=>{
 const b={apuestas:[[1,3,4,5,6,7],[2,11,16,1,3,4]],sorteos:['2026-12-10','2026-12-12'],reintegro:2};
 const p=L.premiosBoleto(b,{'2026-12-10':r});assert.equal(p[0].total,200+800);assert.equal(p[1].r,null);
 assert.equal(L.premiosBoleto({...b,reintegro:0},{'2026-12-10':{...r,reintegro:0}})[0].reintegro,200);
 assert.equal(L.premiosBoleto({...b,reintegro:null},{'2026-12-10':r})[0].reintegro,0)});
test('importe pendiente si falta el escrutinio',()=>{
 const p=L.premiosBoleto({apuestas:[[2,11,16,27,1,3]],sorteos:['x'],reintegro:null},{x:{...r,premios:null}});assert.equal(p[0].pendiente,true)});
test('cuotas con cambio de importe y mensual',()=>{
 const v=L.vencidas([{desde:'2026-12-07',importe:500,frecuencia:'semanal'},{desde:'2026-12-21',importe:600,frecuencia:'semanal'}],'2026-12-28');
 assert.deepEqual(v.map(x=>x.importe),[500,500,600,600]);
 assert.equal(L.masMeses('2026-01-31',1),'2026-02-28');
 assert.equal(L.vencidas([{desde:'2027-01-04',importe:500,frecuencia:'semanal'}],'2026-12-28').length,0)});
test('las partes suman el total y el bote cuadra',()=>{
 for(const t of [0,1,803,-799,10001])assert.equal([0,1,2,3].reduce((a,i)=>a+L.parte(t,4,i),0),t);
 const d={config:{cuotas:[{desde:'2026-12-07',importe:500,frecuencia:'semanal'}],saldoInicial:333},socios:['a','b','c','d'].map(id=>({id})),
 movimientos:[{id:'1',tipo:'aportacion',socio:'a',importe:2000,fecha:'2026-12-07'},{id:'2',tipo:'aportacion',socio:'b',importe:1500,fecha:'2026-12-07'},{id:'3',tipo:'gasto',importe:777,fecha:'2026-12-12'}],
 boletos:[{id:'x',comprado:'2026-12-07',apuestas:[[2,11,16,1,3,4]],sorteos:['2026-12-10'],reintegro:2}],resultados:{'2026-12-10':r}};
 const c=L.cuentas(d,'2026-12-28');assert.equal(c.totales.saldo,333+3500-777-100+900);
 assert.equal(c.personas.reduce((a,p)=>a+p.parte,0),c.totales.saldo);assert.deepEqual(c.personas.map(p=>p.debe),[0,500,2000,2000])});
test('fechas e importes',()=>{assert.deepEqual(L.proximos([1,4,6],'2026-12-28',3),['2026-12-28','2026-12-31','2027-01-02']);
 assert.equal(L.aCentimos('12,5'),1250);assert.equal(L.aCentimos('1.250'),125000);assert.equal(L.aCentimos('1.250,30'),125030);assert.equal(L.aCentimos('-3'),null);assert.equal(L.aCentimos('x'),null)});
