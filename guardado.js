'use strict';
// Guardado en la nube. Un documento por mes: users/{uid}/meses/2027-01 = { m: { idMovimiento: {...} } }
// y las categorías en users/{uid}/cfg/main. Funciona sin conexión y sincroniza al volver.
const orden = v => Array.isArray(v) ? v.map(orden) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => [k, orden(v[k])])) : v;
const canon = v => JSON.stringify(orden(v));
const Guardado = {
  base: new Map(), cfgBase: '', listo: false, uid: null, cortes: [],
  leer() { return null },
  borrador(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('gastos-borrador')); localStorage.setItem('gastos-borrador', JSON.stringify(v)) } catch { return null } },
  iniciar({ sesion, datos, estado, error }) {
    const app = FB.initializeApp(window.FB_CONFIG);
    this.auth = FB.initializeAuth(app, { persistence: [FB.indexedDBLocalPersistence, FB.browserLocalPersistence] });
    this.db = FB.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) });
    this.error = error;
    FB.onAuthStateChanged(this.auth, u => {
      this.cortes.forEach(f => f()); this.cortes = []; this.listo = false; this.base = new Map(); this.cfgBase = ''; this.uid = u?.uid || null; sesion(u);
      if (!u) return;
      let movs = null, cfg = null;
      const sale = () => { if (!movs || !cfg) return; this.base = new Map(movs.map(m => [m.id, { ym: m.f.slice(0, 7), j: canon(m) }])); this.cfgBase = canon(cfg); this.listo = true; datos({ movs: structuredClone(movs), cfg: structuredClone(cfg) }) };
      const falla = e => error(e);
      this.cortes.push(FB.onSnapshot(FB.collection(this.db, 'users', u.uid, 'meses'), { includeMetadataChanges: true }, s => {
        estado({ pendiente: s.metadata.hasPendingWrites, cache: s.metadata.fromCache });
        if (s.metadata.fromCache && s.empty && !movs) return;           // sin datos locales todavía: esperar al servidor
        movs = s.docs.flatMap(d => Object.values(d.data().m || {})); sale();
      }, falla));
      this.cortes.push(FB.onSnapshot(FB.doc(this.db, 'users', u.uid, 'cfg', 'main'), { includeMetadataChanges: true }, s => {
        if (s.exists()) { cfg = JSON.parse(s.data().json); sale() }
        else if (!s.metadata.fromCache) FB.setDoc(s.ref, { json: JSON.stringify(configInicial()) }).catch(falla);
      }, falla));
    });
  },
  entrar(mail, clave) { return FB.signInWithEmailAndPassword(this.auth, mail, clave) },
  olvide(mail) { return FB.sendPasswordResetEmail(this.auth, mail) },
  salir() { return FB.signOut(this.auth) },
  // Escribe solo lo que cambió desde la última versión conocida.
  escribir(D) {
    if (!this.listo) return;
    const cambios = {}, vistos = new Set(), pon = (ym, id, v) => (cambios[ym] ||= {})[id] = v;
    for (const m of D.movs) {
      vistos.add(m.id); const b = this.base.get(m.id), j = canon(m), ym = m.f.slice(0, 7);
      if (b?.j === j) continue;
      if (b && b.ym !== ym) pon(b.ym, m.id, FB.deleteField());
      pon(ym, m.id, orden(m)); this.base.set(m.id, { ym, j });
    }
    for (const [id, b] of this.base) if (!vistos.has(id)) { pon(b.ym, id, FB.deleteField()); this.base.delete(id) }
    const lote = FB.writeBatch(this.db), cj = canon(D.cfg); let n = 0;
    for (const ym in cambios) { lote.set(FB.doc(this.db, 'users', this.uid, 'meses', ym), { m: cambios[ym] }, { merge: true }); n++ }
    if (cj !== this.cfgBase) { lote.set(FB.doc(this.db, 'users', this.uid, 'cfg', 'main'), { json: JSON.stringify(D.cfg) }); this.cfgBase = cj; n++ }
    if (n) lote.commit().catch(e => this.error(e));                      // sin conexión queda en cola
  }
};
