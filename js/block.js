// A block is a square of n by n units with straight lines drawn on it. The pieces are whatever the lines enclose.
export const EPS = 1e-6
const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0
const id = (p) => p[0].toFixed(4) + ',' + p[1].toFixed(4)
export const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1] } return a / 2 }
export function centroid(p) {
  let x = 0, y = 0, a = 0
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], c = p[i][0] * q[1] - q[0] * p[i][1]; a += c; x += (p[i][0] + q[0]) * c; y += (p[i][1] + q[1]) * c }
  return [x / (3 * a), y / (3 * a)]
}
export function inside(p, x, y) {
  let on = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on }
  return on
}
/** A point well inside a piece, even a bent one whose centre lies outside it. */
export function middle(p) {
  const c = centroid(p); if (inside(p, ...c)) return c
  let best = null, size = 0
  for (let i = 0; i < p.length; i++) { const t = [p[(i + p.length - 1) % p.length], p[i], p[(i + 1) % p.length]], a = area(t), m = centroid(t); if (a > size && inside(p, ...m)) { best = m; size = a } }
  return best ?? c
}
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
export const convex = (p) => p.every((_, i) => cross(p[i], p[(i + 1) % p.length], p[(i + 2) % p.length]) > -EPS)

/** Where two lines meet, as positions along the first. Lines lying on each other meet at their ends. */
function meets([a, b, c, d], [e, f, g, h]) {
  const x = c - a, y = d - b, u = g - e, v = h - f, k = x * v - y * u, len = x * x + y * y
  if (Math.abs(k) < EPS) return Math.abs((e - a) * y - (f - b) * x) > EPS ? [] : [((e - a) * x + (f - b) * y) / len, ((g - a) * x + (h - b) * y) / len].filter((t) => t > EPS && t < 1 - EPS)
  const t = ((e - a) * v - (f - b) * u) / k, s = ((e - a) * y - (f - b) * x) / k
  return t > EPS && t < 1 - EPS && s > -EPS && s < 1 + EPS ? [t] : []
}

/** Cuts the square along its lines. Returns the pieces, the lines that end in the middle of nowhere, and whether something floats loose. */
export function pieces(n, lines) {
  const all = [[0, 0, n, 0], [n, 0, n, n], [n, n, 0, n], [0, n, 0, 0], ...lines.filter(([a, b, c, d]) => Math.hypot(c - a, d - b) > EPS)]
  const at = new Map(), next = new Map(), node = (p) => { const k = id(p); if (!at.has(k)) { at.set(k, p); next.set(k, new Set()) } return k }
  for (const l of all) {
    const ts = [0, 1, ...all.flatMap((m) => (m === l ? [] : meets(l, m)))].sort((a, b) => a - b)
    const ks = ts.map((t) => node([r6(l[0] + (l[2] - l[0]) * t), r6(l[1] + (l[3] - l[1]) * t)]))
    for (let i = 1; i < ks.length; i++) if (ks[i] !== ks[i - 1]) { next.get(ks[i - 1]).add(ks[i]); next.get(ks[i]).add(ks[i - 1]) }
  }
  // A line with a free end cuts nothing.
  const loose = [], ends = [...next].filter(([, s]) => s.size === 1).map(([k]) => k)
  while (ends.length) { const k = ends.pop(), s = next.get(k); if (s.size !== 1) continue; const [o] = s; loose.push([...at.get(k), ...at.get(o)]); s.clear(); next.get(o).delete(k); if (next.get(o).size === 1) ends.push(o) }
  // Whatever cannot be reached from the edge would be a hole in another piece, which nobody can sew as one seam.
  const seen = new Set([id([0, 0])]), todo = [...seen]
  while (todo.length) for (const o of next.get(todo.pop())) if (!seen.has(o)) { seen.add(o); todo.push(o) }
  let floating = false
  for (const [k, s] of next) if (s.size && !seen.has(k)) { floating = true; s.clear() }
  const angle = (a, b) => Math.atan2(at.get(b)[1] - at.get(a)[1], at.get(b)[0] - at.get(a)[0]), round = new Map([...next].map(([k, s]) => [k, [...s].sort((a, b) => angle(k, a) - angle(k, b))]))
  const used = new Set(), out = []
  for (const [k, s] of round) for (const o of s) {
    if (used.has(k + '|' + o)) continue
    const loop = []; let a = k, b = o
    while (!used.has(a + '|' + b)) { used.add(a + '|' + b); loop.push(at.get(a)); const r = round.get(b), i = r.indexOf(a); [a, b] = [b, r[(i + r.length - 1) % r.length]] }
    if (area(loop) > EPS) out.push(straighten(loop))
  }
  out.sort((p, q) => { const a = middle(p), b = middle(q); return Math.abs(a[1] - b[1]) > 1e-3 ? a[1] - b[1] : a[0] - b[0] })
  return { pieces: out, loose, floating }
}
/** Drops points in the middle of a straight side. */
const straighten = (p) => p.filter((q, i) => Math.abs(cross(p[(i + p.length - 1) % p.length], q, p[(i + 1) % p.length])) > EPS)
export const name = (p) => { const m = middle(p); return m[0].toFixed(3) + ',' + m[1].toFixed(3) }

const known = new Map()
/** The pieces of a block with their fabrics: [{ key, poly, fabric }]. */
export function patches(b) {
  const k = b.n + ':' + JSON.stringify(b.lines); let c = known.get(k)
  if (!c) { c = pieces(b.n, b.lines).pieces.map((poly) => ({ key: name(poly), poly })); if (known.size > 400) known.clear(); known.set(k, c) }
  return c.map((p) => ({ ...p, fabric: b.fill[p.key] ?? 0 }))
}
/** New lines for a block. Each new piece keeps the fabric that was there before. */
export function redraw(b, lines) {
  const old = patches(b), fill = {}
  for (const poly of pieces(b.n, lines).pieces) { const [x, y] = middle(poly); fill[name(poly)] = (old.find((o) => inside(o.poly, x + 1e-4, y + 2e-4)) ?? old[0]).fabric }
  return { ...b, lines, fill }
}
/** Drops lines that repeat or lie on another, so rubbing one out really removes it. */
export function addLine(lines, l) {
  const [a, b, c, d] = l, len = (c - a) ** 2 + (d - b) ** 2; if (len < EPS) return lines
  let lo = 0, hi = 1; const rest = []
  for (const m of [...lines, ...lines]) { // twice, as a longer line may now reach one it did not before
    const on = (x, y) => Math.abs((x - a) * (d - b) - (y - b) * (c - a)) < EPS, t = (x, y) => ((x - a) * (c - a) + (y - b) * (d - b)) / len
    if (on(m[0], m[1]) && on(m[2], m[3])) { const s = [t(m[0], m[1]), t(m[2], m[3])].sort((p, q) => p - q); if (s[1] >= lo - EPS && s[0] <= hi + EPS) { lo = Math.min(lo, s[0]); hi = Math.max(hi, s[1]) } }
  }
  const p = [a + (c - a) * lo, b + (d - b) * lo], q = [a + (c - a) * hi, b + (d - b) * hi], whole = [...p, ...q].map(r6)
  for (const m of lines) { const on = (x, y) => Math.abs((x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0])) < EPS && (x - p[0]) * (x - q[0]) + (y - p[1]) * (y - q[1]) < EPS; if (!(on(m[0], m[1]) && on(m[2], m[3]))) rest.push(m) }
  return [...rest, whole]
}
export const turn = (n, [a, b, c, d]) => [n - b, a, n - d, c]
/** The same line in all four corners. */
export function four(n, l) { const o = [l]; for (let i = 0; i < 3; i++) o.push(turn(n, o[i])); return o }

// ---- The library. All are traditional blocks, older than any program. ----
function make(title, n, f, base = 0) {
  let lines = []; const dots = []
  const p = {
    line: (...l) => { lines = addLine(lines, l) }, path: (...q) => { for (let i = 2; i < q.length; i += 2) p.line(q[i - 2], q[i - 1], q[i], q[i + 1]) },
    spin: (...l) => { for (const m of four(n, l)) p.line(...m) }, box: (a, b, c, d) => p.path(a, b, c, b, c, d, a, d, a, b),
    grid: (s) => { for (let i = s; i < n; i += s) { p.line(i, 0, i, n); p.line(0, i, n, i) } },
    paint: (r, ...q) => { for (let i = 0; i < q.length; i += 2) dots.push([q[i], q[i + 1], r]) },
    paint4: (r, ...q) => { for (let i = 0; i < q.length; i += 2) { let [x, y] = [q[i], q[i + 1]]; for (let k = 0; k < 4; k++) { dots.push([x, y, r]); [x, y] = [n - y, x] } } },
  }
  f(p)
  const fill = {}; for (const poly of pieces(n, lines).pieces) { const d = dots.filter(([x, y]) => inside(poly, x + 1e-5, y + 2e-5)).pop(); fill[name(poly)] = d ? d[2] : base }
  return { name: title, n, lines, fill }
}
export const LIBRARY = [
  make('Plain square', 1, () => {}),
  make('Four Patch', 2, (p) => { p.grid(1); p.paint(1, 0.5, 0.5, 1.5, 1.5) }),
  make('Nine Patch', 3, (p) => { p.grid(1); p.paint(1, 0.5, 0.5, 2.5, 0.5, 1.5, 1.5, 0.5, 2.5, 2.5, 2.5) }),
  make('Irish Chain', 5, (p) => { p.grid(1); for (let i = 0; i < 25; i++) if (i % 2 === 0) p.paint(i === 12 ? 2 : 1, (i % 5) + 0.5, Math.floor(i / 5) + 0.5) }),
  make('Half Square', 1, (p) => { p.line(0, 1, 1, 0); p.paint(1, 0.7, 0.7) }),
  make('Hourglass', 2, (p) => { p.line(0, 0, 2, 2); p.line(0, 2, 2, 0); p.paint(1, 1, 0.3, 1, 1.7) }),
  make('Pinwheel', 2, (p) => { p.grid(1); p.spin(0, 0, 1, 1); p.paint4(1, 0.7, 0.3) }),
  make('Broken Dishes', 4, (p) => { p.grid(1); for (const [x, y] of [[0, 0], [2, 0], [0, 2], [2, 2]]) { p.path(x, y + 1, x + 1, y, x + 2, y + 1, x + 1, y + 2, x, y + 1); const r = (x + y) % 4 ? 1 : 0; for (const [a, b] of [[0.2, 0.2], [1.8, 0.2], [0.2, 1.8], [1.8, 1.8]]) p.paint(r, x + a, y + b); for (const [a, b] of [[0.8, 0.8], [1.2, 0.8], [0.8, 1.2], [1.2, 1.2]]) p.paint(1 - r, x + a, y + b) } }),
  make('Rail Fence', 3, (p) => { p.line(0, 1, 3, 1); p.line(0, 2, 3, 2); p.paint(1, 1.5, 0.5); p.paint(2, 1.5, 1.5) }),
  make('Flying Geese', 4, (p) => { p.line(2, 0, 2, 4); for (let y = 0; y < 4; y++) { p.line(0, y + 1, 4, y + 1); for (const x of [0, 2]) { p.path(x, y + 1, x + 1, y, x + 2, y + 1); p.paint(y % 2 ? 2 : 1, x + 1, y + 0.6) } } }),
  make("Dutchman's Puzzle", 4, (p) => { p.grid(2); p.spin(0, 1, 2, 1); p.spin(0, 1, 1, 0); p.spin(1, 0, 2, 1); p.spin(0, 2, 1, 1); p.spin(1, 1, 2, 2); p.paint4(1, 1, 0.6); p.paint4(2, 1, 1.6) }),
  make('Shoo Fly', 3, (p) => { p.grid(1); p.spin(0, 1, 1, 0); p.paint4(1, 0.7, 0.7); p.paint(1, 1.5, 1.5) }),
  make('Churn Dash', 6, (p) => { p.grid(2); p.spin(0, 2, 2, 0); p.spin(2, 1, 4, 1); p.paint4(1, 1.4, 1.4, 3, 1.5); p.paint(0, 3, 3) }),
  make('Friendship Star', 3, (p) => { p.grid(1); p.spin(1, 0, 2, 1); p.paint4(1, 1.3, 0.7); p.paint(1, 1.5, 1.5) }),
  make('Ohio Star', 3, (p) => { p.grid(1); p.spin(1, 0, 2, 1); p.spin(2, 0, 1, 1); p.paint4(1, 1.2, 0.5, 1.8, 0.5); p.paint(2, 1.5, 1.5) }),
  make('Sawtooth Star', 4, (p) => { p.line(1, 0, 1, 4); p.line(3, 0, 3, 4); p.line(0, 1, 4, 1); p.line(0, 3, 4, 3); p.spin(1, 0, 2, 1); p.spin(3, 0, 2, 1); p.paint4(1, 1.2, 0.7, 2.8, 0.7); p.paint(2, 2, 2) }),
  make('Square in a Square', 4, (p) => { p.spin(0, 2, 2, 0); p.box(1, 1, 3, 3); p.paint4(1, 2, 0.6); p.paint(2, 2, 2) }),
  make('Snowball', 3, (p) => { p.spin(0, 1, 1, 0); p.paint(1, 1.5, 1.5) }),
  make('Log Cabin', 7, (p) => { let [a, b, c, d] = [3, 3, 4, 4]; p.box(a, b, c, d); p.paint(3, 3.5, 3.5); for (let k = 0; k < 3; k++) { p.box(a, b - 1, c, b); p.paint(k % 2 ? 4 : 0, 3.5, b - 0.5); b--; p.box(c, b, c + 1, d); p.paint(k % 2 ? 4 : 0, c + 0.5, 3.5); c++; p.box(a, d, c, d + 1); p.paint(k % 2 ? 2 : 1, 3.5, d + 0.5); d++; p.box(a - 1, b, a, d); p.paint(k % 2 ? 2 : 1, a - 0.5, 3.5); a-- } }),
  make('Courthouse Steps', 7, (p) => { let [a, b] = [3, 4]; p.box(a, a, b, b); p.paint(3, 3.5, 3.5); for (let k = 0; k < 3; k++) { p.box(a, a - 1, b, a); p.box(a, b, b, b + 1); p.paint(k % 2 ? 4 : 0, 3.5, a - 0.5, 3.5, b + 0.5); p.box(a - 1, a - 1, a, b + 1); p.box(b, a - 1, b + 1, b + 1); p.paint(k % 2 ? 2 : 1, a - 0.5, 3.5, b + 0.5, 3.5); a--; b++ } }),
  make("Jacob's Ladder", 6, (p) => { p.grid(2); for (const [x, y] of [[0, 0], [4, 0], [2, 2], [0, 4], [4, 4]]) { p.line(x + 1, y, x + 1, y + 2); p.line(x, y + 1, x + 2, y + 1); const s = x === y; p.paint(1, x + (s ? 0.5 : 1.5), y + 0.5, x + (s ? 1.5 : 0.5), y + 1.5) } for (const [x, y] of [[2, 0], [4, 2], [0, 2], [2, 4]]) p.line(x, y, x + 2, y + 2); p.paint(2, 3.4, 0.6, 5.4, 2.6, 0.6, 3.4, 2.6, 5.4) }),
  make("Bear's Paw", 7, (p) => { p.spin(0, 1, 3, 1); p.spin(1, 0, 1, 3); p.spin(2, 0, 2, 1); p.spin(0, 2, 1, 2); p.spin(3, 0, 3, 3); p.spin(0, 3, 3, 3); p.spin(3, 3, 4, 3); p.spin(1, 1, 2, 0); p.spin(2, 1, 3, 0); p.spin(0, 2, 1, 1); p.spin(0, 3, 1, 2); p.paint4(1, 1.7, 0.7, 2.7, 0.7, 0.7, 1.7, 0.7, 2.7); p.paint4(2, 2, 2); p.paint(1, 3.5, 3.5) }),
  make('Maple Leaf', 6, (p) => { p.grid(2); p.line(2, 2, 4, 0); p.line(4, 2, 6, 0); p.line(0, 4, 2, 2); p.line(0, 6, 2, 4); p.line(5, 4, 6, 5); p.line(4, 5, 5, 6); p.paint(1, 3.4, 1.4, 5.4, 1.4, 1.4, 3.4, 1.4, 5.4, 3, 3, 5, 3, 3, 5); p.paint(2, 5, 5) }),
  make('Heart', 4, (p) => { p.line(2, 0, 2, 4); p.line(0, 1, 1, 0); p.line(1, 0, 2, 1); p.line(2, 1, 3, 0); p.line(3, 0, 4, 1); p.line(0, 2, 2, 4); p.line(2, 4, 4, 2); p.paint(1, 1, 2, 3, 2) }),
]
