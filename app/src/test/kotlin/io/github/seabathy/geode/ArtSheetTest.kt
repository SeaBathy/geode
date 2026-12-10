package io.github.seabathy.geode

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import geode.core.*
import io.github.seabathy.geode.art.*
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.io.File

fun Bitmap.save(name: String) = File("build/shots").apply { mkdirs() }.let { d -> File(d, "$name.png").outputStream().use { compress(Bitmap.CompressFormat.PNG, 100, it) } }

@RunWith(RobolectricTestRunner::class)
class ArtSheetTest {
    private val ctx get() = RuntimeEnvironment.getApplication()

    private fun sheet(look: Look, back: Int): Bitmap {
        val art = TileArt(ctx, look, 120f)
        val b = Bitmap.createBitmap(14 * 130 + 20, 3 * 184 + 20, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        c.drawColor(back)
        for (f in 0 until Faces.COUNT) c.drawBitmap(art.tile(f, f % 11 == 5), 10f + f % 14 * 130, 10f + f / 14 * 184, null)
        return b
    }

    @Test fun faces() {
        sheet(Look(FaceSet.CLASSIC, Material.IVORY, false, false), 0xFF152F2A.toInt()).save("art_classic")
        sheet(Look(FaceSet.NUMBERS, Material.PORCELAIN, false, false), 0xFF2A3540.toInt()).save("art_numbers")
        sheet(Look(FaceSet.JEWELS, Material.ONYX, false, false), 0xFF2C2842.toInt()).save("art_jewels")
        sheet(Look(FaceSet.CLASSIC, Material.JADE, true, true), 0xFF44302A.toInt()).save("art_labels")
    }

    @Test fun `every face looks different`() {
        for (set in FaceSet.entries) for (strong in listOf(false, true)) {
            val art = TileArt(ctx, Look(set, Material.IVORY, strong, false), 60f)
            val px = (0 until Faces.COUNT).map { f -> art.tile(f, false).let { b -> IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) } } }
            for (i in px.indices) for (j in i + 1 until px.size) {
                val diff = px[i].indices.count { k -> (0..16 step 8).sumOf { s -> kotlin.math.abs((px[i][k] ushr s and 255) - (px[j][k] ushr s and 255)) } > 90 }
                assertTrue("$set: ${Faces.name(i)} and ${Faces.name(j)} are too alike ($diff)", diff > 120)
            }
        }
    }

    @Test fun gems() {
        val b = Bitmap.createBitmap(1640, 660, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        c.drawColor(0xFF152F2A.toInt())
        Gem.entries.forEachIndexed { i, g ->
            c.drawBitmap(GemArt.bitmap(g, 170), 20f + i * 202, 15f, null)
            for (k in 0..3) c.drawBitmap(GemArt.shard(Palette.gem(g), 60, k * 7L + i), 20f + i * 202 + k * 45, 195f, null)
            c.drawBitmap(GemArt.bitmap(g, 48), 70f + i * 202, 262f, null)
            c.drawBitmap(GemArt.cluster(g, (i % 6) + 1, 190, 170, 0xFF5A6B66.toInt(), 0xFF2E3D39.toInt()), 10f + i * 202, 310f, null)
            c.drawBitmap(GemArt.cluster(g, 6, 190, 170, 0xFF5A6B66.toInt(), 0xFF2E3D39.toInt()), 10f + i * 202, 480f, null)
        }
        b.save("art_gems")
    }
}
