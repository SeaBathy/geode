package geode.core

import kotlin.math.abs
import kotlin.test.*

class CoreTest {
    private fun playOut(start: Game, graph: Graph = Graph(start.slots)): Game {
        val r = Solver.solve(graph, start.faces.toIntArray(), start.present(), 200_000)
        assertTrue(r is Solver.Result.Clear, "${start.layoutId} ${start.number} not solved: $r")
        return r.moves.fold(start) { g, m -> g.match(graph, m[0], m[1], 0) }
    }

    @Test fun `every shape is even, supported and has no overlaps`() {
        val shapes = Layouts.all + (1L..400L).map { Layouts.procedural(it, 24 + (it % 70).toInt()) }
        assertEquals(Layouts.all.size, Layouts.byId.size)
        for (l in shapes) {
            assertEquals(0, l.size % 2, "${l.id} has ${l.size} tiles")
            for (a in l.slots) {
                assertTrue(l.slots.none { it !== a && it.z == a.z && abs(it.x - a.x) < 2 && abs(it.y - a.y) < 2 }, "${l.id} overlap at $a")
                if (a.z > 0) for (dx in 0..1) for (dy in 0..1) assertTrue(
                    l.slots.any { it.z == a.z - 1 && a.x + dx in it.x..it.x + 1 && a.y + dy in it.y..it.y + 1 }, "${l.id} floating at $a")
            }
            if (l.id != "turtle") assertTrue(l.slots.maxOf { it.x } <= 14, "${l.id} too wide for a phone")
            assertNotNull(Dealer.peel(Graph(l.slots), BooleanArray(l.size) { true }, Rng(5), 2000), l.id)
        }
    }

    @Test fun `level shapes are left-right symmetric`() {
        for (s in 1L..200L) {
            val l = Layouts.procedural(s, 50)
            val w = l.slots.maxOf { it.x }
            val set = l.slots.toSet()
            assertTrue(l.slots.all { Slot(w - it.x, it.y, it.z) in set }, "seed $s")
        }
    }

    @Test fun `classic turtle has 144 tiles`() = assertEquals(144, Layouts.byId.getValue("turtle").size)

    @Test fun `free tile rule`() {
        val g = Graph(listOf(Slot(0, 0, 0), Slot(2, 0, 0), Slot(4, 0, 0), Slot(0, 0, 1)))
        val p = BooleanArray(4) { true }
        assertFalse(g.free(0, p)); assertFalse(g.free(1, p)); assertTrue(g.free(2, p)); assertTrue(g.free(3, p))
        assertEquals(listOf(3), g.blockers(0, p)); assertEquals(listOf(0, 2), g.blockers(1, p))
        p[3] = false
        assertTrue(g.free(0, p))
    }

    @Test fun `half-step neighbours block too`() {
        val g = Graph(listOf(Slot(0, 1, 0), Slot(2, 0, 0), Slot(4, 1, 0)))
        assertFalse(g.free(1, BooleanArray(3) { true }))
    }

    @Test fun `first 300 levels and a year of dailies can be cleared`() {
        val unknown = ArrayList<String>()
        val boards = (1..300).map { Game.journey(it) } + (20_000L..20_365L).map { Game.daily(it) }
        for (b in boards) {
            assertTrue(b.faces.groupBy { Faces.group(it) }.values.all { it.size % 2 == 0 })
            when (Solver.solve(Graph(b.slots), b.faces.toIntArray(), b.present(), 20_000)) {
                is Solver.Result.Clear -> {}
                Solver.Result.Impossible -> fail("${b.mode} ${b.number} cannot be cleared")
                Solver.Result.Unknown -> unknown += "${b.mode} ${b.number}"
            }
        }
        println("solver ran out of budget on ${unknown.size} of ${boards.size}: $unknown")
        assertTrue(unknown.size < boards.size / 20)
    }

    @Test fun `every shape deals at every difficulty and gentle is easier`() {
        var gentle = 0f; var tricky = 0f
        for (l in Layouts.all) for (d in Difficulty.entries) {
            val g = Game.start(Mode.FREE, 0, l, d, 99)
            val e = Dealer.ease(Graph(l.slots), g.faces.toIntArray(), Rng(1), 60)
            if (d == Difficulty.GENTLE) gentle += e
            if (d == Difficulty.TRICKY) tricky += e
            println("${l.id} ${l.size} $d careless play clears ${(e * 100).toInt()}%")
        }
        assertTrue(gentle > tricky)
    }

    @Test fun `boards are the same for the same day`() {
        assertEquals(Game.daily(20_800), Game.daily(20_800))
        assertNotEquals(Game.daily(20_800).faces, Game.daily(20_801).faces)
        assertEquals(Game.journey(37), Game.journey(37))
    }

    @Test fun `undo all the way returns the first position`() {
        val start = Game.journey(12)
        val g = Graph(start.slots)
        var s = start
        repeat(8) { s = s.moves(g).first().let { m -> s.match(g, m[0], m[1], 0) } }
        s = s.shuffle()
        s = s.moves(Graph(s.slots)).first().let { m -> s.match(Graph(s.slots), m[0], m[1], 0) }
        while (s.history.isNotEmpty()) s = s.undo()
        assertEquals(start.faces, s.faces); assertEquals(start.slots, s.slots); assertEquals(start.crystals, s.crystals)
        assertEquals(emptySet(), s.removed); assertEquals(0, s.score); assertEquals(0, s.combo); assertEquals(emptyMap(), s.gems)
    }

    @Test fun `careless play plus shuffles always finishes`() {
        for (seed in 1L..250L) {
            val l = Layouts.all[(seed % Layouts.all.size).toInt()]
            var s = Game.start(Mode.FREE, 0, l, Difficulty.TRICKY, seed)
            val rng = Rng(seed)
            val before = s.faces.sorted()
            var guard = 0
            while (!s.won) {
                val g = Graph(s.slots)
                val m = s.moves(g)
                if (m.isEmpty()) {
                    val n = s.shuffle()
                    assertEquals(before, n.faces.sorted(), "shuffle must keep the same tiles")
                    assertEquals(s.removed, n.removed)
                    assertEquals(s.crystals.size, n.crystals.size)
                    assertTrue(n.moves(Graph(n.slots)).isNotEmpty(), "no move straight after a shuffle")
                    s = n
                } else s = m[rng.nextInt(m.size)].let { s.match(g, it[0], it[1], 0) }
                assertTrue(++guard < 500)
            }
            assertEquals(s.gems.getOrDefault(Gem.DIAMOND, 0), maxOf(2, l.size / 16))
        }
    }

    @Test fun `a stacked last pair is rescued by a shuffle`() {
        val s = Game(Mode.FREE, 0, "x", "x", Difficulty.GENTLE, 1, listOf(Slot(0, 0, 0), Slot(0, 0, 1)), listOf(3, 3), setOf(1))
        assertTrue(s.moves(Graph(s.slots)).isEmpty())
        val n = s.shuffle()
        assertEquals(1, n.moves(Graph(n.slots)).size)
        assertEquals(s.slots, n.undo().slots)
    }

    @Test fun `following hints clears the board`() {
        for (level in listOf(1, 7, 20, 33, 60)) {
            var s = Game.journey(level)
            val g = Graph(s.slots)
            while (!s.won) { val h = assertNotNull(s.hint(g, 50_000)); assertTrue(h.safe); s = s.match(g, h.a, h.b, 0) }
        }
    }

    @Test fun `solver spots a hopeless board`() {
        // 1 sits on 1 and 2 sits on 2: the tops differ, so nothing can ever move.
        val g = Graph(listOf(Slot(0, 0, 0), Slot(4, 0, 0), Slot(0, 0, 1), Slot(4, 0, 1)))
        assertEquals(Solver.Result.Impossible, Solver.solve(g, intArrayOf(1, 2, 1, 2), BooleanArray(4) { true }))
        assertTrue(Solver.solve(g, intArrayOf(1, 1, 2, 2), BooleanArray(4) { true }) is Solver.Result.Clear)
    }

    @Test fun `chains grow inside the window and lapse after it`() {
        var s = Game.journey(12)
        val g = Graph(s.slots)
        fun step(ms: Long, window: Long) { s = s.copy(elapsedMs = s.elapsedMs + ms); s = s.moves(g).first().let { s.match(g, it[0], it[1], window) } }
        step(1000, 6000); assertEquals(1, s.combo)
        step(5999, 6000); assertEquals(2, s.combo)
        step(6000, 6000); assertEquals(3, s.combo)
        step(6001, 6000); assertEquals(1, s.combo); assertEquals(3, s.bestCombo)
        step(999_999, 0); assertEquals(2, s.combo)
        assertEquals(0, s.hinted().combo); assertEquals(1, s.hinted().hints)
    }

    @Test fun `flowers match flowers and seasons match seasons only`() {
        assertTrue(Faces.matches(34, 37)); assertTrue(Faces.matches(38, 41)); assertFalse(Faces.matches(37, 38)); assertFalse(Faces.matches(0, 1))
        assertEquals(Faces.COUNT, (0 until Faces.COUNT).map { Faces.name(it) }.toSet().size)
    }

    @Test fun `streak counts, rests and breaks`() {
        assertEquals(0, Streak.of(emptySet(), 10).length)
        assertEquals(3, Streak.of(setOf(8, 9, 10), 10).length)
        assertEquals(2, Streak.of(setOf(8, 9), 10).length, "today is not over yet")
        assertEquals(0, Streak.of(setOf(7, 8), 10).length)
        val week = (1L..7L).toSet()
        assertEquals(1, Streak.of(week, 7).restDays)
        Streak.of(week + 9L, 9).let { assertEquals(8, it.length); assertEquals(0, it.restDays); assertEquals(setOf(8L), it.rested) }
        assertEquals(1, Streak.of(week + 10L, 10).length, "two missed days need two rests")
        assertEquals(7, Streak.of(week, 400).longest); assertEquals(0, Streak.of(week, 400).length)
        assertEquals(1, Streak.of(setOf(5, 99), 5).length, "days in the future are ignored")
    }

    @Test fun `finishing banks everything once`() {
        val won = playOut(Game.journey(1))
        val f = Profile().finish(won, 100)
        assertEquals(2, f.profile.level); assertEquals(won.gems, f.profile.gems); assertEquals(1, f.profile.boardsCleared)
        assertTrue(won.flawless); assertTrue(Milestone.FIRST in f.newMilestones); assertTrue(f.streakGrew)
        val again = f.profile.finish(won, 100)
        assertEquals(2, again.profile.level, "replaying an old level does not skip ahead")
        assertTrue(again.newMilestones.none { it == Milestone.FIRST }); assertFalse(again.streakGrew)
    }

    @Test fun `giving up a board keeps its gems`() {
        val s = Game.journey(5).let { b -> Graph(b.slots).let { g -> b.moves(g).first().let { b.match(g, it[0], it[1], 0) } } }
        val p = Profile().bank(s)
        assertEquals(s.gems, p.gems); assertEquals(0, p.boardsCleared); assertEquals(1, p.level)
    }

    @Test fun `backup survives a round trip and rejects junk`() {
        val b = Game.journey(9).let { b -> Graph(b.slots).let { g -> b.moves(g).first().let { b.match(g, it[0], it[1], 0) } } }.shuffle()
        val won = playOut(Game.daily(20_500))
        val full = Saves.Backup(profile = Profile().finish(won, 20_500).profile, games = mapOf("JOURNEY" to b))
        assertEquals(full, Saves.decode(Saves.encode(full)))
        assertNull(Saves.decode("")); assertNull(Saves.decode("{}")); assertNull(Saves.decode("""{"app":"other","profile":{}}"""))
        assertNull(Saves.decode(Saves.encode(full.copy(games = mapOf("x" to b.copy(faces = b.faces.drop(1)))))))
        assertNotNull(Saves.decode("""{"app":"geode","profile":{"level":3,"fromTheFuture":true}}"""))
    }
}
