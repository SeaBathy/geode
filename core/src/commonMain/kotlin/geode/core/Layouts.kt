package geode.core

class Layout(val id: String, val title: String, val slots: List<Slot>) {
    val size get() = slots.size
}

object Layouts {
    /** One layer: [x] and [y] shift it in whole tiles (halves allowed), '#' is a tile. */
    private class L(val x: Double, val y: Double, vararg val rows: String)

    private fun make(id: String, title: String, vararg layers: L): Layout {
        val out = ArrayList<Slot>()
        layers.forEachIndexed { z, l ->
            l.rows.forEachIndexed { r, row ->
                row.forEachIndexed { c, ch ->
                    if (ch == '#') out += Slot(((l.x + c) * 2).toInt(), ((l.y + r) * 2).toInt(), z)
                }
            }
        }
        return Layout(id, title, normalise(out))
    }

    /** Moves the shape to the origin and puts tiles in drawing order: low layers first, then top to bottom. */
    fun normalise(slots: List<Slot>): List<Slot> {
        val mx = slots.minOf { it.x }
        val my = slots.minOf { it.y }
        return slots.map { Slot(it.x - mx, it.y - my, it.z) }
            .sortedWith(compareBy({ it.z }, { it.y }, { it.x }))
    }

    private fun block(w: Int, h: Int) = Array(h) { "#".repeat(w) }

    val all: List<Layout> = listOf(
        make("pebble", "Pebble",
            L(0.0, 0.0, *block(4, 4)), L(1.0, 1.0, *block(2, 2))),
        make("river", "River",
            L(0.0, 0.0, "######..", "....##..", "..####..", "..##....", "..######", "......##", "..######"),
            L(0.0, 0.0, "#####...", "....#...", "...###..", "...#....", "...#####", ".......#", "..####..")),
        make("lotus", "Lotus",
            L(0.0, 0.0, "...##...", "#..##..#", "##.##.##", "########", ".######.", "..####.."),
            L(0.0, 0.0, "........", "...##...", "#..##..#", ".######.", "..####..", "...##..."),
            L(0.0, 3.0, "..####..", "...##...")),
        make("heart", "Heart",
            L(0.0, 0.0, ".##..##.", "########", "########", ".######.", "..####..", "...##..."),
            L(0.5, 0.5, ".#...#.", "#######", ".#####.", "..###..", "...#..."),
            L(0.0, 2.0, "..####..", "...##...")),
        make("pyramid", "Pyramid",
            L(0.0, 0.0, *block(6, 6)), L(1.0, 1.0, *block(4, 4)), L(2.0, 2.0, *block(2, 2))),
        make("islands", "Four Islands",
            L(0.0, 0.0, "###..###", "###..###", "###..###", "........", "###..###", "###..###", "###..###"),
            L(0.5, 0.5, "##...##", "##...##", ".......", ".......", "##...##", "##...##"),
            L(1.0, 1.0, "#....#", "......", "......", "......", "#....#")),
        make("spiral", "Spiral",
            L(0.0, 0.0, "########", "#......#", "#.####.#", "#.#..#.#", "#.#.##.#", "#.#....#", "#..#####"),
            L(0.0, 0.0, "########", "........", "........", "........", "........", "........", "...####.")),
        make("crown", "Crown",
            L(0.0, 0.0, "#..##..#", "##.##.##", "########", "########", ".######."),
            L(0.0, 0.0, "#..##..#", "#..##..#", ".######.", "..####..", "..####.."),
            L(0.0, 1.0, "...##...", "..####..", "...##...")),
        make("fish", "Fish",
            L(0.0, 0.0, "..###..#", ".#####.#", "########", "########", ".#####.#", "..###..#"),
            L(0.0, 0.0, "...#....", "..###..#", ".####.##", ".####.##", "..###..#", "...#...."),
            L(0.0, 2.0, "..##....", "..##....")),
        make("peaks", "Twin Peaks",
            L(0.0, 0.0, "###..###", "###..###", "###..###", "###..###", "########", "########"),
            L(0.5, 0.5, "##...##", "##...##", "##...##", ".......", "###.###"),
            L(1.0, 1.0, "#....#", "#....#")),
        make("compass", "Compass",
            L(0.0, 0.0, "...##...", "...##...", "..####..", "########", "########", "..####..", "...##...", "...##..."),
            L(0.0, 1.0, "...##...", "..####..", ".######.", ".######.", "..####..", "...##..."),
            L(0.5, 2.5, "..###..", "..###..", "..###.."),
            L(3.5, 3.5, "#")),
        make("moongate", "Moon Gate",
            L(0.0, 0.0, "..####..", ".######.", "##....##", "##.##.##", "##.##.##", "##....##", ".######.", "..####.."),
            L(0.0, 0.0, "..####..", ".#....#.", "#......#", "#......#", "#......#", "#......#", ".#....#.", "..####.."),
            L(2.5, 0.0, "###", "...", "...", "...", "...", "...", "...", "###")),
        make("hourglass", "Hourglass",
            L(0.0, 0.0, "#######", ".#####.", "..###..", "..###..", ".#####.", "#######"),
            L(0.5, 0.0, "######", ".####.", "..##..", "..##..", ".####.", "######"),
            L(1.0, 0.0, "#####", ".###.", "..#..", "..#..", ".###.", "#####")),
        make("fortress", "Fortress",
            L(0.0, 0.0, "##.##.##", "########", "##....##", "##.##.##", "##.##.##", "##....##", "########", "##.##.##"),
            L(0.0, 0.0, "#......#", "#.####.#", "#......#", "...##...", "...##...", "#......#", "#.####.#", "#......#")),
        make("pagoda", "Pagoda",
            L(0.0, 0.0, "...##...", "..####..", ".######.", "..####..", ".######.", "..####..", "########", ".######."),
            L(0.0, 0.0, "...##...", "...##...", "..####..", "...##...", "..####..", "...##...", ".######.", "..####.."),
            L(0.0, 2.0, "...##...", "........", "...##...", "........", "..####..", "...##...")),
        make("butterfly", "Butterfly",
            L(0.0, 0.0, "##....##", "###..###", "########", ".######.", "########", "###..###", "##....##"),
            L(0.0, 0.0, "#......#", "##....##", "###..###", "..####..", "###..###", "##....##", "#......#"),
            L(0.0, 1.0, "#......#", ".#....#.", "...##...", ".#....#.", "#......#")),
        make("diamond", "Diamond",
            L(0.0, 0.0, "...##...", "..####..", ".######.", "########", "########", ".######.", "..####..", "...##..."),
            L(0.0, 1.0, "...##...", "..####..", ".######.", ".######.", "..####..", "...##..."),
            L(0.0, 2.0, "...##...", "..####..", "..####..", "...##..."),
            L(0.0, 3.0, "...##...", "...##...")),
        make("lantern", "Lantern",
            L(0.0, 0.0, "...##...", ".######.", "########", "########", "########", ".######.", "...##...", "...##..."),
            L(0.0, 1.0, "..####..", ".######.", ".######.", ".######.", "..####..", "...##..."),
            L(0.0, 2.0, "..####..", "..####..", "..####..")),
        make("mountain", "Mountain",
            L(0.0, 0.0, *block(8, 9)), L(1.0, 1.0, *block(6, 7)), L(2.0, 2.0, *block(4, 5)), L(3.0, 3.0, *block(2, 3))),
        turtle(),
    )

    val byId: Map<String, Layout> = all.associateBy { it.id }

    /** The traditional 144-tile board. */
    private fun turtle(): Layout {
        val s = ArrayList<Slot>()
        fun row(y: Int, xs: IntRange, z: Int) = xs.forEach { s += Slot(it * 2, y * 2, z) }
        row(0, 1..12, 0); row(1, 3..10, 0); row(2, 2..11, 0); row(3, 1..12, 0)
        row(4, 1..12, 0); row(5, 2..11, 0); row(6, 3..10, 0); row(7, 1..12, 0)
        s += Slot(0, 7, 0); s += Slot(26, 7, 0); s += Slot(28, 7, 0)
        for (y in 1..6) row(y, 4..9, 1)
        for (y in 2..5) row(y, 5..8, 2)
        for (y in 3..4) row(y, 6..7, 3)
        s += Slot(13, 7, 4)
        return Layout("turtle", "Turtle", normalise(s))
    }

    /** A fresh mirror-symmetric shape with roughly [target] tiles. Same seed, same shape. */
    fun procedural(seed: Long, target: Int): Layout {
        var attempt = 0L
        while (true) {
            val slots = grow(Rng(seed * 1_000_003 + attempt++), target)
            if (slots.size >= 16 && slots.size % 2 == 0 && slots.size >= target * 2 / 3) {
                val n = normalise(slots)
                if (Dealer.peel(Graph(n), BooleanArray(n.size) { true }, Rng(seed), 30) != null)
                    return Layout("g$seed", "Level shape", n)
            }
        }
    }

    private fun grow(r: Rng, target: Int): List<Slot> {
        // Width stays at 8 or under so tiles are always large on a phone.
        val w = when { target <= 36 -> 5 + r.nextInt(3); else -> 6 + r.nextInt(3) }
        val h = when { target <= 36 -> 5 + r.nextInt(2); target <= 70 -> 6 + r.nextInt(3); else -> 7 + r.nextInt(3) }
        val cx = (w - 1) / 2.0
        val cy = (h - 1) / 2.0
        val shape = r.nextInt(9)
        val keep: (Double, Double) -> Boolean = { c, row ->
            val u = kotlin.math.abs(c - cx) / (w / 2.0)
            val v = kotlin.math.abs(row - cy) / (h / 2.0)
            when (shape) {
                0 -> u * u + v * v <= 1.05
                1 -> u + v <= 1.15
                2 -> u <= 0.35 + v * 0.75
                3 -> u * u + v * v in 0.22..1.2
                4 -> u < 0.4 || v < 0.4
                5 -> v <= 0.4 + u * 0.7
                6 -> row.toInt() % 3 != 2 || u < 0.45
                7 -> u > 0.3 || v < 0.3 || v > 0.75
                else -> true
            }
        }
        val out = ArrayList<Slot>()
        val notch = if (r.chance(0.5f)) r.nextInt(h) else -1
        for (row in 0 until h) for (c in 0 until (w + 1) / 2) {
            if (!keep(c.toDouble(), row.toDouble())) continue
            if (row == notch && c == 0) continue
            out += Slot(c * 2, row * 2, 0)
            if (w - 1 - c != c) out += Slot((w - 1 - c) * 2, row * 2, 0)
        }
        var z = 1
        var below = out.toList()
        while (out.size < target && z < 5 && below.isNotEmpty()) {
            val half = r.chance(0.45f)
            val filled = HashSet<Long>()
            fun key(x: Int, y: Int) = x * 1000L + y
            below.forEach { s -> for (dx in 0..1) for (dy in 0..1) filled += key(s.x + dx, s.y + dy) }
            val ox = below.first().x and 1
            val oy = below.first().y and 1
            val px = if (half) 1 - ox else ox
            val py = if (half) 1 - oy else oy
            val span = (w - 1) * 2
            val layer = ArrayList<Slot>()
            val density = 0.62f + r.nextFloat() * 0.38f
            for (y in 0..h * 2) for (x in 0..span / 2) {
                if (x and 1 != px || y and 1 != py) continue
                val mirrored = span - x
                // With an odd parity the mirror falls between columns; such layers are skipped below.
                if (mirrored and 1 != px) continue
                val ok = (0..1).all { dx -> (0..1).all { dy -> key(x + dx, y + dy) in filled && key(mirrored + dx, y + dy) in filled } }
                if (!ok || !r.chance(density)) continue
                if (mirrored != x && mirrored - x < 2) continue
                layer += Slot(x, y, z)
                if (mirrored != x) layer += Slot(mirrored, y, z)
            }
            if (layer.isEmpty()) break
            out += layer
            below = layer
            z++
        }
        if (out.size % 2 == 1) {
            // Drop one tile from the centre line of the top layer, so the shape stays symmetric.
            val mid = out.lastOrNull { s -> s.x * 2 == (w - 1) * 2 && out.none { it.z == s.z + 1 && kotlin.math.abs(it.x - s.x) < 2 && kotlin.math.abs(it.y - s.y) < 2 } }
            if (mid != null) out.remove(mid)
        }
        return out
    }
}
