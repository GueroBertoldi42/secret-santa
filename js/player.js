import { db } from "./data.js";
import { h, $, $$, show, toast, money, fmtDate, daysUntil, safeUrl, prettyLink, startSnow, confetti } from "./ui.js";
import { unseal, sha256 } from "./crypto.js";

const params = new URLSearchParams(location.hash.slice(1));
const E = params.get("e"), P = params.get("p"), K = params.get("k");
let event, player, sobre, unsubscribe;

startSnow($("#snow"));
init();

function fail(msg) {
  $("#error-msg").textContent = msg;
  show("s-error");
}

async function init() {
  if (!E || !P || !K) return fail("Este link está incompleto. Pídele al organizador que te lo vuelva a mandar.");
  try {
    [event, player] = await Promise.all([db.getEvent(E), db.getPlayer(E, P)]);
  } catch (e) {
    console.error(e);
    return fail("No pude cargar el intercambio. Revisa tu conexión e intenta de nuevo.");
  }
  if (!event || !player) return fail("Este link ya no es válido. Puede que el sorteo se haya rehecho; pide tu link nuevo.");
  try {
    sobre = await unseal(K, player.sobre);
  } catch {
    return fail("Este link está incompleto o dañado. Pídele al organizador que te lo vuelva a mandar.");
  }
  document.title = `${player.name} · ${event.name}`;
  $$(".player-name").forEach((el) => (el.textContent = player.name));
  $("#event-name").textContent = event.name;

  if (!player.pinHash) {
    if (player.pinResets) {
      const n = player.pinResets;
      $("#pin-reset-note").textContent = `El organizador reinició tu PIN ${n === 1 ? "1 vez" : n + " veces"}. Crea uno nuevo.`;
      $("#pin-reset-note").hidden = false;
    }
    show("s-pin-create");
    $("#pin1").focus();
    return;
  }
  if (sessionStorage.getItem("ok:" + P) === player.pinHash) return afterPin();
  show("s-pin-enter");
  $("#pin").focus();
}

/* ---------- PIN ---------- */
$("#pin-create-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const a = $("#pin1").value, b = $("#pin2").value;
  if (!/^\d{4}$/.test(a)) return toast("El PIN debe tener 4 números");
  if (a !== b) return toast("Los PIN no coinciden");
  const hash = await sha256(`${P}:${a}`);
  try {
    await db.updatePlayer(E, P, { pinHash: hash, opened: true, openedAt: new Date().toISOString() });
  } catch (e) {
    console.error(e);
    return fail("Alguien acaba de crear un PIN en este link. Si no fuiste tú, avísale al organizador.");
  }
  player.pinHash = hash;
  sessionStorage.setItem("ok:" + P, hash);
  afterPin();
};

$("#pin-enter-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const hash = await sha256(`${P}:${$("#pin").value}`);
  if (hash !== player.pinHash) {
    $("#pin").value = "";
    return toast("PIN incorrecto");
  }
  sessionStorage.setItem("ok:" + P, hash);
  afterPin();
};

/* ---------- Flujo ---------- */
async function afterPin() {
  fillEventInfo();
  if (!player.wishlistDone) return showWishForm(await db.getWishlist(E, sobre.myWish), true);
  if (!localStorage.getItem("rev:" + P)) return showReveal();
  showMain();
}

function fillEventInfo() {
  $("#i-budget").textContent = event.budget ? money(event.budget) : "Por definir";
  $("#i-date").textContent = fmtDate(event.date);
  const d = daysUntil(event.date);
  $("#i-count").textContent = d == null ? "" : d > 1 ? `Faltan ${d} días` : d === 1 ? "¡Es mañana!" : d === 0 ? "¡Es hoy!" : "";
  $("#i-rules").textContent = event.rules || "";
  $("#i-rules").hidden = !event.rules;
}

/* ---------- Wishlist ---------- */
function showWishForm(w, first) {
  w = w || {};
  $("#wish-intro").textContent = first
    ? "Antes de ver a quién le regalas, cuéntale a tu Santa secreto qué te gustaría recibir."
    : "Actualiza tu wishlist. Tu Santa ve los cambios al momento.";
  $("#w-cats").replaceChildren(
    ...(event.categories || []).map((c) =>
      h("label", { class: "chip" }, h("input", { type: "checkbox", value: c, checked: (w.categories || []).includes(c) }), h("span", {}, c)))
  );
  const s = w.sizes || {};
  $("#w-shirt").value = s.playera || "";
  $("#w-pants").value = s.pantalon || "";
  $("#w-shoes").value = s.calzado || "";
  $("#w-likes").value = w.likes || "";
  $("#w-avoid").value = w.avoid || "";
  $("#w-notes").value = w.notes || "";
  $$(".w-link").forEach((el, i) => (el.value = (w.links || [])[i] || ""));
  $("#wish-submit").textContent = first ? "Guardar y ver a quién le regalo 🎁" : "Guardar cambios";
  $("#wish-cancel").hidden = first;
  show("s-wish");
}

$("#wish-cancel").onclick = () => showMain();

$("#wish-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const links = $$(".w-link").map((i) => i.value.trim()).filter(Boolean);
  const bad = links.find((l) => !safeUrl(l));
  if (bad) return toast("Revisa este link, debe empezar con https://");
  const categories = $$("#w-cats input:checked").map((i) => i.value);
  const likes = $("#w-likes").value.trim();
  if (!categories.length && !links.length && !likes) return toast("Elige al menos una categoría o escribe algo que te guste");

  const btn = $("#wish-submit");
  btn.disabled = true;
  try {
    await db.updateWishlist(E, sobre.myWish, {
      categories,
      sizes: { playera: $("#w-shirt").value.trim(), pantalon: $("#w-pants").value.trim(), calzado: $("#w-shoes").value.trim() },
      likes,
      avoid: $("#w-avoid").value.trim(),
      links: links.map(safeUrl),
      notes: $("#w-notes").value.trim(),
      updatedAt: new Date().toISOString(),
    });
    if (!player.wishlistDone) {
      await db.updatePlayer(E, P, { wishlistDone: true });
      player.wishlistDone = true;
      return showReveal();
    }
    toast("Wishlist actualizado ✓");
    showMain();
  } catch (e) {
    console.error(e);
    toast("No se pudo guardar. Intenta de nuevo.");
  } finally {
    btn.disabled = false;
  }
};

/* ---------- Revelación ---------- */
function showReveal() {
  show("s-reveal");
  $("#reveal-name").textContent = sobre.to;
}

$("#gift").onclick = () => {
  const g = $("#gift");
  if (g.classList.contains("open")) return;
  g.classList.add("open");
  $("#reveal-hint").hidden = true;
  setTimeout(() => {
    g.hidden = true;
    $("#reveal-title").hidden = true;
    $("#reveal-result").hidden = false;
    confetti();
  }, 900);
};

$("#reveal-continue").onclick = () => {
  localStorage.setItem("rev:" + P, "1");
  showMain();
};

/* ---------- Principal ---------- */
function showMain() {
  show("s-main");
  $("#target-name").textContent = sobre.to;
  if (!unsubscribe) unsubscribe = db.watchWishlist(E, sobre.toWish, renderTargetWish);
}

$("#edit-wish").onclick = async () => showWishForm(await db.getWishlist(E, sobre.myWish), false);

function block(title, ...content) {
  return h("div", { class: "wish-block" }, h("h4", {}, title), ...content);
}

function renderTargetWish(w) {
  const box = $("#target-wish");
  box.replaceChildren();
  if (!w || !w.updatedAt) {
    box.append(h("p", { class: "empty" }, `${sobre.to} todavía no llena su wishlist. Esta página se actualiza sola cuando lo haga, o vuelve a abrir tu link en unos días.`));
    return;
  }
  if (w.categories?.length) box.append(block("Le gustaría", h("div", { class: "chips" }, w.categories.map((c) => h("span", { class: "chip on" }, c)))));
  const s = w.sizes || {};
  const sizes = [["Playera / sweater", s.playera], ["Pantalón", s.pantalon], ["Calzado", s.calzado]].filter((x) => x[1]);
  if (sizes.length) box.append(block("Tallas", h("div", { class: "sizes" }, sizes.map(([k, v]) => h("div", { class: "size" }, h("small", {}, k), h("strong", {}, v))))));
  if (w.likes) box.append(block("Cosas que le gustan", h("p", { class: "pre" }, w.likes)));
  if (w.avoid) box.append(block("Mejor no le regales", h("p", { class: "pre" }, w.avoid)));
  const links = (w.links || []).map(safeUrl).filter(Boolean);
  if (links.length)
    box.append(block("Links", h("ul", { class: "links" }, links.map((u, i) =>
      h("li", {}, h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, `Opción ${i + 1} · ${prettyLink(u)} ↗`))))));
  if (w.notes) box.append(block("Notas", h("p", { class: "pre" }, w.notes)));
  box.append(h("p", { class: "small muted updated" }, "Actualizado: " + new Date(w.updatedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })));
}
