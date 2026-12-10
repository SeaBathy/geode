package geode.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class Mode { JOURNEY, DAILY, FREE }

@Serializable
sealed interface Step {
    /** Values to return to on undo. */
    val score: Int
    val combo: Int
    val lastMatchMs: Long

    @Serializable @SerialName("match")
    data class Match(
        val a: Int, val b: Int, val gems: Map<Gem, Int>,
        override val score: Int, override val combo: Int, override val lastMatchMs: Long,
    ) : Step

    @Serializable @SerialName("shuffle")
    data class Shuffle(
        val slots: List<Slot>, val faces: List<Int>, val crystals: Set<Int>,
        override val score: Int, override val combo: Int, override val lastMatchMs: Long,
    ) : Step
}

/**
 * One board in play. Immutable: every action returns a new state, which is what makes undo and
 * saving after each move simple.
 */
@Serializable
data class Game(
    val mode: Mode,
    /** Journey level number, or the day (days since 1970) for a daily board. */
    val number: Long,
    val layoutId: String,
    val layoutTitle: String,
    val difficulty: Difficulty,
    val seed: Long,
    val slots: List<Slot>,
    val faces: List<Int>,
    /** Tiles with a crystal inside: these release diamonds. */
    val crystals: Set<Int>,
    val removed: Set<Int> = emptySet(),
    val history: List<Step> = emptyList(),
    val score: Int = 0,
    val combo: Int = 0,
    val bestCombo: Int = 0,
    val lastMatchMs: Long = 0,
    val elapsedMs: Long = 0,
    val gems: Map<Gem, Int> = emptyMap(),
    val hints: Int = 0,
    val shuffles: Int = 0,
    val undos: Int = 0,
) {
    val remaining get() = slots.size - removed.size
    val won get() = remaining == 0
    val gemCount get() = gems.values.sum()
    /** Cleared without hints, shuffles or undo. */
    val flawless get() = won && hints == 0 && shuffles == 0 && undos == 0

    fun present() = BooleanArray(slots.size) { it !in removed }

    fun canMatch(g: Graph, a: Int, b: Int): Boolean {
        if (a == b || a !in slots.indices || b !in slots.indices) return false
        val p = present()
        return g.free(a, p) && g.free(b, p) && Faces.matches(faces[a], faces[b])
    }

    fun moves(g: Graph) = Dealer.moves(g, faces.toIntArray(), present())

    /** The chain length that a match made now would have. [windowMs] 0 means chains never time out. */
    fun nextCombo(windowMs: Long) =
        if (combo > 0 && (windowMs == 0L || elapsedMs - lastMatchMs <= windowMs)) combo + 1 else 1

    fun match(g: Graph, a: Int, b: Int, windowMs: Long): Game {
        require(canMatch(g, a, b))
        val c = nextCombo(windowMs)
        val gain = HashMap<Gem, Int>()
        gain[Faces.suit(faces[a]).gem] = 1 + chainBonus(c)
        val inside = listOf(a, b).count { it in crystals }
        if (inside > 0) gain[Gem.DIAMOND] = inside
        return copy(
            removed = removed + a + b,
            history = history + Step.Match(a, b, gain, score, combo, lastMatchMs),
            score = score + 100 + 20 * minOf(c - 1, 15) + 150 * inside,
            combo = c, bestCombo = maxOf(bestCombo, c), lastMatchMs = elapsedMs,
            gems = gems.plusAll(gain, 1),
        )
    }

    fun undo(): Game {
        val s = history.lastOrNull() ?: return this
        val base = copy(history = history.dropLast(1), score = s.score, combo = s.combo, lastMatchMs = elapsedMs, undos = undos + 1)
        return when (s) {
            is Step.Match -> base.copy(removed = removed - s.a - s.b, gems = gems.plusAll(s.gems, -1))
            is Step.Shuffle -> base.copy(slots = s.slots, faces = s.faces, crystals = s.crystals)
        }
    }

    /**
     * Deals the remaining tiles again so they can always be cleared. If the places left cannot be
     * cleared by anyone (say, one tile on top of its only partner), the tiles are laid out flat.
     */
    fun shuffle(): Game {
        if (remaining == 0) return this
        val rng = Rng(seed * 31 + history.size * 7919L + shuffles + 1)
        val here = slots.indices.filter { it !in removed }
        val pairs = here.groupBy { Faces.group(faces[it]) }.values
            .flatMap { l -> l.chunked(2).map { intArrayOf(it[0], it[1]) } }.toMutableList()
        rng.shuffle(pairs)
        var newSlots = slots
        var order = Dealer.peel(Graph(slots), present(), rng)
        if (order == null) {
            newSlots = flat(here)
            order = checkNotNull(Dealer.peel(Graph(newSlots), present(), rng))
        }
        val f = faces.toMutableList()
        val c = crystals.filterTo(HashSet()) { it in removed }
        order.forEachIndexed { k, to ->
            for (i in 0..1) {
                f[to[i]] = faces[pairs[k][i]]
                if (pairs[k][i] in crystals) c += to[i]
            }
        }
        return copy(
            slots = newSlots, faces = f, crystals = c, shuffles = shuffles + 1, combo = 0,
            history = history + Step.Shuffle(slots, faces, crystals, score, combo, lastMatchMs),
        )
    }

    private fun flat(here: List<Int>): List<Slot> {
        val cx = slots.maxOf { it.x } / 2
        val cy = slots.maxOf { it.y } / 2
        val perRow = 4
        val rows = (here.size + perRow - 1) / perRow
        val out = slots.toMutableList()
        // Removed tiles keep their old places for undo but must not collide, and they never block.
        here.forEachIndexed { k, i ->
            val r = k / perRow
            val inRow = minOf(perRow, here.size - r * perRow)
            out[i] = Slot(maxOf(0, cx - inRow + 1) + (k % perRow) * 2, maxOf(0, cy - rows + 1) + r * 2, 0)
        }
        return out
    }

    class Hint(val a: Int, val b: Int, /** True when this pair is part of a known full clear. */ val safe: Boolean, val hopeless: Boolean)

    /** A pair to play next, one that keeps the board clearable whenever that can be found. */
    fun hint(g: Graph, budget: Int = 4000): Hint? {
        val f = faces.toIntArray()
        val p = present()
        val moves = Dealer.moves(g, f, p)
        if (moves.isEmpty()) return null
        val r = Solver.solve(g, f, p, budget)
        if (r is Solver.Result.Clear) return r.moves.first().let { Hint(it[0], it[1], safe = true, hopeless = false) }
        val m = moves.maxBy { g.below[it[0]].size + g.below[it[1]].size }
        return Hint(m[0], m[1], safe = false, hopeless = r is Solver.Result.Impossible)
    }

    /** Asking for a hint ends the chain. */
    fun hinted() = copy(hints = hints + 1, combo = 0)

    companion object {
        /** Extra gems for longer chains. */
        fun chainBonus(combo: Int) = when { combo >= 12 -> 3; combo >= 7 -> 2; combo >= 3 -> 1; else -> 0 }

        fun start(mode: Mode, number: Long, layout: Layout, difficulty: Difficulty, seed: Long): Game {
            val rng = Rng(seed)
            val faces = Dealer.deal(Graph(layout.slots), difficulty, rng)
            val crystals = HashSet<Int>()
            val want = maxOf(2, layout.size / 16)
            while (crystals.size < want) crystals += rng.nextInt(layout.size)
            return Game(mode, number, layout.id, layout.title, difficulty, seed, layout.slots, faces.toList(), crystals)
        }

        /** Journey: short boards first, then larger and trickier all the way to level 150, with a breather every fifth level. */
        fun journey(level: Int): Game {
            require(level >= 1)
            val seed = 0x6E0DEL * 1_000_003 + level
            val easy = level % 5 == 1
            val difficulty = when {
                level <= 8 || easy -> Difficulty.GENTLE
                level % 10 == 0 || (level > 40 && level % 3 == 0) || (level > 70 && level % 3 != 2) || level > 110 -> Difficulty.TRICKY
                else -> Difficulty.BALANCED
            }
            val target = when {
                level <= 3 -> 20 + level * 4
                easy -> 40
                level <= 62 -> minOf(96, 34 + level) + level % 4 * 4
                else -> minOf(136, 96 + (level - 62) / 2) + level % 4 * 4
            }
            val handmade = Layouts.all.filter { it.size <= target + 14 && it.size >= target - 16 && it.size < 120 }
            val layout = when {
                level == 1 -> Layouts.byId.getValue("pebble")
                level % 2 == 0 && handmade.isNotEmpty() -> handmade[Rng(seed).nextInt(handmade.size)]
                else -> Layouts.procedural(seed, target)
            }
            return start(Mode.JOURNEY, level.toLong(), layout, difficulty, seed)
        }

        /** The same board for everyone on the same date, with no server. */
        fun daily(day: Long): Game {
            val seed = 0xDA11L * 1_000_003 + day
            val pool = Layouts.all.filter { it.size in 46..90 }
            val layout = pool[(day * 7).mod(pool.size)]
            // Day 4 was a Monday. Boards get harder towards Sunday.
            val difficulty = when ((day - 4).mod(7)) { 0, 1 -> Difficulty.GENTLE; in 2..4 -> Difficulty.BALANCED; else -> Difficulty.TRICKY }
            return start(Mode.DAILY, day, layout, difficulty, seed)
        }
    }
}

fun Map<Gem, Int>.plusAll(o: Map<Gem, Int>, sign: Int): Map<Gem, Int> {
    val m = toMutableMap()
    o.forEach { (k, v) -> val n = (m[k] ?: 0) + sign * v; if (n > 0) m[k] = n else m.remove(k) }
    return m
}
