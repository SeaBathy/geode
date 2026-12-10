package io.github.seabathy.geode

import android.graphics.*
import geode.core.*
import geode.core.Effects
import io.github.seabathy.geode.art.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w411dp-h914dp-xhdpi")
class SceneTest {
    private val w = 822
    private val h = 1500
    private val pine = Palette.scheme(Backdrop.PINE, true)

    private fun scene(fx: Effects = Effects.FULL) = BoardScene(RuntimeEnvironment.getApplication()).apply {
        effects = fx; accent = pine.accent; shade = pine.shade; gemTargetX = w - 60f; gemTargetY = 50f
        setLook(Look(FaceSet.CLASSIC, Material.IVORY, false, false)); resize(16f, 120f, w - 16f, h - 60f)
    }

    private fun frame(s: BoardScene) = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).also {
        val c = Canvas(it)
        c.drawPaint(Paint().apply { shader = LinearGradient(0f, 0f, 0f, h.toFloat(), pine.top, pine.bottom, Shader.TileMode.CLAMP) })
        s.draw(c)
    }

    private fun strip(name: String, frames: List<Bitmap>, crop: Rect, perRow: Int) {
        val rows = (frames.size + perRow - 1) / perRow
        val b = Bitmap.createBitmap(crop.width() * perRow, crop.height() * rows, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        frames.forEachIndexed { i, f -> c.drawBitmap(f, crop, Rect(0, 0, crop.width(), crop.height()).apply { offset(i % perRow * crop.width(), i / perRow * crop.height()) }, null) }
        b.save(name)
    }

    private fun BoardScene.run(sec: Float) { var t = 0f; while (t < sec) { update(1 / 60f); t += 1 / 60f } }

    @Test fun `film a match`() {
        for (chain in listOf(1, 9)) {
            var g = Game.start(Mode.FREE, 0, Layouts.byId.getValue("butterfly"), Difficulty.BALANCED, 4)
            val gr = Graph(g.slots)
            val s = scene()
            s.show(g, gr, deal = false)
            s.run(.1f)
            g = g.copy(combo = chain - 1)
            val p = g.moves(gr).let { l -> l.firstOrNull { m -> chain > 1 && (m[0] in g.crystals || m[1] in g.crystals) } ?: l.first() }
            s.select(p[0]); s.run(.2f)
            val frames = arrayListOf(frame(s))
            val n = g.match(gr, p[0], p[1], 0)
            s.match(g, n, gr, p[0], p[1], (n.history.last() as Step.Match).gems)
            repeat(11) { k -> s.run(if (k < 8) .058f else .13f); frames += frame(s) }
            strip("fx_chain$chain", frames, Rect(0, 0, w, h - 200), 6)
        }
    }

    @Test fun `deal, shuffle and celebration`() {
        val g = Game.start(Mode.FREE, 0, Layouts.byId.getValue("diamond"), Difficulty.BALANCED, 4)
        val gr = Graph(g.slots)
        val s = scene()
        s.show(g, gr, deal = true)
        val f = ArrayList<Bitmap>()
        repeat(4) { s.run(.16f); f += frame(s) }
        s.run(2f); s.hint(0, 1); s.shuffle(g.shuffle(), gr)
        repeat(4) { s.run(.19f); f += frame(s) }
        s.run(1f)
        s.celebrate(mapOf(Gem.RUBY to 9, Gem.EMERALD to 9, Gem.DIAMOND to 4, Gem.AMETHYST to 5), w.toFloat(), h.toFloat())
        repeat(4) { s.run(.4f); f += frame(s) }
        strip("fx_flow", f, Rect(0, 0, w, h), 6)
    }

    @Test fun `gems all land and the scene goes to sleep`() {
        for (fx in Effects.entries) {
            var g = Game.journey(3)
            val gr = Graph(g.slots)
            val s = scene(fx)
            var landed = 0; var contacts = 0; var cleared = 0
            s.listener = object : BoardScene.Listener {
                override fun onContact(combo: Int, diamonds: Int) { contacts++ }
                override fun onGemLanded(gem: Gem) { landed++ }
                override fun onCleared() { cleared++ }
            }
            s.show(g, gr, deal = true)
            var moves = 0
            while (!g.won) {
                val h = g.hint(gr)!!
                val n = g.match(gr, h.a, h.b, 0)
                s.match(g, n, gr, h.a, h.b, (n.history.last() as Step.Match).gems)
                g = n; moves++
                s.run(.05f) // far quicker than the effects, so many overlap
                frame(s)
            }
            s.run(4f)
            assertEquals(moves, contacts); assertEquals(1, cleared)
            assertEquals("$fx", g.gemCount, landed)
            assertFalse("$fx still drawing", s.busy)
        }
    }

    @Test fun `playing on during a shuffle does not bring tiles back`() {
        for (wait in listOf(.02f, .3f, .6f)) {
            var g = Game.journey(12)
            val gr = Graph(g.slots)
            val s = scene()
            s.show(g, gr, deal = false)
            g = g.shuffle(); s.shuffle(g, gr); s.run(wait)
            val m = g.moves(gr).first()
            val n = g.match(gr, m[0], m[1], 0)
            s.match(g, n, gr, m[0], m[1], (n.history.last() as Step.Match).gems)
            s.run(3f)
            assertEquals(n.slots.indices.toSet() - n.removed, s.showing)
            val u = n.undo()
            s.shuffle(n.shuffle(), gr); s.run(.1f); s.undoMatch(u, gr, m[0], m[1]); s.run(3f)
            assertEquals(u.slots.indices.toSet(), s.showing)
            assertFalse(s.busy)
        }
    }

    @Test fun `taps land on the top tile`() {
        val g = Game.start(Mode.FREE, 0, Layouts.byId.getValue("turtle"), Difficulty.BALANCED, 4)
        val gr = Graph(g.slots)
        val s = scene()
        s.show(g, gr, deal = false)
        val p = g.present()
        for (zoom in listOf(1f, 2f)) {
            s.transform(w / 2f, h / 2f, 0f, 0f, zoom)
            for (i in gr.freeTiles(p)) s.tileCentre(i).let { (x, y) -> assertEquals(i, s.hit(x, y)) }
        }
        assertEquals(-1, s.hit(-900f, -900f))
    }
}
