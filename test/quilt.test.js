import test from 'node:test'
import assert from 'node:assert/strict'
import { LIBRARY, pieces, patches, area, inside, addLine, redraw, four, convex } from '../js/block.js'
import { sheets } from '../js/draw.js'
import { fresh, layout, plan, shapeOf, grow, fullSize, spots, strips, show, amount, easySizes, signature, mirrored, clean, backing, UNITS } from '../js/quilt.js'

let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (n) => Math.floor(rnd() * n)
const close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)
const quilt = (o = {}) => ({ ...fresh(o.unit), blocks: structuredClone(LIBRARY), ...o })
const only = (name, o = {}) => ({ ...fresh(), blocks: [structuredClone(LIBRARY.find((b) => b.name === name))], ...o })

test('every library block is whole: no gaps, no loose lines, no floating bits', () => {
  for (const b of LIBRARY) { const r = pieces(b.n, b.lines); close(r.pieces.reduce((t, p) => t + area(p), 0), b.n * b.n); assert.equal(r.loose.length, 0, b.name); assert.equal(r.floating, false, b.name); assert.ok(r.pieces.every(convex) || b.name === 'Heart', b.name) }
  const count = Object.fromEntries(LIBRARY.map((b) => [b.name, patches(b).length]))
  assert.deepEqual(count, { 'Plain square': 1, 'Four Patch': 4, 'Nine Patch': 9, 'Irish Chain': 25, 'Half Square': 2, Hourglass: 4, Pinwheel: 8, 'Broken Dishes': 32, 'Rail Fence': 3, 'Flying Geese': 24, "Dutchman's Puzzle": 24, 'Shoo Fly': 13, 'Churn Dash': 17, 'Friendship Star': 13, 'Ohio Star': 21, 'Sawtooth Star': 17, 'Square in a Square': 9, Snowball: 5, 'Log Cabin': 13, 'Courthouse Steps': 13, "Jacob's Ladder": 28, "Bear's Paw": 45, 'Maple Leaf': 15, Heart: 8 })
})
test('random drawings always fill the square exactly once', () => {
  for (let i = 0; i < 300; i++) {
    const n = 2 + pick(5); let l = []; for (let k = pick(9); k >= 0; k--) l = addLine(l, [pick(n + 1), pick(n + 1), pick(n + 1), pick(n + 1)])
    const { pieces: p } = pieces(n, l); close(p.reduce((t, q) => t + area(q), 0), n * n, 1e-4)
    for (let k = 0; k < 20; k++) { const x = rnd() * n, y = rnd() * n; assert.equal(p.filter((q) => inside(q, x, y)).length, 1) }
  }
})
test('lines that stop short, and shapes that touch nothing', () => {
  const a = pieces(4, [[0, 2, 3, 2]]); assert.equal(a.pieces.length, 1); assert.equal(a.loose.length, 1)
  const b = pieces(4, [[1, 1, 3, 1], [3, 1, 3, 3], [3, 3, 1, 3], [1, 3, 1, 1]]); assert.equal(b.floating, true); assert.equal(b.pieces.length, 1)
  assert.equal(pieces(4, [[0, 0, 4, 4], [0, 4, 4, 0]]).pieces.length, 4)
})
test('lines on top of each other become one', () => {
  assert.deepEqual(addLine([[0, 1, 2, 1]], [1, 1, 4, 1]), [[0, 1, 4, 1]]); assert.equal(addLine([[0, 1, 4, 1]], [1, 1, 2, 1]).length, 1); assert.equal(addLine([[0, 1, 1, 1]], [2, 1, 4, 1]).length, 2)
  assert.equal(addLine([[0, 1, 1, 1], [2, 1, 3, 1]], [1, 1, 2, 1]).length, 1); assert.equal(four(4, [0, 1, 1, 0]).length, 4)
})
test('new lines keep the fabrics already there', () => {
  const b = LIBRARY.find((x) => x.name === 'Four Patch'), c = redraw(b, addLine(b.lines, [0, 0, 1, 1])); assert.deepEqual(patches(c).map((p) => p.fabric).sort(), [0, 0, 1, 1, 1])
})

test('every point of a quilt is covered by exactly one piece', () => {
  for (let i = 0; i < 40; i++) {
    const q = quilt({ rows: 1 + pick(4), cols: 1 + pick(4), size: 4 + pick(10), set: i % 2 ? 'point' : 'straight', sash: { w: pick(3), f: 1, post: 2 }, borders: Array.from({ length: pick(3) }, () => ({ w: 1 + pick(4), f: 3 })) })
    for (const s of spots(q)) q.cells[s.key] = { b: pick(LIBRARY.length), r: pick(4) }
    const all = layout(q), [w, h] = fullSize(q); close(all.reduce((t, p) => t + area(p.poly), 0), w * h, 1e-3)
    for (let k = 0; k < 60; k++) { const x = rnd() * w, y = rnd() * h; assert.equal(all.filter((p) => inside(p.poly, x, y)).length, 1, `${q.set} ${x},${y}`) }
  }
})
test('cutting sizes match the usual quilting rules', () => {
  const s = (p) => shapeOf(p, 0.25, 8)
  const r = s([[0, 0], [4, 0], [4, 2], [0, 2]]); assert.deepEqual([r.type, r.w, r.h], ['rect', 4.5, 2.5])
  const h = s([[0, 0], [3, 0], [0, 3]]); assert.deepEqual([h.type, h.w, h.per], ['half', 3.875, 2]) // finished + 7/8
  const q = s([[0, 0], [6, 0], [3, 3]]); assert.deepEqual([q.type, q.w, q.per], ['quarter', 7.25, 4]) // finished + 1 1/4
  assert.equal(s([[2, 0], [4, 2], [2, 4], [0, 2]]).type, 'rect'); assert.equal(s([[0, 0], [4, 0], [3, 2], [1, 2]]).type, 'template')
})
test('seam allowance is even all round, and points are blunted', () => {
  const g = grow([[0, 0], [4, 0], [4, 4], [0, 4]], 0.25); close(area(g), 20.25)
  const t = [[0, 0], [10, 0], [0, 1]], b = grow(t, 0.25); assert.equal(b.length, 4); for (const p of b) assert.ok(p[0] < 10 + 0.25 * 2.8)
  for (const [x, y] of [[5, -0.24], [-0.24, 0.5], [3, 0.7 + 0.24]]) assert.ok(inside(b, x, y))
})
test('a mirrored template is known as the same shape turned over', () => {
  const p = [[0, 0], [4, 0], [3, 2], [0, 2]], turned = p.map(([x, y]) => [-y, x]); assert.equal(signature(p), signature(turned)); assert.notEqual(signature(p), signature(mirrored(p))); assert.equal(signature(mirrored(mirrored(p))), signature(p))
  const f = plan(only('Heart', { rows: 1, cols: 1, binding: { w: 0, f: 0 } })).fabrics[1]; assert.equal(f.items.length, 1); assert.deepEqual([f.items[0].need, f.items[0].reversed], [2, 1])
})

test('a quilt worked out by hand', () => {
  // 20 Sawtooth Stars at 12 inches, made of 3 inch units, no borders. Finished 48 by 60.
  const p = plan(only('Sawtooth Star')), [bg, pts, mid] = p.fabrics; assert.deepEqual(p.size, [48, 60])
  // Background: 80 corners at 3 1/2, and 80 big triangles, four from each 7 1/4 square.
  assert.deepEqual(bg.items.map((i) => [i.type, i.w, i.need, i.cuts]), [['quarter', 7.25, 80, 20], ['rect', 3.5, 80, 80]])
  assert.deepEqual(pts.items.map((i) => [i.type, i.w, i.need, i.cuts]), [['half', 3.875, 160, 80]]); assert.deepEqual(mid.items.map((i) => [i.w, i.cuts]), [[6.5, 20]])
  // 5 squares of 7 1/4 in 42 inches: 4 strips, with one 3 1/2 square in the end of each. The other 76 squares take 7 strips.
  close(bg.length, 4 * 7.25 + 7 * 3.5); close(mid.length, 4 * 6.5)
  // Points: 10 squares to a strip, 8 strips. Binding: 226 inches from 39 1/2 inch lengths is 6 strips.
  close(pts.length, 8 * 3.875 + 6 * 2.5); assert.equal(pts.buy, Math.ceil(((46 * 1.1) / 36) * 8) / 8)
  // Backing 56 by 68: two lengths of 68 going down, or two of 56 going across, which is less.
  assert.deepEqual([p.backing.n, p.backing.each, p.backing.seams], [2, 56, 'across'])
})
test('borders are joined only when a strip is too short', () => {
  const q = only('Plain square', { rows: 2, cols: 2, size: 10, borders: [{ w: 3, f: 2 }], binding: { w: 0, f: 0 } }), l = plan(q).fabrics[2].long[0]; assert.deepEqual([l.h, l.n, l.joined], [3.5, 3, false]) // 20.5, 20.5, 26.5, 26.5
  const m = plan({ ...q, rows: 6, cols: 5 }).fabrics[2].long[0]; assert.equal(m.joined, true); assert.equal(m.n, Math.ceil((60.5 * 2 + 56.5 * 2) / 41.5))
})
test('strips never overflow and hold every piece', () => {
  for (let i = 0; i < 60; i++) {
    const q = quilt({ rows: 2 + pick(5), cols: 2 + pick(5), size: 6 + pick(12), set: i % 3 ? 'straight' : 'point', wof: 36 + pick(24), sash: { w: pick(3), f: 1, post: 2 }, unit: i % 4 ? 'in' : 'cm' })
    for (const s of spots(q)) q.cells[s.key] = { b: pick(LIBRARY.length), r: pick(4) }
    const p = plan(q); assert.equal(p.fabrics.reduce((t, f) => t + f.pieces, 0), p.count)
    for (const f of p.fabrics) {
      const got = new Map(); let long = 0
      for (const r of f.rows) { assert.ok(r.used <= q.wof + 1e-6); long += r.h * r.times; for (const x of r.parts) { assert.ok(x.h <= r.h + 1e-9); got.set(x.it, (got.get(x.it) ?? 0) + x.n * r.times) } }
      assert.equal(f.tooBig.length, 0); for (const it of f.items) { assert.equal(got.get(it), it.cuts); assert.ok(it.cuts * it.per >= it.need) }
      close(f.length, long + f.long.reduce((t, l) => t + l.n * l.h, 0)); assert.ok(f.length * q.wof >= f.area - 1e-6); assert.ok(f.buy * UNITS[q.unit].per >= f.length)
    }
  }
})
test('a piece wider than the fabric is reported, not dropped', () => { assert.equal(strips([{ id: 1, type: 'rect', w: 50, h: 45, cuts: 2, per: 1 }], 42).tooBig.length, 1); assert.equal(plan(only('Plain square', { size: 60, rows: 1, cols: 1 })).fabrics[0].tooBig.length, 1) })
test('backing uses whichever way needs less', () => { assert.equal(backing(40, 50, 42, 0.25, UNITS.in).n, 1); const b = backing(70, 90, 42, 0.25, UNITS.in); assert.deepEqual([b.n, b.length], [2, 180]) })
test('sizes read like a ruler', () => {
  assert.equal(show(5.875, 'in'), '5⅞″'); assert.equal(show(0.5, 'in'), '½″'); assert.equal(show(3, 'in'), '3″'); assert.equal(show(2.9 / 1, 'in'), '2⅞″'); assert.equal(show(2.4, 'in'), '2⅜″'); assert.equal(show(2.9375, 'in'), '2 15/16″'); assert.equal(show(3.999, 'in'), '4″'); assert.equal(show(7.56, 'cm'), '7.6 cm')
  assert.equal(amount(1.375, 'in'), '1⅜ yards'); assert.equal(amount(0.5, 'in'), '½ yard'); assert.equal(amount(1.2, 'cm'), '1.2 m')
})
test('offers sizes that suit the block', () => { assert.equal(easySizes(only('Sawtooth Star')), null); assert.deepEqual(easySizes(only("Bear's Paw")), [10.5, 12.25]); assert.deepEqual(easySizes(only('Irish Chain')), [11.25, 12.5]) })
test('files from elsewhere are checked', () => {
  const q = quilt(); q.cells['0,1'] = { b: 3, r: 2, paint: { [patches(q.blocks[3])[0].key]: 4 } }; assert.deepEqual(clean(JSON.parse(JSON.stringify(q))), q)
  for (const bad of [null, 1, {}, { blocks: [], fabrics: [] }, { blocks: 'x', fabrics: [1] }]) assert.equal(clean(bad), null)
  const o = clean({ ...q, rows: 1e9, size: 'NaN', fabrics: [{ name: '<b>', color: 'url(x)', photo: 'https://evil.example/x' }], cells: { '0,0': { b: 99, r: -4, paint: { x: 1 } } }, blocks: [{ n: 99, lines: [[0, 0, 1e9, 1], 'x', [0, 0, 2, 2]] }] })
  assert.equal(o.rows, 20); assert.equal(o.size, 12); assert.equal(o.fabrics[0].photo, undefined); assert.equal(o.fabrics[0].color, '#888888'); assert.deepEqual(o.cells['0,0'], { b: 0, r: 0 }); assert.equal(o.blocks[0].lines.length, 1); plan(o)
})

test('a big template is shared out over sheets that overlap and miss nothing', () => {
  assert.equal(sheets(5, 8, [7.1, 9], 0.5).length, 1)
  for (let i = 0; i < 100; i++) { const w = 1 + rnd() * 30, h = 1 + rnd() * 30, all = sheets(w, h, [7.1, 9], 0.5); for (const s of all) assert.ok(s.w <= 7.1 + 1e-9 && s.h <= 9 + 1e-9 && s.x + s.w <= w + 1e-9 && s.y + s.h <= h + 1e-9); for (let k = 0; k < 20; k++) { const x = rnd() * w, y = rnd() * h; assert.ok(all.some((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)) } }
})
