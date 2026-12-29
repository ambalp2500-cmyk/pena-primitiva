/* Conecta la aplicación con Firebase. Ofrece a index.html la misma interfaz de datos que usa en claude.ai. */
{
  const conf = window.PENA_FIREBASE;
  window.PENA_SIN_ACCESO = '<div class="aviso"><b>Falta el enlace de la peña.</b><p>Abre el enlace completo que te ha enviado el administrador. Si lo eres tú, entra con el botón de abajo.</p></div>';
  firebase.initializeApp(conf);
  const auth = firebase.auth(), fs = firebase.firestore();
  if (conf.emulador) { auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true}); fs.useEmulator('127.0.0.1',8080); }

  /* Firestore no admite listas dentro de listas: las apuestas de un boleto se guardan como [{n:[…]}]. */
  const guardar = d => d.apuestas ? {...d, apuestas:d.apuestas.map(n => ({n}))} : d;
  const leer = d => d?.apuestas ? {...d, apuestas:d.apuestas.map(a => a.n)} : d;
  const recuerda = g => { try { localStorage.setItem('pena',g); } catch {} };
  const recordado = () => { try { return localStorage.getItem('pena'); } catch { return null; } };
  const codigo = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
  const valido = g => /^[a-z0-9]{20,40}$/.test(g||'') ? g : null;
  let grupo = valido(new URLSearchParams(location.search).get('g'));

  /* Resultados que publica la comprobación automática (resultados.json). Los puestos a mano mandan. */
  let auto = {ultima:null, nota:'', resultados:{}}; const oyentes = new Set();
  async function traeAuto() {
    try { const r = await fetch('resultados.json?'+Math.floor(Date.now()/6e5)); if (r.ok) { auto = await r.json(); oyentes.forEach(f => f()); } } catch {}
  }
  setInterval(traeAuto, 6e5);

  const sesion = new Promise(r => { const u = auth.onAuthStateChanged(x => { u(); r(x); }); });
  const listo = (async () => {
    await traeAuto();
    const u = await sesion; let dueño = false;
    if (u) try {
      const ref = fs.doc('admin/grupo'), s = await ref.get(); dueño = true;
      if (s.exists) grupo = s.data().codigo; else { grupo = grupo || codigo(); await ref.set({codigo:grupo}); }
    } catch (e) { dueño = false; }
    grupo = grupo || valido(recordado());
    if (grupo) recuerda(grupo);
    pie(u, dueño);
    return {dueño};
  })();

  const db = {
    doc: p => ({ set:d => fs.doc('grupos/'+grupo+'/'+p).set(guardar(d)), delete:() => fs.doc('grupos/'+grupo+'/'+p).delete() }),
    collection: c => { const col = fs.collection('grupos/'+grupo+'/'+c); return {
      doc: id => id ? col.doc(id) : col.doc(),
      onSnapshot(ok, mal) {
        let ult = null;
        const emite = () => { if (!ult) return;
          const m = new Map();
          if (c==='resultados') Object.entries(auto.resultados||{}).forEach(([f,r]) => m.set(f,r));
          if (c==='config' && auto.ultima) m.set('auto',{ultima:auto.ultima,nota:auto.nota||''});
          ult.docs.forEach(d => m.set(d.id, leer(d.data())));
          ok({docs:[...m].map(([id,d]) => ({id,data:()=>d})), empty:!m.size, metadata:{fromCache:ult.metadata.fromCache}});
        };
        if (c==='resultados'||c==='config') oyentes.add(emite);
        return col.onSnapshot({includeMetadataChanges:true}, s => { ult = s; emite(); }, mal);
      } }; }
  };
  window.claude = { use: async n => { const {dueño} = await listo; return n==='db' ? (grupo?db:null) : n==='user' ? {isOwner:async()=>dueño} : null; } };

  function pie(u, dueño) {
    const f = document.createElement('footer'); f.className = 'in'; f.style.paddingBottom = '40px';
    const b = (t,fn) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = t; e.addEventListener('click',fn); return e; };
    const caja = document.createElement('div'); caja.className = 'acc'; const nota = document.createElement('p'); nota.className = 'nota'; nota.setAttribute('role','status');
    if (dueño) {
      const enlace = location.origin+location.pathname+'?g='+grupo;
      caja.append(b('Copiar enlace para los amigos', async () => { try { await navigator.clipboard.writeText(enlace); nota.textContent = 'Enlace copiado. Quien lo tenga puede ver las cuentas.'; } catch { nota.textContent = enlace; } }));
    }
    if (u) {
      caja.append(b('Cerrar sesión', async () => { await auth.signOut(); location.reload(); }));
      if (!dueño) nota.textContent = 'Esta cuenta de Google no es la del administrador.';
    } else caja.append(b('Entrar como administrador', async () => {
      try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); location.reload(); }
      catch (e) { nota.textContent = 'No se ha podido entrar ('+e.code+').'; }
    }));
    f.append(caja,nota); document.body.append(f);
  }
}
