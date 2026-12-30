// Pictures of blocks, quilts, cutting strips and templates.
import { patches, middle } from './block.js'
import { layout, fullSize, grow } from './quilt.js'

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const f2 = (v) => +v.toFixed(3), pts = (p) => p.map(([x, y]) => f2(x) + ',' + f2(y)).join(' ')
const bright = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 }
export const on = (c) => (bright(c) > 140 ? '#1b2133' : '#ffffff')

let serial = 0
/** Fill styles for an SVG in which one unit of drawing is one unit of cloth. */
function fills(fabrics, used, scale = 1) {
  const tag = 'f' + ++serial + '-', defs = [...used].filter((i) => fabrics[i]?.photo).map((i) => { const w = f2(fabrics[i].wide * scale); return `<pattern id="${tag}${i}" width="${w}" height="${w}" patternUnits="userSpaceOnUse"><image href="${fabrics[i].photo}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid slice"/></pattern>` }).join('')
  return { defs: defs && `<defs>${defs}</defs>`, of: (i) => { const f = fabrics[i] ?? fabrics[0]; return f.photo ? `url(#${tag}${i})` : f.color } }
}
export function blockSvg(b, fabrics, size, labels) {
  const all = patches(b), k = size / b.n, p = fills(fabrics, new Set(all.map((t) => t.fabric)), 1 / k), u = b.n / 100
  const text = labels ? all.map((t) => { const [x, y] = middle(t.poly), l = labels.get(t.key); if (!l) return ''; const s = Math.min(5.2, 2.6 * Math.sqrt(Math.abs(room(t.poly))) / u / 6) * u; return `<text x="${f2(x)}" y="${f2(y + s * 0.35)}" font-size="${f2(s)}" text-anchor="middle" fill="${on(fabrics[t.fabric].color)}" ${fabrics[t.fabric].photo ? `stroke="${on(fabrics[t.fabric].color) === '#ffffff' ? '#1b2133' : '#ffffff'}" stroke-width="${f2(s / 6)}" paint-order="stroke"` : ''}>${l}</text>` }).join('') : ''
  return `<svg viewBox="${-u} ${-u} ${b.n + 2 * u} ${b.n + 2 * u}" aria-hidden="true">${p.defs}${all.map((t) => `<polygon points="${pts(t.poly)}" fill="${p.of(t.fabric)}" stroke="#1b2133" stroke-opacity=".45" stroke-width="${f2(u * 0.7)}" stroke-linejoin="round"/>`).join('')}${text}</svg>`
}
const room = (p) => { const x = p.map((v) => v[0]), y = p.map((v) => v[1]); return (Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y)) }

const photos = new Map()
/** Loads fabric photos, then calls back once when any new one is ready. */
export function ready(fabrics, then) {
  for (const f of fabrics) if (f.photo && !photos.has(f.photo)) { const i = new Image(); photos.set(f.photo, null); i.onload = () => { const s = Math.min(i.width, i.height), c = document.createElement('canvas'); c.width = c.height = s; c.getContext('2d').drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, s, s); photos.set(f.photo, c); then() }; i.src = f.photo }
}
export function paintQuilt(ctx, q, k, { cursor, hot } = {}) {
  const all = layout(q), [w, h] = fullSize(q), seams = Math.max(0.6, k * 0.03), style = q.fabrics.map((f) => { const c = f.photo && photos.get(f.photo); if (!c) return f.color; const p = ctx.createPattern(c, 'repeat'), s = (f.wide * k) / c.width; p.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0])); return p })
  const trace = (p) => { ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k))); ctx.closePath() }
  ctx.lineJoin = 'round'
  for (const p of all) { const s = style[p.fabric] ?? style[0]; trace(p.poly); ctx.fillStyle = s; ctx.fill(); ctx.strokeStyle = s; ctx.lineWidth = 0.7; ctx.stroke() }
  ctx.strokeStyle = 'rgba(20,22,35,.3)'; ctx.lineWidth = seams; for (const p of all) { trace(p.poly); ctx.stroke() }
  if (q.binding.w > 0) { const b = Math.max(2, (q.unit === 'in' ? 0.4 : 1) * k); ctx.strokeStyle = style[q.binding.f] ?? style[0]; ctx.lineWidth = b; ctx.strokeRect(b / 2, b / 2, w * k - b, h * k - b) }
  const ring = (key, color) => { const mine = all.filter((p) => p.spot === key); if (!mine.length) return; const xs = mine.flatMap((p) => p.poly), corners = q.set === 'point' ? [xs.reduce((a, b) => (b[1] < a[1] ? b : a)), xs.reduce((a, b) => (b[0] > a[0] ? b : a)), xs.reduce((a, b) => (b[1] > a[1] ? b : a)), xs.reduce((a, b) => (b[0] < a[0] ? b : a))] : [[Math.min(...xs.map((v) => v[0])), Math.min(...xs.map((v) => v[1]))], [Math.max(...xs.map((v) => v[0])), Math.min(...xs.map((v) => v[1]))], [Math.max(...xs.map((v) => v[0])), Math.max(...xs.map((v) => v[1]))], [Math.min(...xs.map((v) => v[0])), Math.max(...xs.map((v) => v[1]))]]; trace(corners); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke() }
  if (hot) ring(hot, '#27386b'); if (cursor) ring(cursor, '#a12b20')
  return all
}

/** One strip of each kind, drawn across the width of the fabric. */
export function stripSvg(f, q) {
  if (!f.rows.length) return ''
  const W = q.wof, k = 1000 / (W * 1.09), side = W * 0.09 * k, color = q.fabrics[f.index].color, ink = on(color), out = []; let y = 0
  for (const r of f.rows) {
    const h = Math.max(r.h * k, 24); let x = side
    out.push(`<text x="0" y="${f2(y + h / 2 + 5)}" font-size="16" fill="#39415a">${r.times} ×</text><rect x="${f2(side)}" y="${f2(y)}" width="${f2(W * k)}" height="${f2(h)}" fill="${color}" fill-opacity=".28" stroke="#8a90a0" stroke-dasharray="5 4"/>`)
    for (const p of r.parts) for (let i = 0; i < p.n; i++) {
      const w = p.w * k, ph = Math.max(p.h * k, r.h === p.h ? h : 0), t = p.it.type, l = f2(x), a = f2(y), m = f2(x + w), b = f2(y + ph), s = Math.min(17, w / 2.4, ph * 0.7)
      out.push(`<rect x="${l}" y="${a}" width="${f2(w)}" height="${f2(ph)}" fill="${color}" stroke="${ink}" stroke-opacity=".75"/>${t === 'half' || t === 'quarter' ? `<path d="M${l} ${b}L${m} ${a}${t === 'quarter' ? `M${l} ${a}L${m} ${b}` : ''}" stroke="${ink}" stroke-opacity=".75"/>` : ''}${s > 7 ? `<text x="${f2(x + w * (t === 'half' ? 0.32 : 0.5))}" y="${f2(y + ph * (t === 'half' ? 0.32 : t === 'quarter' ? 0.25 : 0.5) + s * 0.36)}" font-size="${f2(s)}" text-anchor="middle" fill="${ink}">${p.it.label}</text>` : ''}`); x += w
    }
    y += h + 9
  }
  return `<svg viewBox="0 0 1000 ${f2(y)}" role="img" aria-label="How the pieces lie on each strip">${out.join('')}</svg>`
}

/** How a template too big for one sheet is shared out. Neighbouring sheets overlap, so they can be laid over each other and taped. */
export function sheets(w, h, limit, lap) {
  const cuts = (l, m) => { if (l <= m + 1e-9) return [[0, l]]; const n = Math.ceil((l - lap) / (m - lap) - 1e-9), s = (l - lap) / n; return Array.from({ length: n }, (_, i) => [i * s, s + lap]) }
  return cuts(h, limit[1]).flatMap(([y, b]) => cuts(w, limit[0]).map(([x, a]) => ({ x, y, w: a, h: b })))
}
/** A template at its true size, one picture for each sheet. The solid line is for scissors, the dashed one is the seam. */
export function templateSvg(it, q) {
  const t = q.unit === 'in' ? 1 : 2.54, pad = 0.03 * t, limit = [7.1 * t, 9 * t], lap = 0.5 * t, big = grow(it.poly, q.seam), xs = big.map((v) => v[0]), ys = big.map((v) => v[1]), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x, h = Math.max(...ys) + pad - y
  const flip = sheets(h, w, limit, lap).length < sheets(w, h, limit, lap).length, all = flip ? sheets(h, w, limit, lap) : sheets(w, h, limit, lap), [cx, cy] = middle(it.poly), s = Math.min(0.3 * t, Math.min(w, h) * 0.2)
  const art = `<g transform="${flip ? `translate(${f2(h)} 0) rotate(90) ` : ''}translate(${f2(-x)} ${f2(-y)})"><polygon points="${pts(big)}" fill="#fff" stroke="#000" stroke-width="${0.015 * t}"/><polygon points="${pts(it.poly)}" fill="none" stroke="#000" stroke-width="${0.012 * t}" stroke-dasharray="${0.08 * t} ${0.05 * t}"/><text x="${f2(cx)}" y="${f2(cy)}" font-size="${f2(s)}" text-anchor="middle">${it.label}</text><path d="M${f2(cx)} ${f2(cy + s * 0.4)}v${f2(s * 1.6)}m${f2(-s * 0.2)} ${f2(-s * 0.3)}l${f2(s * 0.2)} ${f2(s * 0.3)}l${f2(s * 0.2)} ${f2(-s * 0.3)}" fill="none" stroke="#000" stroke-width="${0.012 * t}"/></g>`
  // Grey lines show where the next sheet's edge lies.
  const [W, H] = flip ? [h, w] : [w, h], xe = new Set(), ye = new Set(); for (const p of all) { for (const v of [p.x, p.x + p.w]) if (v > 1e-6 && v < W - 1e-6) xe.add(v); for (const v of [p.y, p.y + p.h]) if (v > 1e-6 && v < H - 1e-6) ye.add(v) }
  const marks = [...[...xe].map((v) => `M${f2(v)} 0V${f2(H)}`), ...[...ye].map((v) => `M0 ${f2(v)}H${f2(W)}`)].join('')
  return all.map((p, i) => `<svg width="${f2(p.w)}${q.unit}" height="${f2(p.h)}${q.unit}" viewBox="${f2(p.x)} ${f2(p.y)} ${f2(p.w)} ${f2(p.h)}" role="img" aria-label="Template ${it.label}${all.length > 1 ? `, sheet ${i + 1} of ${all.length}` : ''}">${art}${marks ? `<path d="${marks}" stroke="#777" stroke-width="${0.01 * t}" stroke-dasharray="${0.03 * t} ${0.05 * t}"/>` : ''}</svg>`)
}
export const swatch = (f) => `<span class="sw" style="background-color:${f.color}${f.photo ? `;background-image:url(${f.photo})` : ''}"></span>`
