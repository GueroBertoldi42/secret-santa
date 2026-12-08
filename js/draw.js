// Sorteo en círculo perfecto: se revuelve la lista y cada quien le regala al siguiente,
// el último al primero. Siempre queda UN solo círculo con todos.
// Si alguien tiene pareja, se vuelve a revolver hasta que nadie le regale a su pareja.

function randInt(max) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % max;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const arePartners = (a, b) => (a.partner && a.partner === b.name) || (b.partner && b.partner === a.name);

// roster: [{ name, partner }]  ->  [{ giver: index, receiver: index }]
export function makeCircle(roster) {
  const n = roster.length;
  if (n < 3) throw new Error("Se necesitan al menos 3 participantes.");
  const idx = roster.map((_, i) => i);
  for (let attempt = 0; attempt < 20000; attempt++) {
    const order = shuffle(idx);
    let ok = true;
    for (let i = 0; i < n && ok; i++) {
      if (arePartners(roster[order[i]], roster[order[(i + 1) % n]])) ok = false;
    }
    if (ok) return order.map((g, i) => ({ giver: g, receiver: order[(i + 1) % n] }));
  }
  throw new Error("No se puede armar el círculo con esas parejas. Revisa las restricciones.");
}
