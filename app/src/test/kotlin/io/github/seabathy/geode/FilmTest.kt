package io.github.seabathy.geode

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import geode.core.*
import io.github.seabathy.geode.art.BoardScene
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.io.File
import java.time.Duration

/** Records real play as numbered frames plus a list of sounds. Only runs with GEODE_FILM=1; see tools/make_film.py. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w360dp-h720dp-xhdpi")
class FilmTest {
    @get:Rule val ui = createAndroidComposeRule<MainActivity>()

    @Test fun film() {
        assumeTrue(System.getenv("GEODE_FILM") == "1")
        val m = ui.activity.model
        val dir = File("build/film").apply { deleteRecursively(); mkdirs() }
        val log = StringBuilder()
        var n = 0
        ui.runOnUiThread { m.importText(Saves.encode(Saves.Backup(profile = Profile(level = 5, tutorialDone = true, settings = Settings(chain = ChainTime.ENDLESS))))) }
        ui.waitForIdle()
        fun sound(name: String, gain: Float) { log.append("${n / 30f} $name $gain\n") }
        val inner = m.scene.listener
        m.scene.listener = object : BoardScene.Listener {
            override fun onContact(combo: Int, diamonds: Int) {
                inner.onContact(combo, diamonds)
                sound("match_%02d".format(if (combo <= 12) combo else 10 + (combo - 1) % 3), 1f)
                if (diamonds > 0) sound("diamond", .8f)
                if (combo >= 5 && combo % 5 == 0) sound("surge", .7f)
            }
            override fun onGemLanded(gem: Gem) { inner.onGemLanded(gem); sound("gem", .5f) }
        }
        fun frames(count: Int) = repeat(count) {
            shadowOf(android.os.Looper.getMainLooper()).idleFor(Duration.ofMillis(33))
            ui.mainClock.advanceTimeBy(33)
            val v = ui.activity.window.decorView
            ui.runOnUiThread { Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888).also { v.draw(Canvas(it)) }.let { b -> File(dir, "%04d.jpg".format(n++)).outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 93, it) } } }
        }
        ui.mainClock.autoAdvance = false
        frames(12)
        ui.runOnUiThread { m.playJourney() }
        while (m.game == null) { Thread.sleep(20); shadowOf(android.os.Looper.getMainLooper()).idle() }
        sound("deal", 1f)
        frames(42)
        fun tap(i: Int) { val (x, y) = m.scene.tileCentre(i); ui.onNodeWithTag("board").performTouchInput { down(Offset(x, y)); up() } }
        while (!m.game!!.won) {
            val g = m.game!!
            val h = g.hint(Graph(g.slots), 50_000)!!
            tap(h.a); sound("select", 1f); frames(7)
            tap(h.b); frames(if (g.combo < 3) 24 else 14)
        }
        while (m.result == null) { val before = n; frames(1); if (n - before > 200) break }
        sound("win", 1f)
        frames(80)
        File(dir, "sounds.txt").writeText(log.toString())
    }
}
