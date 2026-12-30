# Gudri (गुदड़ी)

**Design a quilt, and get exactly what to buy and cut.** Free, open source, and it runs in your browser.

**Open it: https://ashrutarora.github.io/gudri/**

![A quilt of stars and ladders, with its blocks and fabrics](docs/gudri.png)

*Gudri* is Hindi for a quilt pieced from scraps of cloth.

## How it works

1. **Choose blocks.** 24 traditional ones are included, or draw your own from dot to dot.
2. **Lay out the quilt.** Straight or on point, with strips between blocks, borders and binding.
3. **Colour it.** Use plain colours, or photos of your own fabric at their real size.
4. **Open Cutting.** It lists how much of each fabric to buy, every strip and piece to cut, and the backing and wadding.
5. **Print the pattern.** Odd shapes come as full-size templates with the seam allowance added.

If you type in the fabric you already have, it tells you whether it is enough.

![The cutting page](docs/cutting.png)

## Good to know

- Works in inches or centimetres, and offline after the first visit.
- Your quilt stays on your device. To share one, save a file or copy a link that holds the whole design.
- Triangles are cut from squares so that no stretchy edge ends up on the outside of a block.
- It warns you about drawings that cannot be sewn, and block sizes that give awkward measurements.

## What it does not do

- Curved pieces, such as Drunkard's Path
- Appliqué and foundation paper piecing
- Sewing order. It shows which piece goes where, not which seam to sew first
- Matching stripes or large prints. Buy extra for those

## How far to trust it

The tests check that the pieces cover every quilt exactly, that every piece is on the cutting list, that nothing runs off the fabric, and that one quilt matches amounts worked out by hand. In a printed PDF the test square measured exactly 1 inch.

**Nobody has sewn a quilt from it yet.** Cut and sew one block before you cut everything.

## Run it yourself

There is nothing to build. Serve the folder with any web server, for example `npm start`. Run the tests with `npm test`.

MIT License. The [Anek Latin](https://github.com/EkType/Anek) font is under the SIL Open Font License.
