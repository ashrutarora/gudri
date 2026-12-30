// The whole quilt: where every piece lies, what to cut, and how much fabric that takes. Sizes are in the quilt's own unit.
import { patches, area, EPS } from './block.js'

export const UNITS = {
  in: { seam: 0.25, wof: 42, fine: 8, over: 4, spare: 10, binding: 2.5, mark: '″', big: 'yd', per: 36, step: 8 },
  cm: { seam: 0.75, wof: 107, fine: 10, over: 10, spare: 10, binding: 6.5, mark: ' cm', big: 'm', per: 100, step: 10 },
}
const up = (v, k) => Math.ceil(v * k - 1e-6) / k
export const cellKey = (r, c) => r + ',' + c
/** Every place a block goes. On point, blocks stand on their corners and extra ones fill the gaps between rows. */
export function spots(q) {
  const out = [], s = q.size, w = q.set === 'point' ? 0 : q.sash.w
  if (q.set !== 'point') { for (let r = 0; r < q.rows; r++) for (let c = 0; c < q.cols; c++) out.push({ key: cellKey(r, c), r, c, x: c * (s + w) + s / 2, y: r * (s + w) + s / 2, tilt: 0 }) }
  else { const d = s * Math.SQRT2; for (let r = 0; r < 2 * q.rows - 1; r++) for (let c = 0; c < q.cols - (r % 2); c++) out.push({ key: cellKey(r, c), r, c, x: c * d + (r % 2 ? d : d / 2), y: r * d / 2 + d / 2, tilt: 45 }) }
  return out
}
export function middleSize(q) {
  if (q.set === 'point') { const d = q.size * Math.SQRT2; return [q.cols * d, q.rows * d] }
  return [q.cols * q.size + (q.cols - 1) * q.sash.w, q.rows * q.size + (q.rows - 1) * q.sash.w]
}
export function fullSize(q) { const b = q.borders.reduce((t, x) => t + 2 * x.w, 0), [w, h] = middleSize(q); return [w + b, h + b] }
export const cellOf = (q, k) => q.cells[k] ?? { b: 0, r: 0 }

/** Every finished piece: { poly (in place), own (as it lies in its block, which sets the grain), fabric, spot, key }. */
export function layout(q) {
  const out = [], b = q.borders.reduce((t, x) => t + x.w, 0), s = q.size
  const rect = (x, y, w, h, fabric, kind) => { const own = [[0, 0], [w, 0], [w, h], [0, h]]; out.push({ poly: own.map(([a, c]) => [a + x, c + y]), own, fabric, kind }) }
  for (const p of spots(q)) {
    const cell = cellOf(q, p.key), block = q.blocks[cell.b] ?? q.blocks[0], a = ((cell.r * 90 + p.tilt) * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a), k = s / block.n
    for (const t of patches(block)) {
      const own = t.poly.map(([x, y]) => [x * k, y * k])
      out.push({ own, poly: own.map(([x, y]) => { const u = x - s / 2, v = y - s / 2; return [b + p.x + u * co - v * si, b + p.y + u * si + v * co] }), fabric: cell.paint?.[t.key] ?? t.fabric, spot: p.key, key: t.key, kind: 'block' })
    }
  }
  if (q.set === 'point') {
    const d = s * Math.SQRT2, [W, H] = middleSize(q), h = d / 2, tri = (...p) => { const x = Math.min(...p.map((v) => v[0])), y = Math.min(...p.map((v) => v[1])); out.push({ poly: p.map(([u, v]) => [u + b, v + b]), own: p.map(([u, v]) => [u - x, v - y]), fabric: q.edge, kind: 'edge' }) }
    for (let c = 1; c < q.cols; c++) { tri([c * d - h, 0], [c * d + h, 0], [c * d, h]); tri([c * d + h, H], [c * d - h, H], [c * d, H - h]) }
    for (let r = 1; r < q.rows; r++) { tri([0, r * d + h], [0, r * d - h], [h, r * d]); tri([W, r * d - h], [W, r * d + h], [W - h, r * d]) }
    tri([0, 0], [h, 0], [0, h]); tri([W, 0], [W, h], [W - h, 0]); tri([W, H], [W - h, H], [W, H - h]); tri([0, H], [0, H - h], [h, H])
  } else if (q.sash.w > 0) {
    const w = q.sash.w, t = s + w
    for (let r = 0; r < q.rows; r++) for (let c = 0; c < q.cols; c++) {
      if (c < q.cols - 1) rect(b + c * t + s, b + r * t, w, s, q.sash.f, 'sash')
      if (r < q.rows - 1) rect(b + c * t, b + r * t + s, s, w, q.sash.f, 'sash')
      if (c < q.cols - 1 && r < q.rows - 1) rect(b + c * t + s, b + r * t + s, w, w, q.sash.post, 'post')
    }
  }
  let [w, h] = middleSize(q), o = b
  for (const x of q.borders) {
    if (!(x.w > 0)) continue
    rect(o - x.w, o, x.w, h, x.f, 'border'); rect(o + w, o, x.w, h, x.f, 'border')
    rect(o - x.w, o - x.w, w + 2 * x.w, x.w, x.f, 'border'); rect(o - x.w, o + h, w + 2 * x.w, x.w, x.f, 'border')
    o -= x.w; w += 2 * x.w; h += 2 * x.w
  }
  return out
}

const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), near = (a, b) => Math.abs(a - b) < 1e-4
/** How a piece is cut: rectangles and right triangles with a ruler, anything else from a template. */
export function shapeOf(p, seam, fine) {
  const side = p.map((a, i) => len(a, p[(i + 1) % p.length])), square = (i) => { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length]; return Math.abs((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) < 1e-4 }
  if (p.length === 4 && [0, 1, 2, 3].every(square)) { const [a, b] = [side[0], side[1]].sort((x, y) => x - y); return { type: 'rect', a, b, w: b + 2 * seam, h: a + 2 * seam, per: 1 } }
  if (p.length === 3) {
    const i = [0, 1, 2].find(square)
    if (i !== undefined && near(side[i], side[(i + 2) % 3])) {
      const c = p[(i + 1) % 3], d = p[i], flat = near(c[0], d[0]) || near(c[1], d[1]), leg = side[i], long = leg * Math.SQRT2
      // Two from a square when the short sides follow the threads, four when the long side does. Either way no stretchy edge lands on the outside.
      if (flat) { const s = up(leg + seam * (2 + Math.SQRT2), fine); return { type: 'half', a: leg, b: leg, w: s, h: s, per: 2 } }
      const e = p[(i + 2) % 3]
      if (near(c[0], e[0]) || near(c[1], e[1])) { const s = up(long + seam * (2 + 2 * Math.SQRT2), fine); return { type: 'quarter', a: long, b: long, w: s, h: s, per: 4 } }
    }
  }
  const big = grow(p, seam), xs = big.map((v) => v[0]), ys = big.map((v) => v[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys)
  return { type: 'template', poly: p, sign: signature(p), w: up(w, fine), h: up(h, fine), per: 1 }
}
/** The piece with its seam allowance. Sharp points are blunted so they do not run on forever. */
export function grow(p, d) {
  const out = []
  for (let i = 0; i < p.length; i++) {
    const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length], l = len(a, b), m = len(b, c)
    const n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l], o = [(c[1] - b[1]) / m, (b[0] - c[0]) / m], k = 1 + n[0] * o[0] + n[1] * o[1], v = [(n[0] + o[0]) / k, (n[1] + o[1]) / k], s = Math.hypot(...v)
    if (s <= 2.7) out.push([b[0] + v[0] * d, b[1] + v[1] * d])
    else { // where each long edge crosses the blunt end
      const t = [v[0] / s, v[1] / s], u = [t[1], -t[0]], far = 2.7, cut = (q) => { const w = (1 - far * (t[0] * q[0] + t[1] * q[1])) / (u[0] * q[0] + u[1] * q[1]); return [b[0] + (t[0] * far + u[0] * w) * d, b[1] + (t[1] * far + u[1] * w) * d] }
      out.push(cut(n), cut(o))
    }
  }
  return out
}
/** Sides and corners read around the piece, the same however it is turned. A mirrored piece reads differently. */
export function signature(p) {
  const n = p.length, part = p.map((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], t = Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])); return len(b, c).toFixed(2) + '<' + Math.round((t * 180) / Math.PI) })
  return p.map((_, i) => [...part.slice(i), ...part.slice(0, i)].join(' ')).sort()[0]
}
export const mirrored = (p) => p.map(([x, y]) => [-x, y]).reverse()

/** Lays pieces side by side in strips cut across the fabric, tallest first. */
export function strips(items, width) {
  const all = [], rows = [], tooBig = []
  for (const it of items) { let { w, h } = it; if (it.type !== 'template' && h > w) [w, h] = [h, w]; if (w > width + EPS && h <= width + EPS) [w, h] = [h, w]; if (w > width + EPS) { tooBig.push(it); continue } all.push({ it, w, h, n: it.cuts }) }
  all.sort((a, b) => b.h - a.h || b.w - a.w)
  for (const a of all) {
    let n = a.n
    for (const r of rows) { if (!n) break; const k = Math.min(n, Math.floor((width - r.used + 1e-6) / a.w)); if (k > 0) { r.parts.push({ it: a.it, w: a.w, h: a.h, n: k }); r.used += k * a.w; n -= k } }
    while (n > 0) { const k = Math.min(n, Math.floor((width + 1e-6) / a.w)); rows.push({ h: a.h, used: k * a.w, parts: [{ it: a.it, w: a.w, h: a.h, n: k }] }); n -= k }
  }
  const same = new Map()
  for (const r of rows) { const k = r.h + '|' + r.parts.map((p) => p.it.id + 'x' + p.n).join(); if (same.has(k)) same.get(k).times++; else same.set(k, { ...r, times: 1 }) }
  return { rows: [...same.values()], length: rows.reduce((t, r) => t + r.h, 0), tooBig }
}
/** Whole strips for long pieces: laid end to end and joined when one strip is too short. */
function runs(lengths, width, join) {
  if (lengths.every((l) => l <= width + EPS)) { const free = []; for (const l of [...lengths].sort((a, b) => b - a)) { const i = free.findIndex((f) => f >= l - EPS); if (i < 0) free.push(width - l); else free[i] -= l } return { n: free.length, joined: false } }
  return { n: Math.ceil(lengths.reduce((a, b) => a + b, 0) / (width - join) - 1e-9), joined: true }
}

export const letter = (i) => (i > 25 ? 'A' : '') + String.fromCharCode(65 + (i % 26))
/** Everything needed to cut the quilt. */
export function plan(q) {
  const u = UNITS[q.unit], seam = q.seam, width = q.wof, all = layout(q), fabrics = q.fabrics.map(() => ({ items: [], long: [], pieces: 0, area: 0 })), index = new Map()
  for (const p of all) {
    const f = fabrics[p.fabric] ?? fabrics[0]; f.pieces++; f.area += Math.abs(area(p.poly))
    if (p.kind === 'border') { const [w, h] = [p.own[2][0], p.own[2][1]].sort((a, b) => a - b); let g = f.long.find((l) => near(l.h, w + 2 * seam)); if (!g) f.long.push((g = { kind: 'border', h: w + 2 * seam, lengths: [] })); g.lengths.push(h + 2 * seam); continue }
    const s = shapeOf(p.own, seam, u.fine), back = s.type === 'template' ? signature(mirrored(p.own)) : ''
    const k = (p.fabric in fabrics ? p.fabric : 0) + '|' + s.type + '|' + (s.type === 'template' ? [s.sign, back].sort()[0] : s.a.toFixed(3) + 'x' + s.b.toFixed(3))
    let it = index.get(k); if (!it) { it = { ...s, id: index.size, need: 0, reversed: 0 }; index.set(k, it); f.items.push(it) }
    p.it = it; it.need++; if (s.type === 'template' && s.sign !== it.sign) it.reversed++
  }
  const [W, H] = fullSize(q), bind = { kind: 'binding', h: q.binding.w, lengths: [2 * (W + H) + (q.unit === 'in' ? 10 : 25)] }
  if (q.binding.w > 0) fabrics[q.binding.f]?.long.push(bind)
  const out = fabrics.map((f, i) => {
    for (const it of f.items) it.cuts = Math.ceil(it.need / it.per)
    f.items.sort((a, b) => b.h - a.h || b.w - a.w)
    f.items.forEach((it, k) => (it.label = letter(i) + (k + 1)))
    for (const l of f.long) { const r = runs(l.lengths, width, l.kind === 'binding' ? l.h : 2 * seam); l.n = r.n; l.joined = r.joined }
    const s = strips(f.items, width), length = s.length + f.long.reduce((t, l) => t + l.n * l.h, 0)
    return { ...f, index: i, ...s, length, buy: up((length * (1 + q.spare / 100)) / u.per, u.step) }
  })
  return { size: [W, H], count: all.length, pieces: all, fabrics: out, backing: backing(W + 2 * u.over, H + 2 * u.over, width, seam, u) }
}
export function backing(w, h, width, seam, u) {
  const way = (across, down) => { const n = across <= width + EPS ? 1 : Math.ceil(across / (width - 2 * seam) - 1e-9); return { n, each: down, length: n * down } }
  const a = way(w, h), b = way(h, w), best = b.length < a.length - EPS ? { ...b, seams: 'across' } : { ...a, seams: 'down' }
  return { w, h, ...best, buy: up(best.length / u.per, u.step) }
}

/** Block sizes near this one that give pieces easy to find on a ruler. */
export function easySizes(q) {
  const k = q.unit === 'in' ? 4 : 2, ok = (s, n) => near((s / n) * k, Math.round((s / n) * k)), ns = [...new Set(spots(q).map((p) => (q.blocks[cellOf(q, p.key).b] ?? q.blocks[0]).n))]
  const good = (s) => ns.every((n) => ok(s, n)); if (good(q.size)) return null
  const out = []; for (let i = 1; i <= 400 && out.length < 2; i++) for (const s of [q.size - i / k, q.size + i / k]) { const t = Math.round(s * k) / k; if (t >= 2 && good(t) && out.length < 2 && !out.includes(t)) out.push(t) }
  return out.sort((a, b) => a - b)
}

const SPECKS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞']
/** 5.875 is 5⅞″. Sizes between the eighths go to the nearest sixteenth and are marked "about". */
export function show(v, unit) {
  if (unit === 'cm') return String(Math.round(v * 10) / 10) + ' cm'
  const e = Math.round(v * 8); if (Math.abs(v * 8 - e) < 0.02) { const w = Math.floor(e / 8), f = SPECKS[e % 8]; return (w || !f ? w : '') + f + '″' }
  const s = Math.round(v * 16), w = Math.floor(s / 16); return s % 2 ? (w ? w + ' ' : '') + (s % 16) + '/16″' : show(s / 16, unit)
}
export function amount(v, unit) { if (unit === 'cm') return v.toFixed(1) + ' m'; const e = Math.round(v * 8), w = Math.floor(e / 8), f = SPECKS[e % 8]; return (w || !f ? w : '') + f + (v > 1 ? ' yards' : ' yard') }

export const FABRICS = [['Undyed', '#ece4d3'], ['Indigo', '#27386b'], ['Madder', '#b03a2e'], ['Turmeric', '#e0a02f'], ['Pale blue', '#a9bfd6'], ['Leaf', '#4c6b46']]
export function fresh(unit = 'in') {
  const u = UNITS[unit]
  return { v: 1, name: 'My quilt', unit, size: unit === 'in' ? 12 : 30, rows: 5, cols: 4, set: 'straight', edge: 1, cells: {}, sash: { w: 0, f: 0, post: 2 }, borders: [], binding: { w: u.binding, f: 1 }, seam: u.seam, wof: u.wof, spare: u.spare, fabrics: FABRICS.map(([name, color]) => ({ name, color })), blocks: [] }
}
/** Checks a quilt that came from a file or a link. Returns null when it is not one. */
export function clean(d) {
  try {
    const num = (v, lo, hi, or) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : or), text = (v, n) => String(v ?? '').slice(0, n), whole = (v, lo, hi, or) => Math.round(num(v, lo, hi, or))
    if (!d || typeof d !== 'object' || !Array.isArray(d.blocks) || !d.blocks.length || !Array.isArray(d.fabrics) || !d.fabrics.length) return null
    const unit = d.unit === 'cm' ? 'cm' : 'in', b = fresh(unit), k = unit === 'cm' ? 2.54 : 1, nf = Math.min(30, d.fabrics.length), f = (v, or = 0) => whole(v, 0, nf - 1, Math.min(or, nf - 1))
    const fabrics = d.fabrics.slice(0, 30).map((x) => ({ name: text(x.name, 40), color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#888888', ...(typeof x.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(x.photo) && x.photo.length < 4e5 ? { photo: x.photo, wide: num(x.wide, 0.5, 200, 8) } : {}), ...(x.have > 0 ? { have: num(x.have, 0, 999, 0) } : {}) }))
    const blocks = d.blocks.slice(0, 60).map((x) => { const n = whole(x.n, 1, 16, 4), lines = (Array.isArray(x.lines) ? x.lines : []).slice(0, 300).filter((l) => Array.isArray(l) && l.length === 4 && l.every((v) => Number.isFinite(v) && v >= 0 && v <= n)), o = { name: text(x.name, 40), n, lines, fill: {} }; for (const p of patches(o)) o.fill[p.key] = f(x.fill?.[p.key]); return o })
    const q = { ...b, name: text(d.name, 60), size: num(d.size, 2 * k, 60 * k, b.size), rows: whole(d.rows, 1, 20, 5), cols: whole(d.cols, 1, 20, 4), set: d.set === 'point' ? 'point' : 'straight', edge: f(d.edge), sash: { w: num(d.sash?.w, 0, 12 * k, 0), f: f(d.sash?.f), post: f(d.sash?.post) }, borders: (Array.isArray(d.borders) ? d.borders : []).slice(0, 5).map((x) => ({ w: num(x.w, 0, 20 * k, 2 * k), f: f(x.f) })), binding: { w: num(d.binding?.w, 0, 6 * k, b.binding.w), f: f(d.binding?.f) }, seam: num(d.seam, 0.1 * k, 1 * k, b.seam), wof: num(d.wof, 10 * k, 130 * k, b.wof), spare: num(d.spare, 0, 100, 10), fabrics, blocks, cells: {} }
    for (const p of spots(q)) { const c = d.cells?.[p.key]; if (!c) continue; const e = { b: whole(c.b, 0, blocks.length - 1, 0), r: whole(c.r, 0, 3, 0) }, keys = new Set(patches(blocks[e.b]).map((t) => t.key)), paint = Object.entries(c.paint ?? {}).filter(([t]) => keys.has(t)); if (paint.length) e.paint = Object.fromEntries(paint.map(([t, v]) => [t, f(v)])); q.cells[p.key] = e }
    return q
  } catch { return null }
}
