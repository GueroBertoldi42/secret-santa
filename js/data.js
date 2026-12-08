// Capa de datos: Firebase (real) o localStorage (modo demo), con la misma interfaz.
import { firebaseConfig, isConfigured } from "./config.js";
import { randomId } from "./crypto.js";

export const DEMO = !isConfigured;
export const db = DEMO ? localBackend() : await firebaseBackend();

// Al pasar a Firebase, se borran los datos de prueba que quedaron en este navegador.
if (!DEMO) { try { localStorage.removeItem("ss-demo-db"); } catch {} }

/* ---------------- Modo demo: todo en este navegador ---------------- */
function localBackend() {
  const KEY = "ss-demo-db";
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{"events":{}}');
  const save = (d) => localStorage.setItem(KEY, JSON.stringify(d));
  const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));
  const user = { uid: "demo", displayName: "Organizador (demo)" };
  const ev = (d, id) => {
    if (!d.events[id]) throw new Error("No existe el intercambio");
    return d.events[id];
  };
  const mutate = (fn) => { const d = load(); fn(d); save(d); };

  const api = {
    onAuth(cb) { setTimeout(() => cb(user)); return () => {}; },
    async signIn() {},
    async signOut() {},
    async listMyEvents(uid) {
      return Object.entries(load().events).filter(([, e]) => e.data.ownerUid === uid).map(([id, e]) => ({ id, ...e.data }));
    },
    async createEvent(data) {
      const id = randomId(6);
      mutate((d) => { d.events[id] = { data, players: {}, wishlists: {}, private: {} }; });
      return id;
    },
    async getEvent(id) { const e = load().events[id]; return e ? { id, ...clone(e.data) } : null; },
    async updateEvent(id, patch) { mutate((d) => Object.assign(ev(d, id).data, patch)); },
    async saveDraw(id, players, wishlists, links, eventPatch) {
      mutate((d) => {
        const e = ev(d, id);
        e.players = {}; e.wishlists = {};
        players.forEach(({ id: pid, ...rest }) => (e.players[pid] = rest));
        wishlists.forEach(({ id: wid, ...rest }) => (e.wishlists[wid] = rest));
        e.private = { links: { links } };
        Object.assign(e.data, eventPatch);
      });
    },
    async listPlayers(id) { return Object.entries(load().events[id]?.players || {}).map(([pid, p]) => ({ id: pid, ...p })); },
    async getLinks(id) { return clone(load().events[id]?.private?.links?.links) || {}; },
    async getPlayer(e, p) { const x = load().events[e]?.players?.[p]; return x ? { id: p, ...clone(x) } : null; },
    async updatePlayer(e, p, patch) {
      const d = load(); const pl = ev(d, e).players[p];
      if (!pl) throw new Error("No existe");
      if ("pinHash" in patch && patch.pinHash && pl.pinHash) throw new Error("Ya tiene PIN");
      Object.assign(pl, patch); save(d);
    },
    async resetPin(e, p) { mutate((d) => { const pl = ev(d, e).players[p]; pl.pinHash = null; pl.pinResets = (pl.pinResets || 0) + 1; }); },
    async getWishlist(e, w) { const x = load().events[e]?.wishlists?.[w]; return x ? { id: w, ...clone(x) } : null; },
    async updateWishlist(e, w, patch) { mutate((d) => Object.assign(ev(d, e).wishlists[w], patch)); },
    watchWishlist(e, w, cb) {
      const f = () => api.getWishlist(e, w).then(cb);
      f();
      const l = (evt) => { if (evt.key === KEY) f(); };
      addEventListener("storage", l);
      return () => removeEventListener("storage", l);
    },
  };
  return api;
}

/* ---------------- Firebase ---------------- */
async function firebaseBackend() {
  const base = "https://www.gstatic.com/firebasejs/10.12.2";
  const { initializeApp } = await import(`${base}/firebase-app.js`);
  const fs = await import(`${base}/firebase-firestore.js`);
  const au = await import(`${base}/firebase-auth.js`);

  const app = initializeApp(firebaseConfig);
  const store = fs.getFirestore(app);
  const auth = au.getAuth(app);
  const d = (...p) => fs.doc(store, ...p);
  const c = (...p) => fs.collection(store, ...p);
  const one = (s) => (s.exists() ? { id: s.id, ...s.data() } : null);

  return {
    onAuth: (cb) => au.onAuthStateChanged(auth, cb),
    signIn: () => au.signInWithPopup(auth, new au.GoogleAuthProvider()),
    signOut: () => au.signOut(auth),
    async listMyEvents(uid) {
      const s = await fs.getDocs(fs.query(c("events"), fs.where("ownerUid", "==", uid)));
      return s.docs.map((x) => ({ id: x.id, ...x.data() }));
    },
    async createEvent(data) { const id = randomId(6); await fs.setDoc(d("events", id), data); return id; },
    getEvent: async (id) => one(await fs.getDoc(d("events", id))),
    updateEvent: (id, patch) => fs.updateDoc(d("events", id), patch),
    async saveDraw(id, players, wishlists, links, eventPatch) {
      const [op, ow] = await Promise.all([fs.getDocs(c("events", id, "players")), fs.getDocs(c("events", id, "wishlists"))]);
      const b = fs.writeBatch(store);
      op.forEach((x) => b.delete(x.ref));
      ow.forEach((x) => b.delete(x.ref));
      players.forEach(({ id: pid, ...rest }) => b.set(d("events", id, "players", pid), rest));
      wishlists.forEach(({ id: wid, ...rest }) => b.set(d("events", id, "wishlists", wid), rest));
      b.set(d("events", id, "private", "links"), { links });
      b.update(d("events", id), eventPatch);
      await b.commit();
    },
    async listPlayers(id) { const s = await fs.getDocs(c("events", id, "players")); return s.docs.map((x) => ({ id: x.id, ...x.data() })); },
    async getLinks(id) { const s = await fs.getDoc(d("events", id, "private", "links")); return s.exists() ? s.data().links : {}; },
    getPlayer: async (e, p) => one(await fs.getDoc(d("events", e, "players", p))),
    updatePlayer: (e, p, patch) => fs.updateDoc(d("events", e, "players", p), patch),
    resetPin: (e, p) => fs.updateDoc(d("events", e, "players", p), { pinHash: null, pinResets: fs.increment(1) }),
    getWishlist: async (e, w) => one(await fs.getDoc(d("events", e, "wishlists", w))),
    updateWishlist: (e, w, patch) => fs.updateDoc(d("events", e, "wishlists", w), patch),
    watchWishlist: (e, w, cb) => fs.onSnapshot(d("events", e, "wishlists", w), (s) => cb(one(s))),
  };
}
