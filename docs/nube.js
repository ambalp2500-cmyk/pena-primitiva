/* Conecta la aplicación con Firebase. Ofrece a index.html la misma interfaz de datos que usa en claude.ai. */
{
  const conf = window.PENA_FIREBASE;
  window.PENA_SIN_ACCESO = '<div class="aviso"><b>Falta l’enllaç de la penya.</b><p>Obre l’enllaç complet que t’ha enviat l’administrador. Si ho ets tu, entra amb el botó de sota.</p></div>';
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
  /* Cada peña tiene su código secreto. Solo el administrador puede leer la lista de peñas. */
  const lista = fs.doc('admin/penas'); let penas = [];
  const renombra = async nombre => { const p = penas.find(x => x.codigo===grupo); if (p && p.nombre!==nombre) { p.nombre = nombre; await lista.set({lista:penas}); pinta(); } };
  let pinta = () => {};
  const params = new URLSearchParams(location.search);
  let grupo = valido(params.get('g'));
  /* Vista previa: el administrador ve la peña tal como la ve un miembro, sin cerrar la sesión. */
  const previa = !!grupo && params.get('vista')==='membre';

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
    if (u && !previa) try {
      const s = await lista.get(); dueño = true; penas = s.exists ? s.data().lista : [];
      if (!penas.length) { penas = [{codigo:codigo(),nombre:''}]; await lista.set({lista:penas}); }
      const pide = grupo || recordado();
      grupo = (penas.find(p => p.codigo===pide) || penas[0]).codigo;
    } catch (e) { dueño = false; }
    grupo = grupo || valido(recordado());
    if (grupo) recuerda(grupo);
    pie(u, dueño);
    return {dueño};
  })();

  const db = {
    doc: p => { const r = fs.doc('grupos/'+grupo+'/'+p), conf = p==='config/grupo'; return {
      set: async d => { await r.set(guardar(d)); if (conf) await renombra(d.nombre); },
      delete: async () => { await r.delete(); if (conf) await renombra(''); } }; },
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
    const el = (t,o={},...h) => { const e = Object.assign(document.createElement(t),o); e.append(...h); return e; };
    const b = (t,fn) => { const e = el('button',{type:'button',textContent:t}); e.addEventListener('click',fn); return e; };
    const ve = g => { recuerda(g); location.href = location.pathname+'?g='+g; };
    const nota = el('p',{className:'nota'}); nota.setAttribute('role','status');
    const falla = () => { nota.textContent = 'No s’ha pogut desar. Comprova la connexió i torna-ho a provar.'; };
    const caja = el('div',{className:'acc'});
    if (previa) {
      const a = el('div',{className:'aviso',id:'previa'}, el('b',{textContent:'Així ho veuen els membres. '}), b('Torna a l’administració', () => ve(grupo)));
      document.querySelector('header').after(el('div',{className:'in'},a)); return;
    }
    if (dueño) {
      const sel = el('select',{id:'penya'}); sel.addEventListener('change', () => ve(sel.value));
      const treu = b('Treu aquesta penya de la llista', async () => { try { const q = penas.filter(p => p.codigo!==grupo); await lista.set({lista:q}); ve(q[0].codigo); } catch { falla(); } });
      pinta = () => {
        sel.replaceChildren(...penas.map(p => el('option',{value:p.codigo,textContent:p.nombre||'Penya sense configurar',selected:p.codigo===grupo})));
        treu.hidden = penas.length<2 || !!penas.find(p => p.codigo===grupo).nombre;
      };
      pinta();
      const enlace = location.origin+location.pathname+'?g='+grupo;
      caja.append(b('Copia l’enllaç per als membres', async () => { try { await navigator.clipboard.writeText(enlace); nota.textContent = 'Enllaç copiat. Qui el tingui pot veure els comptes d’aquesta penya, i només d’aquesta.'; } catch { nota.textContent = enlace; } }),
        b('Mira-ho com un membre', () => { location.href = location.pathname+'?g='+grupo+'&vista=membre'; }),
        b('Crea una altra penya', async () => { try { const n = {codigo:codigo(),nombre:''}; await lista.set({lista:[...penas,n]}); ve(n.codigo); } catch { falla(); } }), treu);
      document.querySelector('header .in').prepend(el('label',{className:'tria'},'Penya',sel));
    }
    if (u) {
      caja.append(b('Tanca la sessió', async () => { await auth.signOut(); location.reload(); }));
      if (!dueño) nota.textContent = 'Aquest compte de Google no és el de l’administrador.';
    } else caja.append(b('Entra com a administrador', async () => {
      try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); location.reload(); }
      catch (e) { nota.textContent = 'No s’ha pogut entrar ('+e.code+').'; }
    }));
    const f = el('footer',{className:'in'},caja,nota); f.style.paddingBottom = '40px'; document.body.append(f);
  }
}
