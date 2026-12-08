import { db, DEMO } from "./data.js";
import { h, $, $$, show, toast, startSnow, confetti } from "./ui.js";
import { makeCircle, shuffle } from "./draw.js";
import { randomId, seal, playerIdFromToken } from "./crypto.js";

const DEFAULT_CATS = [
  "Ropa de ejercicio", "Loción / perfume", "Sweater / chamarra", "Accesorios (gorra, cartera, bufanda)",
  "Cocina", "Libros", "Tecnología / gadgets", "Juegos de mesa", "Cuidado personal",
  "Casa / decoración", "Experiencias (cine, spa, restaurante)", "Tarjeta de regalo", "Sorpréndeme",
];

let user = null, eventId = null, event = null, roster = [];

if (DEMO) $("#demo-banner").hidden = false;
startSnow($("#snow"));

db.onAuth((u) => {
  user = u;
  if (!u) return show("a-login");
  $("#who").textContent = u.displayName || u.email || "";
  $("#logout").hidden = DEMO;
  const id = new URLSearchParams(location.search).get("evento");
  id ? openEvent(id) : listEvents();
});

$("#login-btn").onclick = () => db.signIn().catch((e) => toast("No se pudo entrar: " + e.message));
$("#logout").onclick = () => db.signOut();

/* ---------- Lista ---------- */
async function listEvents() {
  show("a-events");
  const list = $("#events-list");
  list.replaceChildren(h("p", { class: "muted" }, "Cargando…"));
  const evs = await db.listMyEvents(user.uid);
  list.replaceChildren();
  if (!evs.length) list.append(h("p", { class: "muted" }, "Aún no tienes intercambios. Crea el primero abajo."));
  evs.forEach((e) =>
    list.append(
      h("a", { class: "event-item", href: `?evento=${encodeURIComponent(e.id)}` },
        h("strong", {}, e.name),
        h("span", { class: "pill " + (e.status === "drawn" ? "ok" : "") }, e.status === "drawn" ? "Sorteado" : "Borrador"))
    )
  );
}

$("#new-event").onsubmit = async (ev) => {
  ev.preventDefault();
  const name = $("#new-name").value.trim();
  if (!name) return;
  const id = await db.createEvent({
    ownerUid: user.uid, name, date: "", budget: 500, rules: "",
    categories: DEFAULT_CATS, roster: [], status: "draft", createdAt: new Date().toISOString(),
  });
  location.search = "?evento=" + encodeURIComponent(id);
};

/* ---------- Intercambio ---------- */
async function openEvent(id) {
  eventId = id;
  event = await db.getEvent(id).catch(() => null);
  if (!event || event.ownerUid !== user.uid) {
    toast("No encontré ese intercambio");
    history.replaceState(null, "", "admin.html");
    return listEvents();
  }
  show("a-event");
  fillSettings();
  loadRoster();
  renderDrawState();
}

function fillSettings() {
  $("#event-title").textContent = event.name;
  $("#f-name").value = event.name || "";
  $("#f-date").value = event.date || "";
  $("#f-budget").value = event.budget ?? "";
  $("#f-rules").value = event.rules || "";
  $("#f-cats").value = (event.categories || []).join("\n");
}

$("#settings").onsubmit = async (ev) => {
  ev.preventDefault();
  const cats = [...new Set($("#f-cats").value.split("\n").map((s) => s.trim()).filter(Boolean))];
  const patch = {
    name: $("#f-name").value.trim() || event.name,
    date: $("#f-date").value,
    budget: Number($("#f-budget").value) || 0,
    rules: $("#f-rules").value.trim(),
    categories: cats,
  };
  if (event.status !== "drawn") {
    const err = validateRoster(readRoster(), false);
    if (err) return toast(err);
    patch.roster = readRoster();
  }
  await db.updateEvent(eventId, patch);
  Object.assign(event, patch);
  $("#event-title").textContent = event.name;
  toast("Guardado ✓");
};

/* ---------- Participantes ---------- */
function loadRoster() {
  roster = (event.roster || []).map((r) => ({ ...r }));
  while (roster.length < 3) roster.push({ name: "", partner: "" });
  drawRows();
}

function drawRows() {
  const locked = event.status === "drawn";
  const box = $("#roster");
  box.replaceChildren();
  roster.forEach((r, i) => {
    const name = h("input", {
      type: "text", value: r.name, placeholder: `Participante ${i + 1}`, maxlength: "40", disabled: locked,
      "aria-label": `Nombre del participante ${i + 1}`,
      oninput: (e) => {
        const old = r.name;
        r.name = e.target.value.trim();
        roster.forEach((o) => { if (old && o.partner === old) o.partner = r.name; });
        refreshPartners();
      },
    });
    const sel = h("select", { disabled: locked, "data-i": i, "aria-label": "Pareja", onchange: (e) => setPartner(i, e.target.value) });
    const del = h("button", {
      type: "button", class: "icon-btn", title: "Quitar", disabled: locked || roster.length <= 3,
      onclick: () => { const n = r.name; roster.splice(i, 1); roster.forEach((o) => { if (o.partner === n) o.partner = ""; }); drawRows(); },
    }, "✕");
    box.append(h("div", { class: "roster-row" }, h("span", { class: "num" }, i + 1), name, sel, del));
  });
  refreshPartners();
  $("#add-person").hidden = locked;
  $("#roster-locked").hidden = !locked;
}

function refreshPartners() {
  $$("#roster select").forEach((sel) => {
    const i = +sel.dataset.i, r = roster[i];
    sel.replaceChildren(
      h("option", { value: "" }, "Sin pareja"),
      ...roster.filter((o, j) => j !== i && o.name).map((o) => h("option", { value: o.name, selected: o.name === r.partner }, `Pareja de ${o.name}`))
    );
  });
}

function setPartner(i, name) {
  const r = roster[i];
  roster.forEach((x) => { if (x !== r && x.partner === r.name) x.partner = ""; });
  r.partner = name;
  const o = name && roster.find((x) => x !== r && x.name === name);
  if (o) {
    roster.forEach((x) => { if (x !== r && x !== o && x.partner === o.name) x.partner = ""; });
    o.partner = r.name;
  }
  refreshPartners();
}

$("#add-person").onclick = () => {
  roster.push({ name: "", partner: "" });
  drawRows();
  $$("#roster input").at(-1).focus();
};

const readRoster = () =>
  roster.filter((r) => r.name).map((r) => ({ name: r.name, partner: roster.some((x) => x.name && x.name === r.partner) ? r.partner : "" }));

function validateRoster(list, forDraw) {
  const names = list.map((r) => r.name.toLowerCase());
  if (new Set(names).size !== names.length) return "Hay nombres repetidos. Agrega un apellido o apodo para distinguirlos.";
  if (forDraw && list.length < 3) return "Se necesitan al menos 3 participantes.";
  return null;
}

/* ---------- Sorteo ---------- */
$("#draw-btn").onclick = async () => {
  const list = readRoster();
  const err = validateRoster(list, true);
  if (err) return toast(err);
  if (event.status === "drawn" &&
      !confirm("¿Rehacer el sorteo?\n\nSe generan links nuevos, los anteriores dejan de servir y se borran los wishlists que ya llenaron.")) return;
  if (event.status !== "drawn" &&
      !confirm(`¿Hacer el sorteo con ${list.length} participantes?\n\n${list.map((r) => r.name).join(", ")}`)) return;

  let pairs;
  try { pairs = makeCircle(list); } catch (e) { return toast(e.message); }

  const btn = $("#draw-btn");
  btn.disabled = true; btn.textContent = "Sorteando…";
  try {
    const base = new URL("./", location.href).href;
    const ps = [];
    for (const r of list) {
      const token = randomId(12);
      ps.push({ id: await playerIdFromToken(token), name: r.name, key: token, wish: randomId(12) });
    }
    let players = [];
    for (const { giver, receiver } of pairs) {
      const g = ps[giver], rc = ps[receiver];
      players.push({
        id: g.id, name: g.name, key: g.key,
        sobre: await seal(g.key, { to: rc.name, toWish: rc.wish, myWish: g.wish }),
      });
    }
    players = shuffle(players); // que el orden guardado no delate el círculo
    const links = {};
    players.forEach((p) => (links[p.id] = `${base}#${eventId}.${p.key}`));
    const docs = players.map((p) => ({
      id: p.id, name: p.name, sobre: p.sobre, pinHash: null, pinResets: 0, opened: false, openedAt: null, wishlistDone: false,
    }));
    const wishlists = shuffle(ps).map((p) => ({
      id: p.wish, name: p.name, categories: [], sizes: {}, likes: "", avoid: "", links: [], notes: "", updatedAt: null,
    }));
    const patch = { roster: list, status: "drawn", drawnAt: new Date().toISOString() };
    await db.saveDraw(eventId, docs, wishlists, links, patch);
    Object.assign(event, patch);
    confetti();
    toast("¡Sorteo listo! Ahora manda los links 🎁");
    loadRoster();
    await renderDrawState();
    $("#dashboard").scrollIntoView({ behavior: "smooth" });
  } catch (e) {
    console.error(e);
    toast("Algo falló al guardar el sorteo: " + e.message);
  } finally {
    btn.disabled = false;
    setDrawBtn();
  }
};

function setDrawBtn() {
  const drawn = event.status === "drawn";
  const btn = $("#draw-btn");
  btn.textContent = drawn ? "↻ Rehacer sorteo" : "🎲 Hacer el sorteo";
  btn.classList.toggle("danger", drawn);
}

$("#refresh").onclick = () => renderDrawState();

async function renderDrawState() {
  setDrawBtn();
  const drawn = event.status === "drawn";
  $("#dashboard").hidden = !drawn;
  if (!drawn) return;
  const [players, links] = await Promise.all([db.listPlayers(eventId), db.getLinks(eventId)]);
  players.sort((a, b) => a.name.localeCompare(b.name, "es"));
  const opened = players.filter((p) => p.opened).length;
  const done = players.filter((p) => p.wishlistDone).length;
  $("#summary").textContent = `${opened} de ${players.length} ya abrieron su link · ${done} de ${players.length} ya llenaron su wishlist`;

  const tbody = $("#players");
  tbody.replaceChildren();
  players.forEach((p) => {
    const url = links[p.id];
    const msg = `¡Hola ${p.name}! 🎅\n\nEste es tu link secreto para el intercambio "${event.name}":\n${url}\n\nEs solo para ti, no lo compartas. Ahí llenas tu wishlist y descubres a quién le regalas.`;
    const status = (ok, yes, no) => h("span", { class: "pill " + (ok ? "ok" : "") }, ok ? yes : no);
    tbody.append(
      h("tr", {},
        h("td", { "data-label": "Nombre" }, h("strong", {}, p.name)),
        h("td", { "data-label": "Link" }, status(p.opened, "Abierto", "Sin abrir"), p.pinResets ? h("small", { class: "muted" }, ` PIN reiniciado ${p.pinResets}x`) : null),
        h("td", { "data-label": "Wishlist" }, status(p.wishlistDone, "Listo", "Pendiente")),
        h("td", { class: "actions" },
          h("button", { class: "btn small", onclick: () => copy(url) }, "Copiar link"),
          h("a", { class: "btn small wa", href: "https://wa.me/?text=" + encodeURIComponent(msg), target: "_blank", rel: "noopener" }, "WhatsApp"),
          p.pinHash ? h("button", { class: "btn small ghost", onclick: () => resetPin(p) }, "Reiniciar PIN") : null))
    );
  });
}

function copy(url) {
  navigator.clipboard.writeText(url).then(() => toast("Link copiado ✓"), () => prompt("Copia el link:", url));
}

async function resetPin(p) {
  if (!confirm(`¿Reiniciar el PIN de ${p.name}?\n\nÚsalo solo si se le olvidó. ${p.name} verá que su PIN fue reiniciado.`)) return;
  await db.resetPin(eventId, p.id);
  toast("PIN reiniciado. Ya puede crear uno nuevo.");
  renderDrawState();
}
