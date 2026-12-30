// The cutting plan in words, shared by the screen and the printed pattern.
import { plan, show, amount, letter, UNITS, cellOf, spots } from './quilt.js'
import { esc, swatch, stripSvg, templateSvg, blockSvg, paintQuilt } from './draw.js'

const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`
const size = (a, b, u) => (Math.abs(a - b) < 1e-6 ? show(a, u) + ' square' : `${show(a, u)} × ${show(b, u)}`)
function part(p, u) {
  const { it, n } = p, l = ` <b>${it.label}</b>`
  if (it.type === 'template') return `${n} of template${l}`
  if (it.type === 'half') return `${many(n, 'square')} ${show(it.w, u)}, ${n === 1 ? "" : "each "}cut corner to corner once, for ${n * 2} triangles${l}`
  if (it.type === 'quarter') return `${many(n, 'square')} ${show(it.w, u)}, ${n === 1 ? "" : "each "}cut corner to corner both ways, for ${n * 4} triangles${l}`
  return Math.abs(it.w - it.h) < 1e-6 ? `${many(n, 'square')} ${show(it.w, u)}${l}` : `${many(n, 'piece')} ${show(it.h, u)} × ${show(it.w, u)}${l}`
}
function steps(f, q) {
  const u = q.unit, out = []
  for (const l of f.long) {
    if (l.kind === 'binding') { out.push(`Cut ${many(l.n, 'strip')} ${show(l.h, u)} wide for the binding, and join them into one long strip.`); continue }
    const n = new Map(); for (const v of l.lengths) n.set(show(v, u), (n.get(show(v, u)) ?? 0) + 1)
    out.push(`Cut ${many(l.n, 'strip')} ${show(l.h, u)} wide for the border.${l.joined ? ' Join them end to end.' : ''} Cut into lengths: ${[...n].map(([s, c]) => `${c} at ${s}`).join(', ')}.`)
  }
  for (const r of f.rows) out.push(`Cut ${many(r.times, 'strip')} ${show(r.h, u)} wide. From ${r.times === 1 ? 'it' : 'each'}:<ul>${r.parts.map((p) => `<li>${part(p, u)}</li>`).join('')}</ul>`)
  for (const it of f.tooBig) out.push(`<span class="err">${many(it.need, 'piece')} ${size(it.w, it.h, u)} (${it.label}) will not fit on this fabric. Use wider fabric or smaller blocks.</span>`)
  return `<ol>${out.map((s) => `<li>${s}</li>`).join('')}</ol>`
}

export function cutting(q, paper = false) {
  const p = plan(q), u = q.unit, U = UNITS[u], used = p.fabrics.filter((f) => f.length > 0 || f.tooBig.length), temps = used.flatMap((f) => f.items.filter((i) => i.type === 'template')), b = p.backing
  const stock = (f) => { const h = q.fabrics[f.index].have; if (!h) return ''; return h >= f.buy ? '<span class="ok">Enough</span>' : `<span class="short">${amount(Math.ceil((f.buy - h) * U.step - 1e-6) / U.step, u)} short</span>` }
  const head = paper ? '' : `<div class="opts">${[['wof', `Fabric width, ${u}`, q.wof], ['seam', `Seam allowance, ${u}`, q.seam], ['spare', 'Extra, %', q.spare]].map(([k, l, v]) => `<label class="field">${l}<input data-set="${k}" type="number" step="any" min="0" value="${v}"></label>`).join('')}</div>`
  const top = `<h2>Fabric to buy</h2><p class="lead">Finished size ${show(p.size[0], u)} × ${show(p.size[1], u)}, from ${p.count.toLocaleString('en')} pieces. Amounts are for fabric ${show(q.wof, u)} wide after cutting off the edges, with ${q.spare}% extra.</p>${head}
<table><thead><tr><th>Fabric</th><th class="hide r">Pieces</th><th class="r">Buy</th>${paper ? '' : `<th class="r">I have (${U.big})</th><th></th>`}</tr></thead><tbody>
${used.map((f) => `<tr><td>${swatch(q.fabrics[f.index])}${letter(f.index)}. ${esc(q.fabrics[f.index].name)}</td><td class="hide r">${f.pieces}</td><td class="r"><b>${amount(f.buy, u)}</b></td>${paper ? '' : `<td class="r"><input class="num" type="number" min="0" step="any" data-have="${f.index}" value="${q.fabrics[f.index].have ?? ''}" aria-label="Amount you have of ${esc(q.fabrics[f.index].name)}"></td><td>${stock(f)}</td>`}</tr>`).join('')}
<tr><td>Backing<br><span class="note">${b.n === 1 ? 'One length' : `${b.n} lengths`} of ${show(b.each, u)}${b.n > 1 ? `, joined with seams running ${b.seams === 'down' ? 'top to bottom' : 'side to side'}` : ''}</span></td><td class="hide"></td><td class="r"><b>${amount(b.buy, u)}</b></td>${paper ? '' : '<td></td><td></td>'}</tr>
<tr><td>Wadding</td><td class="hide"></td><td class="r"><b>${show(b.w, u)} × ${show(b.h, u)}</b></td>${paper ? '' : '<td></td><td></td>'}</tr></tbody></table>`
  const list = `<h2>What to cut</h2><p class="lead">Cut strips across the full width of the fabric, then cut the pieces from the strips. All sizes include the ${show(q.seam, u)} seam allowance.${used.some((f) => f.long.some((l) => l.kind === 'border')) ? ' Measure your quilt before cutting the borders to length, because sewing often makes it a little smaller.' : ''}</p>${used.map((f) => `<div class="cloth"><h3>${swatch(q.fabrics[f.index])}${letter(f.index)}. ${esc(q.fabrics[f.index].name)}</h3>${steps(f, q)}${stripSvg(f, q)}</div>`).join('')}`
  const inch = u === 'in' ? 1 : 5, check = `<figure><svg width="${inch}${u}" height="${inch}${u}" viewBox="0 0 10 10" role="img" aria-label="Test square"><rect x=".05" y=".05" width="9.9" height="9.9" fill="none" stroke="#000" stroke-width=".1"/></svg><figcaption>Check: this square must measure ${show(inch, u)}. If not, print at 100% or “actual size”.</figcaption></figure>`
  const t = temps.length ? `<h2 class="page">Templates</h2><p class="lead">${paper ? '' : 'Use “Print pattern” to print these at full size. '}Cut on the solid line and sew on the dashed line. Line the arrow up with the threads of the fabric.</p><div class="temps">${check}${temps.flatMap((it) => { const all = templateSvg(it, q); return all.map((s, i) => `<figure>${s}<figcaption><b>${it.label}</b>: cut ${it.need - it.reversed}${it.reversed ? `, and ${it.reversed} with the template turned over` : ''}.${all.length > 1 ? ` Sheet ${i + 1} of ${all.length}. Lay the sheets over each other so the dotted lines match, and tape them.` : ''}</figcaption></figure>`) }).join('')}</div>` : ''
  return { top, list, temps: t, plan: p }
}

export function pattern(q) {
  const c = cutting(q, true), cnv = document.createElement('canvas'), k = 1400 / Math.max(...c.plan.size); cnv.width = c.plan.size[0] * k; cnv.height = c.plan.size[1] * k; paintQuilt(cnv.getContext('2d'), q, k)
  const uses = new Map(); for (const s of spots(q)) { const b = cellOf(q, s.key).b; uses.set(b, (uses.get(b) ?? 0) + 1) }
  // Labels come from pieces in their usual colours, not ones recoloured in place.
  const label = new Map(); for (const p of c.plan.pieces) if (p.spot && p.it) { const e = cellOf(q, p.spot); if (!(e.paint && p.key in e.paint)) { if (!label.has(e.b)) label.set(e.b, new Map()); label.get(e.b).set(p.key, p.it.label) } }
  const others = [['sash', 'Strips between blocks'], ['post', 'Squares where strips meet'], ['edge', 'Triangles around the edge']].map(([kind, t]) => { const l = [...new Set(c.plan.pieces.filter((p) => p.kind === kind).map((p) => p.it.label))]; return l.length ? `<p>${t}: <b>${l.join(', ')}</b></p>` : '' }).join('')
  const recoloured = Object.values(q.cells).some((e) => e.paint) ? '<p>Some blocks have pieces in other fabrics. Follow the picture on the first page for those.</p>' : ''
  return `<h1>${esc(q.name || 'My quilt')}</h1><img src="${cnv.toDataURL('image/png')}" alt="">${c.top}<h2 class="page">The blocks</h2><p class="lead">The labels match the cutting list.</p><div class="bl">${[...uses].map(([b, n]) => `<figure><h3>${esc(q.blocks[b].name)}: make ${n}</h3>${blockSvg(q.blocks[b], q.fabrics, q.size, label.get(b) ?? new Map())}</figure>`).join('')}</div>${others}${recoloured}${c.list.replace('<h2>', '<h2 class="page">')}${c.temps}`
}
