// Utilidades de interfaz. Todo el texto del usuario entra como texto (nunca como HTML).

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else if (k === "checked" || k === "selected" || k === "disabled") el[k] = !!v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}

export function show(id) {
  $$("[data-screen]").forEach((s) => (s.hidden = s.id !== id));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

let toastTimer;
export function toast(msg) {
  let t = $("#toast");
  if (!t) { t = h("div", { id: "toast", role: "status" }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 3200);
}

export function safeUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === "http:" || x.protocol === "https:" ? x.href : null;
  } catch { return null; }
}

export function prettyLink(u) {
  const x = new URL(u);
  return x.hostname.replace(/^www\./, "");
}

const parseDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };

export function fmtDate(iso) {
  if (!iso) return "Por definir";
  const t = parseDate(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function daysUntil(iso) {
  if (!iso) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((parseDate(iso) - t) / 86400000);
}

export const money = (n) =>
  Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function startSnow(canvas) {
  if (!canvas || reduceMotion()) return;
  const ctx = canvas.getContext("2d");
  let w, hgt, flakes;
  const resize = () => {
    w = canvas.width = canvas.offsetWidth * devicePixelRatio;
    hgt = canvas.height = canvas.offsetHeight * devicePixelRatio;
    flakes = Array.from({ length: Math.round(w / 18) }, () => ({
      x: Math.random() * w, y: Math.random() * hgt,
      r: (Math.random() * 2 + 0.8) * devicePixelRatio,
      s: (Math.random() * 0.6 + 0.3) * devicePixelRatio,
      d: Math.random() * Math.PI * 2,
    }));
  };
  resize();
  addEventListener("resize", resize);
  (function tick() {
    ctx.clearRect(0, 0, w, hgt);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (const f of flakes) {
      f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.3;
      if (f.y > hgt) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(tick);
  })();
}

export function confetti() {
  if (reduceMotion()) return;
  const colors = ["#B3261E", "#C9A227", "#1F4D3A", "#ffffff", "#E8B4A0"];
  const box = h("div", { class: "confetti", "aria-hidden": "true" });
  for (let i = 0; i < 90; i++) {
    const p = h("i");
    p.style.left = Math.random() * 100 + "vw";
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.6 + "s";
    p.style.animationDuration = 2 + Math.random() * 1.5 + "s";
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 4200);
}
