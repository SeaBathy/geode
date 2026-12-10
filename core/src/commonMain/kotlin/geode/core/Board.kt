package geode.core

import kotlin.math.abs

/** Which tiles hold each other down, worked out once per shape. */
class Graph(val slots: List<Slot>) {
    val size = slots.size
    val above = Array(size) { i -> pick { it.z > slots[i].z && abs(it.x - slots[i].x) < 2 && abs(it.y - slots[i].y) < 2 } }
    val left = Array(size) { i -> pick { it.z == slots[i].z && it.x == slots[i].x - 2 && abs(it.y - slots[i].y) < 2 } }
    val right = Array(size) { i -> pick { it.z == slots[i].z && it.x == slots[i].x + 2 && abs(it.y - slots[i].y) < 2 } }
    val below = Array(size) { i -> (0 until size).filter { i in above[it] }.toIntArray() }

    private inline fun pick(test: (Slot) -> Boolean): IntArray {
        val out = ArrayList<Int>()
        for (j in slots.indices) if (test(slots[j])) out += j
        return out.toIntArray()
    }

    fun covered(i: Int, present: BooleanArray) = above[i].any { present[it] }

    fun free(i: Int, present: BooleanArray): Boolean {
        if (!present[i]) return false
        for (a in above[i]) if (present[a]) return false
        var l = false
        for (a in left[i]) if (present[a]) { l = true; break }
        if (!l) return true
        for (a in right[i]) if (present[a]) return false
        return true
    }

    fun freeTiles(present: BooleanArray): List<Int> = (0 until size).filter { free(it, present) }

    /** The tiles keeping [i] locked, for showing the player why a tap did nothing. */
    fun blockers(i: Int, present: BooleanArray): List<Int> {
        val top = above[i].filter { present[it] }
        if (top.isNotEmpty()) return top
        val l = left[i].filter { present[it] }
        val r = right[i].filter { present[it] }
        return if (l.isNotEmpty() && r.isNotEmpty()) l + r else emptyList()
    }
}

enum class Difficulty(val title: String) { GENTLE("Gentle"), BALANCED("Balanced"), TRICKY("Tricky") }

/** Deals boards backwards, by taking pairs off a full shape, so every board can be cleared. */
object Dealer {
    /** An order of pairs that clears every present tile, or null if none was found. */
    fun peel(g: Graph, start: BooleanArray, rng: Rng, tries: Int = 200): List<IntArray>? {
        val total = start.count { it }
        if (total % 2 != 0) return null
        repeat(tries) {
            val present = start.copyOf()
            val order = ArrayList<IntArray>(total / 2)
            while (true) {
                val free = g.freeTiles(present)
                if (free.size < 2) break
                val a = pick(g, free, present, rng, -1)
                val b = pick(g, free, present, rng, a)
                present[a] = false; present[b] = false
                order += intArrayOf(a, b)
            }
            if (order.size * 2 == total) return order
        }
        return null
    }

    /** Best of two random picks by height, which stops tall stacks from being left until last. */
    private fun pick(g: Graph, free: List<Int>, present: BooleanArray, rng: Rng, not: Int): Int {
        fun one(): Int { while (true) { val c = free[rng.nextInt(free.size)]; if (c != not) return c } }
        fun weight(i: Int) = g.below[i].count { present[it] } + g.slots[i].z * 2
        val a = one()
        val b = one()
        return if (weight(a) >= weight(b)) a else b
    }

    /** Pairs of faces for [pairs] matches. Gentle boards repeat faces more, so matches are easier to spot. */
    fun facePairs(pairs: Int, difficulty: Difficulty, rng: Rng): MutableList<IntArray> {
        val out = ArrayList<IntArray>()
        if (difficulty != Difficulty.GENTLE && pairs >= 24) {
            for (base in intArrayOf(34, 38)) {
                val f = mutableListOf(base, base + 1, base + 2, base + 3)
                rng.shuffle(f)
                out += intArrayOf(f[0], f[1]); out += intArrayOf(f[2], f[3])
            }
        }
        val perFace = when (difficulty) { Difficulty.GENTLE -> 3; else -> 2 }
        val order = (0 until Faces.ORDINARY).toMutableList()
        rng.shuffle(order)
        var i = 0
        while (out.size < pairs) {
            val f = order[i++ % order.size]
            repeat(perFace) { if (out.size < pairs) out += intArrayOf(f, f) }
        }
        rng.shuffle(out)
        return out
    }

    fun deal(g: Graph, difficulty: Difficulty, rng: Rng): IntArray {
        // Deal several solvable boards, see how often careless play clears them, keep the one that suits.
        val candidates = if (g.size > 100) 4 else 7
        val scored = (0 until candidates).map {
            val faces = IntArray(g.size)
            val order = checkNotNull(peel(g, BooleanArray(g.size) { true }, rng, 2000)) { "Shape cannot be cleared" }
            val pairs = facePairs(g.size / 2, difficulty, rng)
            order.forEachIndexed { k, p -> faces[p[0]] = pairs[k][0]; faces[p[1]] = pairs[k][1] }
            faces to ease(g, faces, rng, 24)
        }.sortedByDescending { it.second }
        return when (difficulty) {
            Difficulty.GENTLE -> scored.first()
            Difficulty.BALANCED -> scored[scored.size / 2]
            Difficulty.TRICKY -> scored.last()
        }.first
    }

    /** Average share of the board that random play clears, 0 to 1. */
    fun ease(g: Graph, faces: IntArray, rng: Rng, runs: Int): Float {
        var cleared = 0
        repeat(runs) {
            val present = BooleanArray(g.size) { true }
            while (true) {
                val moves = moves(g, faces, present)
                if (moves.isEmpty()) break
                val m = moves[rng.nextInt(moves.size)]
                present[m[0]] = false; present[m[1]] = false
            }
            cleared += present.count { !it }
        }
        return cleared.toFloat() / (runs * g.size)
    }

    fun moves(g: Graph, faces: IntArray, present: BooleanArray): List<IntArray> {
        val free = g.freeTiles(present)
        val out = ArrayList<IntArray>()
        for (i in free.indices) for (j in i + 1 until free.size)
            if (Faces.matches(faces[free[i]], faces[free[j]])) out += intArrayOf(free[i], free[j])
        return out
    }
}

/** Looks for a way to clear what is left. */
object Solver {
    sealed interface Result {
        class Clear(val moves: List<IntArray>) : Result
        data object Impossible : Result
        data object Unknown : Result
    }

    fun solve(g: Graph, faces: IntArray, start: BooleanArray, budget: Int = 20_000): Result {
        val present = start.copyOf()
        val path = ArrayList<IntArray>()
        val seen = HashSet<Key>()
        var nodes = 0
        var left = present.count { it }

        fun take(m: IntArray) { present[m[0]] = false; present[m[1]] = false; left -= 2; path += m }
        fun back(n: Int) { while (path.size > n) { val m = path.removeAt(path.size - 1); present[m[0]] = true; present[m[1]] = true; left += 2 } }

        // true: cleared, false: dead end, null: ran out of budget
        fun go(): Boolean? {
            val mark = path.size
            // When every remaining tile of a group is free and they pair off, taking them can never hurt.
            while (true) {
                val m = Dealer.moves(g, faces, present)
                if (m.isEmpty()) { if (left == 0) return true; back(mark); return false }
                val counts = IntArray(36)
                for (i in present.indices) if (present[i]) counts[Faces.group(faces[i])]++
                val byGroup = m.groupBy { Faces.group(faces[it[0]]) }
                val safe = byGroup.entries.firstOrNull { (grp, l) -> l.size == counts[grp] * (counts[grp] - 1) / 2 }
                if (safe != null) { take(safe.value.first()); continue }
                if (!seen.add(Key.of(present))) { back(mark); return false }
                if (++nodes > budget) { back(mark); return null }
                val here = path.size
                // Try the pair that opens the most first.
                for (mv in m.sortedByDescending { g.below[it[0]].size + g.below[it[1]].size + g.slots[it[0]].z + g.slots[it[1]].z }) {
                    take(mv)
                    when (go()) {
                        true -> return true
                        null -> { back(mark); return null }
                        false -> back(here)
                    }
                }
                back(mark)
                return false
            }
        }
        return when (go()) { true -> Result.Clear(path.toList()); false -> Result.Impossible; null -> Result.Unknown }
    }

    private data class Key(val a: Long, val b: Long, val c: Long) {
        companion object {
            fun of(p: BooleanArray): Key {
                val w = LongArray(3)
                for (i in p.indices) if (p[i]) w[i shr 6] = w[i shr 6] or (1L shl (i and 63))
                return Key(w[0], w[1], w[2])
            }
        }
    }
}
