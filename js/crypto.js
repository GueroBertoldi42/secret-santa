// Cifrado del "sobre" de cada persona (a quién le regala).
// La llave solo vive en el link (después del #), nunca se guarda en la base de datos.

const enc = new TextEncoder();
const dec = new TextDecoder();

export const b64u = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export const fromB64u = (s) => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};

export const randomId = (n = 12) => b64u(crypto.getRandomValues(new Uint8Array(n)));

// Del token corto del link (12 bytes aleatorios) se derivan la llave AES-256 y el id del jugador.
const importKey = async (token) => {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("k:" + token));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
};

export const playerIdFromToken = async (token) => (await sha256("p:" + token)).slice(0, 24);

export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(key), enc.encode(JSON.stringify(obj)));
  return { iv: b64u(iv), ct: b64u(new Uint8Array(ct)) };
}

export async function unseal(key, sobre) {
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64u(sobre.iv) },
    await importKey(key),
    fromB64u(sobre.ct)
  );
  return JSON.parse(dec.decode(pt));
}

export async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
