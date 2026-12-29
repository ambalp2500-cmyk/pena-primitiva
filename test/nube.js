// Se ejecuta con los simuladores de Firebase (ver README).
const {chromium}=require('playwright-core'),fs=require('fs'),http=require('http'),path=require('path');
const root=path.join(__dirname,'../docs');
const cfg="window.PENA_FIREBASE={apiKey:'demo',authDomain:'demo-pena.firebaseapp.com',projectId:'demo-pena',emulador:true};";
const res={ultima:'2026-12-25T10:43:00+01:00',nota:'',resultados:{'2026-12-10':{numeros:[2,11,16,27,45,48],complementario:21,reintegro:2,premios:{5:800},fuente:'auto'}}};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0],f=u==='/'?'/index.html':u;r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.json')?'application/json':'text/html');
 if(f==='/config.js')return r.end(cfg);if(f==='/resultados.json')return r.end(JSON.stringify(res));try{r.end(fs.readFileSync(root+f))}catch{r.statusCode=404;r.end()}}).listen(8124);
let mal=0;const t=(c,l)=>{console.log(c?'ok   ':'FALLO',l);if(!c)mal++};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-proxy-server']});
 const errs=[],abre=async q=>{const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.route(/fonts\.googleapis/,r=>r.abort());await p.goto('http://127.0.0.1:8124/'+q);return p};
 const entra=async(p,mail,ver=true)=>{await p.evaluate(async([m,v])=>{await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:m.replace(/\W/g,''),email:m,email_verified:v})))},[mail,ver]);await p.reload();await p.waitForFunction(()=>firebase.auth().currentUser)};
 const ve=(p,s)=>p.waitForFunction(x=>document.body.innerText.includes(x),s,{timeout:8000}).then(()=>true,()=>false);
 const a=await abre('');t(await ve(a,'Falta l’enllaç de la penya'),'sin enlace no se ve nada');
 await entra(a,'jefe@example.com');t(await ve(a,'Tot a punt per començar'),'el administrador entra y empieza vacío');
 const g=await a.evaluate(()=>localStorage.getItem('pena'));t(/^[a-z0-9]{24}$/.test(g),'código largo creado');
 const am=await abre('?g='+g);t(await ve(am,'L’administrador encara no hi ha posat les dades'),'el amigo abre el enlace sin cuenta');
 await a.click('text=Posa la quota');await a.fill('#f-importe','5');await a.fill('#f-desde','2026-12-07');await a.check('#f-d-4');await a.click('#ok');
 await a.click('nav >> text=Ajustos');for(const n of['Ana','Luis']){await a.click('text=Afegeix un membre');await a.fill('#f-nombre',n);await a.click('#ok');await ve(a,n)}
 await a.click('text=Afegeix números');for(const[i,n]of[2,11,16,30,38,44].entries())await a.fill('#f-n'+i,''+n);await a.click('#ok');
 t(await ve(am,'Luis')&&await ve(am,'Deu'),'el amigo ve los socios sin recargar');
 const w=await a.evaluate(async g=>{try{await firebase.firestore().doc('grupos/'+g+'/boletos/b1').set({apuestas:[{n:[2,11,16,30,38,44]}],sorteos:['2026-12-10'],reintegro:2,comprado:'2026-12-09'});return 1}catch(e){return e.code}},g);
 await am.click('nav >> text=Butlletes');t(w===1&&await ve(am,'Total: 9,00 €')&&await ve(am,'Última comprovació'),'premio calculado con el resultado automático');
 await a.click('nav >> text=Butlletes');await a.click('button.p:has-text("Afegeix una butlleta")');await a.click('#ok');await a.waitForTimeout(500);t(!await a.evaluate(()=>document.getElementById('dlg').open),'guardar un boleto desde el formulario');
 await am.evaluate(()=>0);t(!/Apunta|Ajustos|Edita/.test(await am.innerText('body')),'el amigo no tiene botones de edición');
 const intenta=(p,g,f)=>p.evaluate(async([g,f])=>{const d=firebase.firestore();try{const r=await({leer:()=>d.collection('grupos/'+g+'/socios').get({source:'server'}),escribir:()=>d.doc('grupos/'+g+'/socios/x').set({nombre:'x'}),borrar:()=>d.doc('grupos/'+g+'/config/grupo').delete(),listar:()=>d.collection('grupos').get({source:'server'}),grupal:()=>d.collectionGroup('socios').get({source:'server'}),admin:()=>d.doc('admin/penas').get({source:'server'})})[f]();return'PASA'}catch(e){return e.code}},[g,f]);
 for(const f of['escribir','borrar','listar','grupal','admin'])t(await intenta(am,g,f)==='permission-denied','amigo no puede '+f);
 t(await intenta(am,g,'leer')==='PASA','amigo puede leer');t(await intenta(am,'corto','leer')==='permission-denied','código corto rechazado');
 const x=await abre('?g='+g);await entra(x,'otro@example.com');t(await intenta(x,g,'escribir')==='permission-denied','otra cuenta de Google no puede escribir');
 const y=await abre('?g='+g);await entra(y,'jefe@example.com',false);const v=await y.evaluate(async()=>(await firebase.auth().currentUser.getIdTokenResult()).claims.email_verified);console.log('     email_verified del simulador:',v);if(v===false)t(await intenta(y,g,'escribir')==='permission-denied','correo sin verificar no puede escribir');
 /* segunda peña, separada de la primera */
 await a.click('text=Crea una altra penya');t(await ve(a,'Tot a punt per començar'),'segunda peña vacía');
 const g2=await a.evaluate(()=>localStorage.getItem('pena'));t(g2!==g&&/^[a-z0-9]{24}$/.test(g2),'con otro código');
 await a.click('text=Posa la quota');await a.fill('#f-nombre','Penya dos');await a.fill('#f-importe','3');await a.check('#f-d-1');await a.click('#ok');await a.click('nav >> text=Ajustos');await a.click('text=Afegeix un membre');await a.fill('#f-nombre','Marta');await a.click('#ok');await ve(a,'Marta');
 const am2=await abre('?g='+g2);t(await ve(am2,'Marta')&&!/Luis|Ana/.test(await am2.innerText('body')),'la segunda peña solo ve lo suyo');
 await am2.goto('http://127.0.0.1:8124/');t(await ve(am2,'Marta'),'el móvil recuerda su peña');
 t(!/Penya dos|Marta/.test(await am.innerText('body')),'la primera no ve nada de la segunda');t(!await am.$('#penya')&&!await am2.$('#penya'),'los miembros no ven el selector');
 t(await a.$$eval('#penya option',l=>l.length)===2,'el administrador ve las dos');await a.selectOption('#penya',g);t(await ve(a,'Luis'),'cambiar de peña');
 await a.screenshot({path:'/tmp/n.png',fullPage:true});
 t(!errs.length,'sin errores de página '+errs.join('|'));await b.close();srv.close();process.exit(mal?1:0)})().catch(e=>{console.error(e);process.exit(1)});
