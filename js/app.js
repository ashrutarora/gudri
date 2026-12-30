import { LIBRARY, patches, inside, pieces, addLine, redraw, four, convex, name as pieceName, middle } from './block.js'
import { fresh, clean, fullSize, spots, cellOf, easySizes, show, UNITS, FABRICS } from './quilt.js'
import { blockSvg, paintQuilt, ready, esc } from './draw.js'
import { cutting, pattern } from './print.js'

const $ = (s) => document.querySelector(s), KEY = 'gudri', copy = structuredClone
let q = clean(load()) ?? starter(), past = [], ahead = [], view = 'quilt', tool = 'place', pen = 'line', block = 0, fabric = 1, editing = -1, cursor = null, hot = null, from = null, over = null, drawn = [], scale = 1

function load() { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
function fromLibrary(name, map) { const b = copy(LIBRARY.find((x) => x.name === name)); for (const k in b.fill) b.fill[k] = map ? map[b.fill[k]] : b.fill[k] % q_fabrics(); return b }
function q_fabrics() { return q?.fabrics.length ?? FABRICS.length }
function starter() {
  const s = fresh(), pick = (n, m) => { const b = copy(LIBRARY.find((x) => x.name === n)); for (const k in b.fill) b.fill[k] = m[b.fill[k]]; return b }
  Object.assign(s, { name: 'Evening stars', rows: 5, cols: 5, blocks: [pick('Sawtooth Star', [0, 1, 2]), pick("Jacob's Ladder", [0, 3, 1])], borders: [{ w: 1.5, f: 2 }, { w: 4, f: 1 }], binding: { w: 2.5, f: 2 } })
  for (const p of spots(s)) s.cells[p.key] = (p.r + p.c) % 2 ? { b: 1, r: p.r % 2 } : { b: 0, r: 0 }
  return s
}

const tap = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'
let timer
function say(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => e.classList.remove('on'), 3200) }
/** Changes the quilt in a way that can be undone. Changes sharing a tag, such as one drag, undo together. */
let last = null
function change(f, tag = null) {
  const before = JSON.stringify(q); f(q); const now = JSON.stringify(q); if (before === now) return
  if (!tag || tag !== last) { past.push(before); if (past.length > 80) past.shift() }
  last = tag; ahead = []; save(now); draw()
}
function save(s = JSON.stringify(q)) { try { localStorage.setItem(KEY, s) } catch { say('This browser has no room left. Save a file to keep your work.') } }
function step(a, b) { if (!a.length) return; b.push(JSON.stringify(q)); q = JSON.parse(a.pop()); last = null; tidy(); save(); draw() }
function tidy() { block = Math.min(block, q.blocks.length - 1); fabric = Math.min(fabric, q.fabrics.length - 1); editing = -1; cursor = hot = null }

// ---- Quilt ----
function drawQuilt() {
  const c = $('#quilt'), wall = $('#wall').getBoundingClientRect(), [w, h] = fullSize(q); if (!wall.width) return
  scale = Math.max(0.5, Math.min((wall.width - 24) / w, (wall.height - 28) / h)); const d = Math.min(3, devicePixelRatio || 1)
  c.width = Math.round(w * scale * d); c.height = Math.round(h * scale * d); c.style.width = w * scale + 'px'; c.style.height = h * scale + 'px'
  ready(q.fabrics, draw); drawn = paintQuilt(c.getContext('2d'), q, scale * d, { hot, cursor: document.activeElement === c ? cursor : null })
  const n = spots(q).length
  $('#facts').innerHTML = `<b>${show(w, q.unit)} × ${show(h, q.unit)}</b>, ${n} block${n === 1 ? '' : 's'}, ${drawn.length.toLocaleString('en')} pieces. ${{ place: `${tap} to place ${esc(q.blocks[block].name)}.`, turn: `${tap} a block to turn it.`, paint: `${tap} any piece, strip or border to make it ${esc(q.fabrics[fabric].name)}.` }[tool]}`
}
const at = (e) => { const r = $('#quilt').getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale; return drawn.find((p) => inside(p.poly, x, y)) }
function act(p, tag) {
  if (!p) return
  if (tool === 'paint') change((q) => {
    if (p.kind === 'sash') q.sash.f = fabric; else if (p.kind === 'post') q.sash.post = fabric; else if (p.kind === 'edge') q.edge = fabric
    else if (p.kind === 'border') { let k = -1; drawn.filter((d) => d.kind === 'border').forEach((d, i) => { if (d === p) k = Math.floor(i / 4) }); const real = q.borders.filter((b) => b.w > 0); if (real[k]) real[k].f = fabric }
    else if (p.key) { const c = copy(cellOf(q, p.spot)), own = patches(q.blocks[c.b]).find((t) => t.key === p.key).fabric; c.paint = { ...c.paint, [p.key]: fabric }; if (own === fabric) delete c.paint[p.key]; if (!Object.keys(c.paint).length) delete c.paint; q.cells[p.spot] = c }
  }, tag)
  else if (p.spot) change((q) => { const c = cellOf(q, p.spot); q.cells[p.spot] = tool === 'turn' ? { ...c, r: (c.r + 1) % 4 } : c.b === block ? c : { b: block, r: 0 } }, tag)
}
{
  const c = $('#quilt'); let drag = null
  c.addEventListener('pointerdown', (e) => { if (e.button) return; drag = 'drag' + e.timeStamp; const p = at(e); cursor = p?.spot ?? cursor; act(p, drag); if (e.pointerType === 'mouse') c.setPointerCapture(e.pointerId) })
  c.addEventListener('pointermove', (e) => { const p = at(e); if (drag && tool !== 'turn' && e.pointerType === 'mouse') act(p, drag); const h = e.pointerType === 'mouse' && tool !== 'paint' ? p?.spot ?? null : null; if (h !== hot) { hot = h; drawQuilt() } })
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => (drag = null))
  c.addEventListener('pointerleave', () => { if (hot) { hot = null; drawQuilt() } })
  c.addEventListener('focus', () => { cursor ??= spots(q)[0].key; if (c.matches(':focus-visible')) drawQuilt() }); c.addEventListener('blur', drawQuilt)
  c.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], all = spots(q), me = all.find((s) => s.key === cursor) ?? all[0]
    if (d) { e.preventDefault(); const far = (s) => { const x = s.x - me.x, y = s.y - me.y, on = x * d[0] + y * d[1]; return on > 1e-6 ? on + 3 * Math.abs(x * d[1] + y * d[0]) : Infinity }, n = all.reduce((a, b) => (far(b) < far(a) ? b : a)); if (far(n) < Infinity) cursor = n.key; drawQuilt() }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (tool === 'paint') { say('Use the Block view to colour with the keyboard.'); return } act(drawn.find((p) => p.spot === me.key)) }
  })
}
for (const i of document.querySelectorAll('[name=tool]')) i.onchange = () => { tool = i.value; drawQuilt() }
$('#fill').onclick = () => change((q) => { for (const s of spots(q)) q.cells[s.key] = { b: block, r: 0 } })
$('#alternate').onclick = () => { if (q.blocks.length < 2) return say('Add another block first.'); const o = q.blocks.length > 2 && block === 0 ? 1 : block === 0 ? 1 : 0; change((q) => { for (const s of spots(q)) q.cells[s.key] = { b: (q.set === 'point' ? s.r : s.r + s.c) % 2 ? o : block, r: 0 } }) }
$('#turns').onclick = (e) => {
  const how = e.target.dataset.turn; if (!how) return
  change((q) => { const all = spots(q), mx = Math.max(...all.map((s) => s.x)) / 2 + all[0].x / 2, my = Math.max(...all.map((s) => s.y)) / 2 + all[0].y / 2
    for (const s of all) { const c = cellOf(q, s.key), odd = (s.r + s.c) % 2; q.cells[s.key] = { ...c, r: { none: 0, every: odd, wheel: [[0, 1], [3, 2]][s.r % 2][s.c % 2], any: Math.floor(Math.random() * 4), barn: (s.y < my ? (s.x < mx ? 0 : 1) : s.x < mx ? 3 : 2) }[how] } } })
}

// ---- Lists used in both views ----
function blockButtons(el) {
  el.innerHTML = q.blocks.map((b, i) => `<button data-i="${i}" aria-pressed="${i === block}">${blockSvg(b, q.fabrics, q.size)}<span>${esc(b.name)}</span></button>`).join('')
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; block = +b.dataset.i; if (view === 'quilt') { tool = 'place'; $('[name=tool][value=place]').checked = true } from = null; draw() }
}
const options = (v) => q.fabrics.map((f, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(f.name)}</option>`).join('')
const paintSw = (f) => `background-color:${f.color}${f.photo ? `;background-image:url(${f.photo})` : ''}`
function drawFabrics() {
  $('#fabrics').innerHTML = q.fabrics.map((f, i) => `<div class="fab ${i === fabric ? 'on' : ''}" data-i="${i}"><button class="sw" style="${paintSw(f)}" data-a="pick" aria-pressed="${i === fabric}" aria-label="Colour with ${esc(f.name)}"></button><input type="text" value="${esc(f.name)}" aria-label="Fabric name" maxlength="40"><button class="plain" data-a="edit" aria-expanded="${i === editing}">${i === editing ? 'Done' : 'Edit'}</button>${i === editing ? `<div class="edit"><label>Colour <input type="color" value="${f.color}"></label><button class="btn" data-a="photo">${f.photo ? 'Change photo' : 'Use a photo'}</button>${f.photo ? `<label>Photo shows <input class="num" type="number" min="0.5" step="any" data-wide value="${f.wide}"> ${q.unit}</label><button class="plain" data-a="plain">Remove photo</button>` : ''}${q.fabrics.length > 1 ? '<button class="plain" data-a="drop">Remove fabric</button>' : ''}</div>` : ''}</div>`).join('')
}
{
  const el = $('#fabrics'), i = (e) => +e.target.closest('.fab').dataset.i
  el.onclick = (e) => {
    const a = e.target.dataset.a; if (!a) return; const k = i(e)
    if (a === 'pick') { fabric = k; tool = 'paint'; $('[name=tool][value=paint]').checked = true; draw() }
    if (a === 'edit') { editing = editing === k ? -1 : k; drawFabrics(); el.querySelector(`[data-i="${k}"] [data-a=edit]`).focus() }
    if (a === 'plain') change((q) => { delete q.fabrics[k].photo; delete q.fabrics[k].wide })
    if (a === 'drop') { editing = -1; change((q) => { q.fabrics.splice(k, 1); const m = (v) => (v === k ? 0 : v > k ? v - 1 : v); q.edge = m(q.edge); q.sash.f = m(q.sash.f); q.sash.post = m(q.sash.post); q.binding.f = m(q.binding.f); for (const b of q.borders) b.f = m(b.f); for (const b of q.blocks) for (const t in b.fill) b.fill[t] = m(b.fill[t]); for (const c of Object.values(q.cells)) for (const t in c.paint) c.paint[t] = m(c.paint[t]); fabric = m(fabric) }) }
    if (a === 'photo') { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = () => f.files[0] && photo(k, f.files[0]); f.click() }
  }
  el.oninput = (e) => { if (e.target.type === 'color') { q.fabrics[i(e)].color = e.target.value; e.target.closest('.fab').querySelector('.sw').style.backgroundColor = e.target.value; drawQuilt() } }
  let was = null; el.addEventListener('focusin', (e) => { if (e.target.type === 'color') was = JSON.stringify(q) })
  el.onchange = (e) => {
    const k = i(e), v = e.target.value
    if (e.target.type === 'color') { if (was) { past.push(was); was = JSON.stringify(q) } last = null; ahead = []; save(); draw() }
    else if ('wide' in e.target.dataset) change((q) => (q.fabrics[k].wide = Math.min(200, Math.max(0.5, +v || 8)))); else change((q) => (q.fabrics[k].name = v.trim() || 'Fabric'))
  }
}
async function photo(k, file) {
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = Math.min(320, s); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, c.width, c.height)
    const one = document.createElement('canvas'); one.width = one.height = 1; const h = one.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, 1, 1); const [x, y, z] = h.getImageData(0, 0, 1, 1).data
    change((q) => Object.assign(q.fabrics[k], { photo: c.toDataURL('image/jpeg', 0.82), wide: q.fabrics[k].wide ?? (q.unit === 'in' ? 8 : 20), color: '#' + [x, y, z].map((v) => v.toString(16).padStart(2, '0')).join('') }))
    say(`Set how much cloth the photo shows, so the print is the right size.`)
  } catch { say('That picture could not be opened. Try a JPEG or PNG.') }
}
$('#add-fabric').onclick = () => { if (q.fabrics.length >= 30) return say('30 fabrics is the most a quilt can hold.'); change((q) => { const c = ['#7a4b8c', '#2f7f7a', '#d9775f', '#8a6f4d', '#c9ccd2', '#343a46'][q.fabrics.length % 6]; q.fabrics.push({ name: 'Fabric ' + (q.fabrics.length + 1), color: c }); fabric = q.fabrics.length - 1; editing = fabric }) }

const field = (label, k, v, more = '') => `<label class="field">${label}<input type="number" step="any" min="0" data-k="${k}" value="${+(+v).toFixed(3)}" ${more}></label>`
const choose = (label, k, v) => `<label class="field">${label}<select data-k="${k}">${options(v)}</select></label>`
function drawSize() {
  const easy = easySizes(q), u = q.unit
  $('#size').innerHTML = `${field('Blocks across', 'cols', q.cols, 'max="20"')}${field('Blocks down', 'rows', q.rows, 'max="20"')}${field(`Block size, ${u}`, 'size', q.size)}<label class="field">Measure in<select data-k="unit"><option value="in">Inches</option><option value="cm" ${u === 'cm' ? 'selected' : ''}>Centimetres</option></select></label><label class="field full">Arrange blocks<select data-k="set"><option value="straight">In straight rows</option><option value="point" ${q.set === 'point' ? 'selected' : ''}>On point, standing on a corner</option></select></label>${easy?.length ? `<p class="note">These blocks do not divide evenly at ${show(q.size, u)}, so some pieces are awkward to measure. Easier: ${easy.map((s) => `<button data-size="${s}">${show(s, u)}</button>`).join(' or ')}</p>` : ''}`
  $('#between').innerHTML = q.set === 'point' ? `<h2>Around the edge</h2>${choose('Triangles', 'edge', q.edge)}` : `<h2>Strips between blocks</h2>${field(`Width, ${u} (0 for none)`, 'sash.w', q.sash.w)}${q.sash.w > 0 ? `<div class="grid">${choose('Strips', 'sash.f', q.sash.f)}${choose('Corners', 'sash.post', q.sash.post)}</div>` : ''}`
  $('#borders').innerHTML = q.borders.map((b, i) => `<div class="border">${field(`Width, ${u}`, `borders.${i}.w`, b.w)}${choose(q.borders.length > 1 ? `Border ${i + 1}` : 'Fabric', `borders.${i}.f`, b.f)}<button class="plain" data-drop="${i}">Remove</button></div>`).join('') + `<div class="border">${field(`Binding, ${u}`, 'binding.w', q.binding.w)}${choose('Fabric', 'binding.f', q.binding.f)}<span></span></div>`
}
for (const s of ['#size', '#between', '#borders']) $(s).onchange = (e) => {
  const k = e.target.dataset.k, v = e.target.value; if (!k) return
  const next = copy(q)
  if (k === 'unit') { const m = v === 'cm' ? 2.5 : 0.4, U = UNITS[v], r = (x) => (v === 'cm' ? Math.round(x * m * 2) / 2 : Math.round(x * m * 4) / 4); next.unit = v; next.size = r(q.size); next.sash.w = r(q.sash.w); for (const b of next.borders) b.w = r(b.w); next.binding.w = q.binding.w ? U.binding : 0; next.seam = U.seam; next.wof = U.wof; for (const f of next.fabrics) { if (f.wide) f.wide = r(f.wide); if (f.have) f.have = +(f.have * (v === 'cm' ? 0.9144 : 1 / 0.9144)).toFixed(2) } }
  else { const path = k.split('.'), end = path.pop(); let o = next; for (const p of path) o = o[p]; if (v === '') return draw(); o[end] = k === 'set' ? v : +v }
  const ok = clean(next); if (ok) change((q) => { for (const k of Object.keys(q)) delete q[k]; Object.assign(q, ok) }); draw()
}
$('#size').onclick = (e) => { if (e.target.dataset.size) change((q) => (q.size = +e.target.dataset.size)) }
$('#borders').onclick = (e) => { if (e.target.dataset.drop) change((q) => q.borders.splice(+e.target.dataset.drop, 1)) }
$('#add-border').onclick = () => { if (q.borders.length >= 5) return say('Five borders is the most a quilt can have.'); change((q) => q.borders.push({ w: q.unit === 'in' ? 3 : 8, f: fabric })) }

// ---- Block ----
function drawBoard() {
  const b = q.blocks[block], n = b.n, u = n / 100, r = pieces(n, b.lines), dots = []
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) dots.push(`<circle class="dot" cx="${x}" cy="${y}" r="${1.05 * u}" stroke-width="${0.5 * u}"/>`)
  const art = blockSvg(b, q.fabrics, q.size).replace(/^<svg[^>]*>|<\/svg>$/g, '')
  $('#board').innerHTML = `<svg viewBox="${-3 * u} ${-3 * u} ${n + 6 * u} ${n + 6 * u}" role="img" aria-label="${esc(b.name)}">${art}${r.loose.map((l) => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke="#a12b20" stroke-width="${u}" stroke-dasharray="${2 * u} ${1.4 * u}"/>`).join('')}${pen === 'paint' ? '' : dots.join('')}<g id="ghost"></g></svg>`
  const bent = r.pieces.filter((p) => !convex(p)).length, count = r.pieces.length
  $('#advice').innerHTML = r.floating ? '<b class="err">A shape touches nothing.</b> Join it to another line so it can be sewn.' : r.loose.length ? '<b class="err">A line stops in the middle of a piece.</b> Carry it on to another line, or it will not cut anything.' : bent ? `<b>${count} pieces.</b> ${bent === 1 ? 'One has' : bent + ' have'} an inside corner, which is tricky to sew. A line from that corner would make it easier.` : `<b>${count} piece${count === 1 ? '' : 's'}.</b> ${{ line: 'Drag from dot to dot, or tap two dots.', rub: `${tap} a line to remove it.`, paint: `${tap} a piece to make it ${esc(q.fabrics[fabric].name)}.` }[pen]}`
  ghost()
}
const spot = (e, snap = true) => { const s = $('#board svg'), m = s.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m), n = q.blocks[block].n; return snap ? [Math.min(n, Math.max(0, Math.round(p.x))), Math.min(n, Math.max(0, Math.round(p.y)))] : [p.x, p.y] }
const wanted = (l) => ($('#corners').checked ? four(q.blocks[block].n, l) : [l])
function nearest(e) { const [x, y] = spot(e, false), b = q.blocks[block]; let best = null, d = b.n / 22; for (const l of b.lines) { const w = l[2] - l[0], h = l[3] - l[1], t = Math.max(0, Math.min(1, ((x - l[0]) * w + (y - l[1]) * h) / (w * w + h * h))), k = Math.hypot(x - l[0] - t * w, y - l[1] - t * h); if (k < d) { d = k; best = l } } return best }
function ghost() {
  const g = $('#ghost'); if (!g) return; const u = q.blocks[block].n / 100, line = (l) => `<line class="hot" x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke-width="${1.1 * u}"/>`
  g.innerHTML = pen === 'rub' ? (over?.length === 4 ? line(over) : '') : pen === 'line' ? (from && over && over.length === 2 ? wanted([...from, ...over]).map(line).join('') : '') + [from, over].filter((p) => p?.length === 2).map((p) => `<circle class="hot" cx="${p[0]}" cy="${p[1]}" r="${2 * u}" stroke-width="${0.8 * u}"/>`).join('') : ''
}
{
  const el = $('#board'); let down = null
  const draws = (a, b) => { if (a[0] === b[0] && a[1] === b[1]) return false; from = null; change((q) => { let l = q.blocks[block].lines; for (const m of wanted([...a, ...b])) l = addLine(l, m); q.blocks[block] = redraw(q.blocks[block], l) }); return true }
  el.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('svg') || e.button) return; e.preventDefault()
    if (pen === 'line') { const p = spot(e); if (from && draws(from, p)) { down = null; return } from = over = p; down = p; ghost() }
    if (pen === 'rub') { const l = nearest(e); if (l) change((q) => { const b = q.blocks[block], gone = wanted(l).map((m) => [[m[0], m[1]], [m[2], m[3]]].map(String).sort().join()); q.blocks[block] = redraw(b, b.lines.filter((m) => !gone.includes([[m[0], m[1]], [m[2], m[3]]].map(String).sort().join()))) }); over = null }
    if (pen === 'paint') colour(e)
  })
  const colour = (e) => { const b = q.blocks[block], [x, y] = spot(e, false), p = patches(b).find((t) => inside(t.poly, x, y)); if (!p) return
    change((q) => { const fill = q.blocks[block].fill; let [a, c] = middle(p.poly); for (let i = 0; i < ($('#corners').checked ? 4 : 1); i++) { const t = patches(b).find((t) => inside(t.poly, a + 1e-4, c + 2e-4)); if (t && pieceName(t.poly) in fill) fill[t.key] = fabric; [a, c] = [b.n - c, a] } }) }
  el.addEventListener('pointermove', (e) => { if (!$('#board svg')) return; if (pen === 'line') { over = spot(e); ghost() } else if (pen === 'rub') { over = nearest(e); ghost() } })
  el.addEventListener('pointerup', (e) => { if (pen === 'line' && down) { draws(down, spot(e)); down = null } })
  el.addEventListener('pointerleave', () => { over = null; ghost() })
}
for (const i of document.querySelectorAll('[name=pen]')) i.onchange = () => { pen = i.value; from = over = null; drawBoard() }
function drawInfo() {
  const b = q.blocks[block]
  $('#block-info').innerHTML = `<div class="grid"><label class="field full">Name<input id="b-name" maxlength="40" value="${esc(b.name)}"></label><label class="field">Dots across<select id="b-n">${Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}" ${i + 1 === b.n ? 'selected' : ''}>${i + 2}</option>`).join('')}</select></label></div><div class="row wrap" style="margin-top:12px"><button class="btn" data-b="copy">Duplicate</button><button class="btn" data-b="wipe">Clear lines</button><button class="btn" data-b="drop" ${q.blocks.length < 2 ? 'disabled' : ''}>Remove</button></div>`
  $('#palette').innerHTML = `<div class="sws">${q.fabrics.map((f, i) => `<button class="sw" data-i="${i}" style="${paintSw(f)}" aria-pressed="${i === fabric}" aria-label="${esc(f.name)}" title="${esc(f.name)}"></button>`).join('')}</div>`
}
$('#palette').onclick = (e) => { if (e.target.dataset.i) { fabric = +e.target.dataset.i; pen = 'paint'; $('[name=pen][value=paint]').checked = true; draw() } }
$('#block-info').onchange = (e) => {
  if (e.target.id === 'b-name') change((q) => (q.blocks[block].name = e.target.value.trim() || 'My block'))
  // More dots keep the drawing when they divide it evenly. Otherwise lines land between dots, which still works but cannot be joined to.
  if (e.target.id === 'b-n') { const n = +e.target.value, b = q.blocks[block], k = n / b.n; if (b.lines.length && !b.lines.flat().every((v) => Math.abs(v * k - Math.round(v * k)) < 1e-6)) { drawInfo(); return say(`This drawing does not fit ${n + 1} dots. Clear the lines first, or try ${b.n * 2 <= 16 ? b.n * 2 + 1 : 'fewer'}.`) } change((q) => { const old = patches(b), c = { ...b, n, lines: b.lines.map((l) => l.map((v) => Math.round(v * k))), fill: {} }; for (const p of patches(c)) { const [x, y] = middle(p.poly); c.fill[p.key] = (old.find((o) => inside(o.poly, x / k + 1e-4, y / k + 2e-4)) ?? old[0]).fabric } q.blocks[block] = c; keepPaint(q) }) }
}
/** Pieces recoloured in the quilt belong to an old drawing once its lines change. */
function keepPaint(q) { for (const c of Object.values(q.cells)) if (c.paint && c.b === block) { const keys = new Set(patches(q.blocks[block]).map((p) => p.key)); for (const k in c.paint) if (!keys.has(k)) delete c.paint[k]; if (!Object.keys(c.paint).length) delete c.paint } }
$('#block-info').onclick = (e) => {
  const a = e.target.dataset.b
  if (a === 'copy') change((q) => { const b = copy(q.blocks[block]); b.name = (b.name + ' copy').slice(0, 40); q.blocks.push(b); block = q.blocks.length - 1 })
  if (a === 'wipe') change((q) => { q.blocks[block] = redraw(q.blocks[block], []) })
  if (a === 'drop') change((q) => { q.blocks.splice(block, 1); for (const k in q.cells) { const c = q.cells[k]; if (c.b === block) q.cells[k] = { b: 0, r: 0 }; else if (c.b > block) c.b-- } block = Math.max(0, block - 1) })
}
$('#blank').onclick = () => change((q) => { const b = { name: 'My block', n: 4, lines: [], fill: {} }; b.fill[patches(b)[0].key] = 0; q.blocks.push(b); block = q.blocks.length - 1; pen = 'line'; $('[name=pen][value=line]').checked = true })

// ---- Library ----
for (const id of ['#more', '#more2']) $(id).onclick = () => { $('#lib').innerHTML = LIBRARY.map((b, i) => `<button data-i="${i}">${blockSvg(shaded(b), q.fabrics, q.size)}<span>${esc(b.name)}</span></button>`).join(''); $('#library').showModal() }
const shaded = (b) => fromLibrary(b.name)
$('#lib').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (q.blocks.length >= 60) return say('60 blocks is the most a quilt can hold.'); change((q) => { q.blocks.push(shaded(LIBRARY[+b.dataset.i])); block = q.blocks.length - 1 }); $('#library').close(); say(view === 'quilt' ? `${q.blocks[block].name} added. Click the quilt to place it.` : `${q.blocks[block].name} added.`) }
$('#lib-close').onclick = () => $('#library').close(); $('#library').onclick = (e) => { if (e.target === $('#library')) $('#library').close() }

// ---- Cutting ----
function drawCut() { const c = cutting(q); $('#cut').innerHTML = c.top + c.list + c.temps }
$('#cut').onchange = (e) => { const { set, have } = e.target.dataset, v = +e.target.value; if (set) { const n = copy(q); if (e.target.value !== '') n[set] = v; const ok = clean(n); change((q) => (q[set] = ok[set])); drawCut() } if (have) change((q) => { if (v > 0) q.fabrics[have].have = v; else delete q.fabrics[have].have }) }

// ---- Files ----
const file = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4) }, title = () => (q.name || 'quilt').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'quilt'
const b64 = (u) => btoa(Array.from(u, (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const through = async (bytes, t) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer())
function take(d, what) { const n = clean(d); if (!n) return say(`That ${what} is not a Gudri quilt.`); change((q) => { for (const k of Object.keys(q)) delete q[k]; Object.assign(q, n) }); tidy(); draw(); say('Opened. Undo brings your last quilt back.') }
const does = {
  new: () => { change((q) => { const n = fresh(q.unit); n.blocks = [fromLibrary('Plain square')]; n.fabrics = q.fabrics; for (const k of Object.keys(q)) delete q[k]; Object.assign(q, n) }); block = 0; draw(); say('New quilt with your fabrics. Undo brings the last one back.') },
  open: () => $('#file').click(), save: () => file(title() + '.gudri.json', new Blob([JSON.stringify(q)], { type: 'application/json' })),
  link: async () => { const bare = copy(q); let had = false; for (const f of bare.fabrics) { if (f.photo) had = true; delete f.photo; delete f.wide; delete f.have } const url = location.href.split('#')[0] + '#q=' + b64(await through(JSON.stringify(bare), new CompressionStream('deflate-raw'))); try { await navigator.clipboard.writeText(url); say(had ? 'Link copied. Fabric photos are left out, so send a file to share those.' : 'Link copied. The whole quilt is inside it.') } catch { prompt('Copy this link', url) } },
  picture: () => { const c = document.createElement('canvas'), [w, h] = fullSize(q), k = 2400 / Math.max(w, h); c.width = w * k; c.height = h * k; paintQuilt(c.getContext('2d'), q, k); c.toBlob((b) => file(title() + '.png', b)) },
}
$('#menu').onclick = (e) => { const d = e.target.dataset.do; if (d) { $('#menu').hidePopover(); does[d]() } }
$('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let d = null; try { d = JSON.parse(await f.text()) } catch {} take(d, 'file') }
async function linked() { const m = location.hash.match(/^#q=([\w-]+)$/); if (!m) return; history.replaceState(null, '', location.pathname + location.search); try { take(JSON.parse(new TextDecoder().decode(await through(un64(m[1]), new DecompressionStream('deflate-raw')))), 'link') } catch { say('That link is broken or cut short.') } }
addEventListener('hashchange', linked)
$('#print').onclick = async () => { await document.fonts.ready; fillPaper(); await Promise.all([...document.querySelectorAll('#paper img')].map((i) => i.decode().catch(() => {}))); window.print() }
const fillPaper = () => ($('#paper').innerHTML = pattern(q)); addEventListener('beforeprint', () => { if (!$('#paper').innerHTML) fillPaper() }); addEventListener('afterprint', () => ($('#paper').innerHTML = ''))

// ---- Everything ----
$('#name').onchange = (e) => change((q) => (q.name = e.target.value.trim()))
$('#undo').onclick = () => step(past, ahead); $('#redo').onclick = () => step(ahead, past)
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/^(INPUT|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); $(e.shiftKey ? '#redo' : '#undo').click() } if (e.key === 'Escape') { from = null; ghost() } })
const tabs = ['quilt', 'block', 'cut']
$('nav').onclick = (e) => { const t = e.target.id?.slice(4); if (tabs.includes(t)) { view = t; from = null; scrollTo(0, 0); draw() } }
$('nav').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { view = tabs[(tabs.indexOf(view) + d + 3) % 3]; draw(); $('#tab-' + view).focus() } }
function draw() {
  for (const t of tabs) { $('#v-' + t).hidden = t !== view; $('#tab-' + t).setAttribute('aria-selected', t === view); $('#tab-' + t).tabIndex = t === view ? 0 : -1 }
  if (document.activeElement !== $('#name')) $('#name').value = q.name
  $('#undo').disabled = !past.length; $('#redo').disabled = !ahead.length
  if (view === 'quilt') { blockButtons($('#mine')); drawFabrics(); drawSize(); drawQuilt() }
  if (view === 'block') { blockButtons($('#mine2')); drawInfo(); drawBoard() }
  if (view === 'cut') drawCut()
}
new ResizeObserver(() => requestAnimationFrame(() => view === 'quilt' && drawQuilt())).observe($('#wall'))
draw(); linked()
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
