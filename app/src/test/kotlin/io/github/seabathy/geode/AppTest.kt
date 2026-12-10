package io.github.seabathy.geode

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import geode.core.*
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.io.File

/** Drives the real app: taps on the board, buttons, back, rotation, leaving and returning. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w411dp-h914dp-xhdpi")
class AppTest {
    @get:Rule val ui = createAndroidComposeRule<MainActivity>()
    private val m get() = ui.activity.model

    private fun shot(name: String) {
        ui.waitForIdle()
        val v = ui.activity.window.decorView
        ui.runOnUiThread { Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888).also { v.draw(Canvas(it)) }.save(name) }
    }

    private fun run(ms: Long) { shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(ms)); ui.mainClock.advanceTimeBy(ms); ui.waitForIdle() }
    private fun ready() { ui.waitUntil(20_000) { m.game != null && !m.dealing }; run(1500) }
    private fun tap(i: Int) { val (x, y) = m.scene.tileCentre(i); ui.onNodeWithTag("board").performTouchInput { down(Offset(x, y)); up() }; ui.waitForIdle() }
    private fun matchOne(): Boolean {
        val g = m.game!!
        val h = g.hint(Graph(g.slots), 50_000) ?: return false
        tap(h.a); assertEquals(h.a, m.selected)
        tap(h.b); assertEquals(g.removed + h.a + h.b, m.game!!.removed)
        return true
    }
    private fun seed(p: Profile) { ui.runOnUiThread { assertTrue(m.importText(Saves.encode(Saves.Backup(profile = p)))) }; ui.waitForIdle() }

    private fun veteran(): Profile {
        val t = m.today()
        return Profile(
            level = 47, boardsCleared = 112, flawless = 31, pairs = 3480, playMs = 41_000_000, bestCombo = 18, bestScore = 14_260, tutorialDone = true,
            gems = mapOf(Gem.SAPPHIRE to 812, Gem.EMERALD to 640, Gem.RUBY to 2105, Gem.AMETHYST to 310, Gem.CITRINE to 118, Gem.ROSE to 44, Gem.AQUAMARINE to 12, Gem.DIAMOND to 205),
            days = ((t - 12)..(t - 5)).toSet() + ((t - 3)..(t - 1)).toSet(),
            daily = ((t - 12)..(t - 1) step 2).associateWith { DailyResult(245_000, 8200, it % 3 == 0L) },
            best = mapOf("heart" to Best(198_000, 7400, 9, 3), "turtle" to Best(912_000, 14_260, 18, 1)),
            milestones = mapOf("FIRST" to t, "BOARDS_10" to t, "BOARDS_50" to t, "CHAIN_5" to t, "CHAIN_12" to t, "STREAK_7" to t, "TURTLE" to t),
        )
    }

    @Test fun `first level from the first tap to the next level`() {
        seed(Profile()); shot("1_home_new")
        ui.onNodeWithText("Level 1").performClick(); ready()
        ui.onNodeWithText("Tap two tiles that match", substring = true).assertExists()
        shot("2_first_level")
        assertTrue(matchOne()); run(120)
        ui.onNodeWithText("Dark tiles are locked", substring = true).assertExists()
        while (!m.game!!.won) { assertTrue(matchOne()); run(300) }
        run(1600); shot("3_win_burst")
        run(3000)
        ui.onNodeWithText("Cleared without help").assertExists()
        shot("4_win")
        assertEquals(2, m.profile.level); assertTrue(m.profile.tutorialDone); assertEquals(m.game!!.gemCount, m.shownGems); assertEquals(m.game!!.gems, m.profile.gems)
        ui.onNodeWithText("Level 2").performClick(); ready()
        assertEquals(2L, m.game!!.number)
    }

    @Test fun `locked tiles, changing your mind, dragging`() {
        seed(veteran())
        ui.onNodeWithText("Level 47").performClick(); ready()
        val g = m.game!!; val gr = Graph(g.slots); val p = g.present()
        val locked = g.slots.indices.first { !gr.free(it, p) && !gr.covered(it, p) && m.scene.tileCentre(it).let { (x, y) -> m.scene.hit(x, y) == it } }
        tap(locked); assertEquals(-1, m.selected)
        val a = gr.freeTiles(p).first(); tap(a); assertEquals(a, m.selected); tap(a); assertEquals(-1, m.selected)
        val mv = g.moves(gr).first()
        val (ax, ay) = m.scene.tileCentre(mv[0]); val (bx, by) = m.scene.tileCentre(mv[1])
        ui.onNodeWithTag("board").performTouchInput { down(Offset(ax, ay)); moveTo(Offset((ax + bx) / 2, (ay + by) / 2)); moveTo(Offset(bx, by)); up() }
        ui.waitForIdle()
        assertEquals(setOf(mv[0], mv[1]), m.game!!.removed)
        ui.onNodeWithText("Undo").performClick(); ui.waitForIdle()
        assertEquals(emptySet<Int>(), m.game!!.removed); assertEquals(0, m.shownGems)
        ui.onNodeWithText("Shuffle").performClick(); run(1500)
        assertEquals(1, m.game!!.shuffles); assertNotEquals(g.faces, m.game!!.faces)
        ui.onNodeWithText("Hint").performClick()
        ui.waitUntil(10_000) { m.game!!.hints == 1 }
        run(400); shot("5_hint")
    }

    @Test fun `running out of matches offers a way on`() {
        seed(veteran().copy(level = 60))
        ui.onNodeWithText("Level 60").performClick(); ready()
        var guard = 0
        val rng = Rng(3)
        while (m.movesLeft > 0 && !m.game!!.won && guard++ < 200) { val l = m.game!!.moves(Graph(m.game!!.slots)); val k = l[rng.nextInt(l.size)]; tap(k[0]); tap(k[1]); run(200) }
        if (!m.game!!.won) {
            assertEquals(Notice.NO_MOVES, m.notice); run(1500); shot("6_stuck")
            ui.onNodeWithText("Shuffle").performClick(); run(1500)
            assertTrue(m.movesLeft > 0); assertEquals(Notice.NONE, m.notice)
        }
    }

    @Test fun `a board survives leaving and a restart of the app`() {
        seed(veteran())
        ui.onNodeWithText("Daily board").performClick(); ui.waitForIdle()
        shot("7_daily")
        ui.onNodeWithText("Play").performScrollTo().performClick(); ready()
        repeat(3) { matchOne(); run(900) }
        val before = m.game!!
        ui.runOnUiThread { ui.activity.onBackPressedDispatcher.onBackPressed() }; ui.waitForIdle()
        assertNull(m.game)
        val disk = Store(RuntimeEnvironment.getApplication().filesDir)
        ui.waitUntil(5000) { disk.loadGames()["DAILY"]?.removed == before.removed }
        assertEquals(47, disk.loadProfile().level)
        ui.onNodeWithText("Continue").performScrollTo().performClick(); ready()
        assertEquals(before.removed, m.game!!.removed); assertEquals(before.gemCount, m.shownGems)
    }

    @Test fun `half-written or damaged saves do not crash or wipe history`() {
        val dir = RuntimeEnvironment.getApplication().filesDir
        File(dir, "games.json").writeText("""{"JOURNEY":{"mode":"JOU""")
        File(dir, "profile.json").writeText("{broken")
        val s = Store(dir)
        assertEquals(emptyMap<String, Game>(), s.loadGames()); assertEquals(Profile(), s.loadProfile())
        assertEquals("{broken", File(dir, "profile-unreadable.json").readText())
        assertFalse(m.importText("not a save"))
    }

    @Test fun `every page and every theme`() {
        seed(veteran())
        shot("8_home")
        for ((label, s) in listOf("Boards" to Screen.BOARDS, "Gems" to Screen.GEMS, "Records" to Screen.RECORDS)) {
            ui.onNodeWithText(label).performScrollTo().performClick(); ui.waitForIdle(); assertEquals(s, m.screen); run(400); shot("9_${label.lowercase()}")
            ui.onNodeWithContentDescription("Back").performClick(); run(400)
        }
        ui.onNodeWithContentDescription("How to play").performClick(); run(400); shot("9_help"); ui.onNodeWithContentDescription("Back").performClick(); run(400)
        ui.onNodeWithContentDescription("Settings").performClick(); run(400); shot("9_settings")
        ui.onNodeWithText("Crystal effects").performScrollTo(); shot("9_settings2")
        ui.onNodeWithText("Erase progress").performScrollTo(); shot("9_settings3")
        ui.onNodeWithText("Erase progress").performClick(); ui.waitForIdle(); ui.onNodeWithText("Cancel").performClick(); ui.waitForIdle(); assertEquals(47, m.profile.level)
        ui.onNodeWithContentDescription("Back").performClick(); run(400)
        val looks = listOf(Triple(Backdrop.PINE, Material.IVORY, FaceSet.CLASSIC), Triple(Backdrop.DUSK, Material.ROSE, FaceSet.JEWELS), Triple(Backdrop.SLATE, Material.PORCELAIN, FaceSet.NUMBERS), Triple(Backdrop.CLAY, Material.AMBER, FaceSet.CLASSIC), Triple(Backdrop.INK, Material.ONYX, FaceSet.JEWELS), Triple(Backdrop.PAPER, Material.JADE, FaceSet.CLASSIC))
        ui.runOnUiThread { m.playFree(Layouts.byId.getValue("lantern"), Difficulty.BALANCED) }; ready()
        for ((b, t, f) in looks) {
            ui.runOnUiThread { m.change { it.copy(backdrop = b, material = t, faces = f, chain = ChainTime.ENDLESS) } }; run(300)
            repeat(2) { matchOne(); run(if (it == 0) 900 else 460) }
            shot("theme_${b.name.lowercase()}")
        }
        ui.onNodeWithContentDescription("Pause").performClick(); run(400); shot("9_pause")
        ui.onNodeWithText("Home").performClick(); ui.waitForIdle(); assertEquals(Screen.HOME, m.screen)
        ui.onNodeWithText("Boards").performScrollTo().performClick(); ui.waitForIdle(); ui.onNodeWithText("Continue Lantern").assertExists()
    }

    @Test @Config(qualifiers = "w914dp-h411dp-land-xhdpi") fun `sideways`() {
        seed(veteran()); shot("wide_home")
        ui.runOnUiThread { m.playFree(Layouts.byId.getValue("turtle"), Difficulty.BALANCED) }; ready()
        repeat(3) { matchOne(); run(500) }
        shot("wide_turtle")
    }

    @Test @Config(qualifiers = "w800dp-h1280dp-xhdpi") fun `tablet`() {
        seed(veteran()); shot("tablet_home")
        ui.runOnUiThread { m.playFree(Layouts.byId.getValue("mountain"), Difficulty.BALANCED) }; ready(); shot("tablet_game")
    }

    @Test @Config(qualifiers = "w320dp-h568dp-hdpi", fontScale = 1.6f) fun `small phone with large text`() {
        seed(veteran()); shot("small_home")
        ui.runOnUiThread { m.playFree(Layouts.byId.getValue("heart"), Difficulty.GENTLE) }; ready()
        repeat(3) { matchOne(); run(600) }; shot("small_game")
        ui.onNodeWithContentDescription("Pause").performClick(); run(400); shot("small_pause")
    }

    @Test fun `playable with a screen reader`() {
        shadowOf(ui.activity.getSystemService(android.view.accessibility.AccessibilityManager::class.java)).setTouchExplorationEnabled(true)
        seed(Profile())
        ui.onNodeWithText("Level 1").performClick(); ready()
        val g = m.game!!; val h = g.hint(Graph(g.slots))!!
        ui.onAllNodesWithContentDescription(Faces.name(g.faces[h.a]), substring = true).onFirst().assertExists()
        ui.onAllNodes(hasContentDescription(", locked", substring = true)).onFirst().assertExists()
    }
}
