package io.github.seabathy.geode.art

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import geode.core.FaceSet
import geode.core.Faces
import geode.core.Gem
import geode.core.Material
import geode.core.Suit
import io.github.seabathy.geode.R
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

data class Look(val faces: FaceSet, val material: Material, val strong: Boolean, val labels: Boolean)

/**
 * Tile pictures at one exact pixel size. Faces are laid out on a 100 x 130 grid and drawn once, so
 * a frame only copies bitmaps.
 */
class TileArt(context: Context, val look: Look, /** Face width in pixels. */ val w: Float) {
    val h = w * RATIO
    private val depthX = w * DEPTH_X
    private val depthY = w * DEPTH_Y

    /** Room around the face inside each bitmap. */
    val margin = w * .06f
    private val stone = Palette.stone(look.material, look.strong)
    private val han: Typeface = context.resources.getFont(R.font.tiles)
    private val latin: Typeface = context.resources.getFont(R.font.figtree_bold)
    private val cache = HashMap<Int, Bitmap>()
    private val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)
    private val bw = (w + depthX + margin * 2).toInt() + 1
    private val bh = (h + depthY + margin * 2).toInt() + 1
    private val radius = w * .13f
    private val dark = look.material == Material.ONYX
    private val jewels = look.faces == FaceSet.JEWELS
    private val numbers = look.faces != FaceSet.CLASSIC

    fun tile(face: Int, crystal: Boolean): Bitmap = cache.getOrPut(face * 2 + if (crystal) 1 else 0) {
        Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888).also { b ->
            val c = Canvas(b)
            c.translate(margin, margin)
            body(c, crystal)
            c.save()
            c.scale(w / 100f, w / 100f)
            if (look.labels) {
                label(c, face)
                c.translate(21f, 25f)
                c.scale(.73f, .73f)
            } else {
                c.translate(8f, 10.4f)
                c.scale(.84f, .84f)
            }
            face(c, face)
            c.restore()
            if (crystal) GemArt.draw(c, Gem.DIAMOND, w * .845f, h * .885f, w * .12f)
        }
    }

    /** The whole tile outline in white, for dimming and for waves of light. */
    val mask: Bitmap by lazy {
        Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888).also {
            val c = Canvas(it)
            c.translate(margin, margin)
            c.drawPath(extrude(0f, 1f), Paint(Paint.ANTI_ALIAS_FLAG).apply { color = -1 })
        }
    }

    val rim: Bitmap by lazy {
        Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888).also {
            val c = Canvas(it)
            c.translate(margin, margin)
            val k = w * .028f
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = -1; style = Paint.Style.STROKE; strokeWidth = w * .06f }
            c.drawRoundRect(RectF(k, k, w - k, h - k), radius - k, radius - k, paint)
        }
    }

    val shadowPad = w * .3f
    val shadow: Bitmap by lazy {
        Bitmap.createBitmap((bw + shadowPad * 2).toInt(), (bh + shadowPad * 2).toInt(), Bitmap.Config.ARGB_8888).also {
            val c = Canvas(it)
            c.translate(shadowPad + margin, shadowPad + margin)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xA0000000.toInt(); maskFilter = BlurMaskFilter(w * .13f, BlurMaskFilter.Blur.NORMAL) }
            c.drawRoundRect(RectF(depthX, depthY, w + depthX, h + depthY), radius, radius, paint)
        }
    }

    /** The solid between two depths, 0 being the face and 1 the table. */
    private fun extrude(from: Float, to: Float): Path {
        val path = Path()
        for (i in 0..10) {
            val k = from + (to - from) * i / 10
            val one = Path().apply { addRoundRect(RectF(depthX * k, depthY * k, w + depthX * k, h + depthY * k), radius, radius, Path.Direction.CW) }
            path.op(one, Path.Op.UNION)
        }
        return path
    }

    private fun body(c: Canvas, crystal: Boolean) {
        p.reset(); p.isAntiAlias = true
        p.shader = LinearGradient(0f, h * .8f, 0f, h + depthY, stone.back, stone.backDeep, Shader.TileMode.CLAMP)
        c.drawPath(extrude(.5f, 1f), p)
        p.shader = LinearGradient(0f, h * .7f, 0f, h + depthY * .6f, stone.side, Palette.mix(stone.side, 0xFF000000.toInt(), .13f), Shader.TileMode.CLAMP)
        c.drawPath(extrude(0f, .55f), p)
        val r = RectF(0f, 0f, w, h)
        p.shader = LinearGradient(0f, 0f, w * .3f, h, stone.edge, stone.face, Shader.TileMode.CLAMP)
        c.drawRoundRect(r, radius, radius, p)
        if (crystal) {
            p.shader = LinearGradient(0f, 0f, w, h, intArrayOf(0x66A8DDF5, 0x40E9C9F2, 0x55B6F0E2, 0x66A8DDF5), null, Shader.TileMode.CLAMP)
            c.drawRoundRect(r, radius, radius, p)
        }
        // A soft bevel: light along the top left, shade along the bottom right.
        p.style = Paint.Style.STROKE
        p.strokeWidth = w * .022f
        val k = p.strokeWidth / 2
        p.shader = LinearGradient(0f, 0f, w, h, Palette.alpha(0xFFFFFF, if (dark) .3f else .95f), Palette.alpha(stone.side, .9f), Shader.TileMode.CLAMP)
        c.drawRoundRect(RectF(k, k, w - k, h - k), radius - k, radius - k, p)
        p.reset(); p.isAntiAlias = true
    }

    private fun label(c: Canvas, face: Int) {
        val r = Faces.rank(face)
        val s = when (Faces.suit(face)) {
            Suit.DOTS, Suit.BAMBOO, Suit.CHARACTERS -> "$r"
            Suit.WINDS -> "ESWN".substring(r - 1, r)
            Suit.DRAGONS -> listOf("Rd", "Gr", "Wh")[r - 1]
            Suit.FLOWERS -> "Fl"
            Suit.SEASONS -> "Se"
        }
        p.typeface = latin; p.textSize = 23f; p.color = stone.ink; p.textAlign = Paint.Align.LEFT
        c.drawText(s, 8f, 24f, p)
    }

    private fun text(c: Canvas, s: String, x: Float, y: Float, size: Float, colour: Int, face: Typeface = han) {
        p.typeface = face; p.textSize = size; p.color = colour; p.textAlign = Paint.Align.CENTER; p.style = Paint.Style.FILL
        val m = Rect()
        p.getTextBounds(s, 0, s.length, m)
        c.drawText(s, x, y - m.exactCenterY(), p)
    }

    private fun shape(c: Canvas, build: Path.() -> Unit) = c.drawPath(Path().apply { build(); close() }, p)

    private fun face(c: Canvas, f: Int) {
        val r = Faces.rank(f)
        when (Faces.suit(f)) {
            Suit.DOTS -> dots(c, r)
            Suit.BAMBOO -> bamboo(c, r)
            Suit.CHARACTERS -> if (numbers) {
                text(c, "$r", 50f, 52f, 96f, stone.red, latin)
                if (jewels) GemArt.draw(c, Gem.RUBY, 50f, 111f, 16f)
                else { p.color = stone.red; c.drawRoundRect(RectF(24f, 107f, 76f, 115f), 4f, 4f, p) }
            } else {
                text(c, "一二三四五六七八九".substring(r - 1, r), 50f, 31f, 60f, stone.ink)
                text(c, "萬", 50f, 94f, 66f, stone.red)
            }
            Suit.WINDS -> if (numbers) {
                text(c, "ESWN".substring(r - 1, r), 50f, 50f, 92f, if (jewels && !dark) 0xFF6F38B8.toInt() else stone.ink, latin)
                if (jewels) GemArt.draw(c, Gem.AMETHYST, 50f, 110f, 17f) else {
                    // A small arrow points the way the wind is named for.
                    c.save()
                    c.rotate(floatArrayOf(90f, 180f, 270f, 0f)[r - 1], 50f, 110f)
                    p.color = stone.blue
                    shape(c) { moveTo(50f, 95f); lineTo(64f, 121f); lineTo(50f, 114f); lineTo(36f, 121f) }
                    c.restore()
                }
            } else text(c, "東南西北".substring(r - 1, r), 50f, 65f, 96f, stone.ink)
            Suit.DRAGONS -> dragon(c, r)
            Suit.FLOWERS -> flower(c, r)
            Suit.SEASONS -> season(c, r)
        }
    }

    private fun dot(c: Canvas, x: Float, y: Float, r: Float, colour: Int) {
        if (jewels) {
            GemArt.draw(c, if (colour == stone.red) Gem.RUBY else if (colour == stone.green) Gem.CITRINE else Gem.SAPPHIRE, x, y, r * 1.06f)
            return
        }
        p.color = colour; c.drawCircle(x, y, r, p)
        p.color = stone.face; c.drawCircle(x, y, r * .68f, p)
        p.color = colour; c.drawCircle(x, y, r * .4f, p)
    }

    private fun dots(c: Canvas, n: Int) {
        val b = stone.blue
        val g = stone.green
        val r = stone.red
        when (n) {
            1 -> if (jewels) GemArt.draw(c, Gem.SAPPHIRE, 50f, 65f, 46f) else {
                p.color = b; c.drawCircle(50f, 65f, 45f, p)
                p.color = stone.face; c.drawCircle(50f, 65f, 38f, p)
                p.color = g
                for (i in 0 until 12) { c.save(); c.rotate(i * 30f, 50f, 65f); c.drawOval(RectF(45.5f, 30f, 54.5f, 47f), p); c.restore() }
                p.color = r; c.drawCircle(50f, 65f, 16f, p)
                p.color = stone.face; c.drawCircle(50f, 65f, 9.5f, p)
                p.color = r; c.drawCircle(50f, 65f, 5f, p)
            }
            2 -> { dot(c, 50f, 31f, 25f, g); dot(c, 50f, 99f, 25f, b) }
            3 -> { dot(c, 20f, 21f, 20f, b); dot(c, 50f, 65f, 20f, r); dot(c, 80f, 109f, 20f, g) }
            4 -> { dot(c, 23f, 29f, 22f, b); dot(c, 77f, 29f, 22f, g); dot(c, 23f, 101f, 22f, g); dot(c, 77f, 101f, 22f, b) }
            5 -> { dot(c, 20f, 22f, 19f, b); dot(c, 80f, 22f, 19f, g); dot(c, 50f, 65f, 19f, r); dot(c, 20f, 108f, 19f, g); dot(c, 80f, 108f, 19f, b) }
            6 -> for (y in 0..2) for (x in 0..1) dot(c, 25f + x * 50f, 21f + y * 44f, 20f, if (y == 0) g else r)
            7 -> {
                dot(c, 15f, 14f, 14.5f, g); dot(c, 50f, 27f, 14.5f, g); dot(c, 85f, 40f, 14.5f, g)
                for (y in 0..1) for (x in 0..1) dot(c, 28f + x * 44f, 76f + y * 38f, 17.5f, r)
            }
            8 -> for (y in 0..3) for (x in 0..1) dot(c, 28f + x * 44f, 14f + y * 34f, 16f, b)
            9 -> for (y in 0..2) for (x in 0..2) dot(c, 16f + x * 34f, 21f + y * 44f, 16f, if (y == 0) g else if (y == 1) r else b)
        }
    }

    private fun stick(c: Canvas, x: Float, y: Float, len: Float, colour: Int, wide: Float = 14f, turn: Float = 0f) {
        c.save()
        c.rotate(turn, x, y)
        val t = y - len / 2
        val b = t + len
        if (jewels) {
            val ramp = Palette.gem(if (colour == stone.red) Gem.RUBY else if (colour == stone.blue) Gem.AQUAMARINE else Gem.EMERALD)
            val hw = wide * .58f
            p.color = ramp.base; c.drawRoundRect(RectF(x - hw, t, x + hw, b), 4f, 4f, p)
            p.color = ramp.bright; shape(c) { moveTo(x - hw, t + 4); lineTo(x - hw * .4f, t + 8); lineTo(x - hw * .4f, b - 8); lineTo(x - hw, b - 4) }
            p.color = ramp.deep; shape(c) { moveTo(x + hw, t + 4); lineTo(x + hw * .45f, t + 8); lineTo(x + hw * .45f, b - 8); lineTo(x + hw, b - 4) }
            p.color = ramp.glint; shape(c) { moveTo(x - hw * .8f, t + 2); lineTo(x + hw * .8f, t + 2); lineTo(x + hw * .4f, t + 8); lineTo(x - hw * .4f, t + 8) }
        } else {
            p.color = colour
            val hw = wide / 2
            c.drawRoundRect(RectF(x - hw * .84f, t + 2f, x + hw * .84f, b - 2f), 3f, 3f, p)
            // Joints at the ends and in the middle, as on real bamboo.
            for (k in 0..2) { val jy = t + (len - 7f) * k / 2; c.drawRoundRect(RectF(x - hw * 1.1f, jy, x + hw * 1.1f, jy + 7f), 3.5f, 3.5f, p) }
            p.color = Palette.alpha(stone.edge, .75f)
            c.drawRoundRect(RectF(x - 1.4f, t + 10f, x + 1.4f, y - 6.5f), 1.4f, 1.4f, p)
            c.drawRoundRect(RectF(x - 1.4f, y + 6.5f, x + 1.4f, b - 10f), 1.4f, 1.4f, p)
        }
        c.restore()
    }

    private fun bamboo(c: Canvas, n: Int) {
        val b = stone.blue
        val g = stone.green
        val r = stone.red
        fun row(y: Float, count: Int, len: Float, gap: Float, wide: Float, colour: (Int) -> Int) {
            for (i in 0 until count) stick(c, 50f + (i - (count - 1) / 2f) * gap, y, len, colour(i), wide)
        }
        when (n) {
            1 -> bird(c)
            2 -> { stick(c, 50f, 31f, 60f, g, 20f); stick(c, 50f, 99f, 60f, b, 20f) }
            3 -> { stick(c, 50f, 31f, 60f, b, 19f); row(99f, 2, 60f, 48f, 19f) { g } }
            4 -> { row(31f, 2, 60f, 50f, 19f) { if (it == 0) b else g }; row(99f, 2, 60f, 50f, 19f) { if (it == 0) g else b } }
            5 -> { row(31f, 2, 58f, 68f, 17f) { if (it == 0) g else b }; stick(c, 50f, 65f, 62f, r, 17f); row(99f, 2, 58f, 68f, 17f) { if (it == 0) b else g } }
            6 -> { row(31f, 3, 58f, 33f, 17f) { g }; row(99f, 3, 58f, 33f, 17f) { b } }
            7 -> { stick(c, 50f, 18f, 38f, r, 17f); row(65f, 3, 40f, 33f, 17f) { g }; row(111f, 3, 40f, 33f, 17f) { if (it == 1) b else g } }
            8 -> for (s in 0..1) {
                c.save()
                if (s == 1) c.scale(1f, -1f, 50f, 65f)
                val k = if (s == 0) g else b
                stick(c, 10f, 30f, 58f, k); stick(c, 90f, 30f, 58f, k)
                stick(c, 36f, 34f, 50f, k, turn = 35f); stick(c, 64f, 34f, 50f, k, turn = -35f)
                c.restore()
            }
            9 -> { row(19f, 3, 40f, 33f, 17f) { r }; row(65f, 3, 40f, 33f, 17f) { b }; row(111f, 3, 40f, 33f, 17f) { g } }
        }
    }

    /** The one of bamboo is traditionally a bird. */
    private fun bird(c: Canvas) {
        val g = if (jewels) Palette.gem(Gem.EMERALD).base else stone.green
        fun feather(turn: Float, len: Float, colour: Int) {
            c.save()
            c.rotate(turn, 47f, 78f)
            p.color = colour
            shape(c) { moveTo(47f, 76f); quadTo(36f, 78f + len * .6f, 47f, 78f + len); quadTo(58f, 78f + len * .6f, 47f, 76f) }
            p.color = stone.face
            c.drawCircle(47f, 78f + len * .76f, 3f, p)
            c.restore()
        }
        feather(62f, 50f, stone.blue); feather(36f, 56f, g); feather(10f, 52f, stone.red)
        p.color = g
        shape(c) { // body, neck and head in one line
            moveTo(40f, 88f); cubicTo(20f, 70f, 32f, 47f, 52f, 45f); cubicTo(55f, 37f, 52f, 29f, 55f, 21f)
            cubicTo(59f, 8f, 79f, 9f, 80f, 24f); cubicTo(81f, 36f, 73f, 40f, 74f, 52f); cubicTo(75f, 76f, 62f, 92f, 40f, 88f)
        }
        p.color = stone.red
        shape(c) { moveTo(78f, 18f); lineTo(97f, 26f); lineTo(78f, 31f) }
        c.drawCircle(59f, 6f, 4.4f, p); c.drawCircle(69f, 3f, 4.4f, p)
        p.color = stone.face; c.drawCircle(70f, 21f, 4.8f, p)
        p.color = if (dark) stone.side else stone.ink; c.drawCircle(71f, 21f, 2.5f, p)
        p.color = stone.face
        shape(c) { moveTo(67f, 53f); cubicTo(50f, 49f, 35f, 60f, 34f, 75f); cubicTo(50f, 81f, 64f, 71f, 67f, 53f) }
        p.color = stone.blue
        shape(c) { moveTo(62f, 58f); cubicTo(51f, 55f, 41f, 62f, 40f, 71f); cubicTo(50f, 75f, 59f, 68f, 62f, 58f) }
    }

    private fun dragon(c: Canvas, r: Int) {
        if (jewels) {
            GemArt.draw(c, listOf(Gem.CITRINE, Gem.EMERALD, Gem.DIAMOND)[r - 1], 50f, 65f, 50f)
            return
        }
        when (r) {
            1 -> if (numbers) {
                p.color = stone.red; shape(c) { moveTo(50f, 10f); lineTo(90f, 65f); lineTo(50f, 120f); lineTo(10f, 65f) }
                p.color = stone.face; shape(c) { moveTo(50f, 41f); lineTo(67f, 65f); lineTo(50f, 89f); lineTo(33f, 65f) }
            } else text(c, "中", 50f, 65f, 100f, stone.red)
            2 -> if (numbers) {
                p.color = stone.green // a clover, so it differs from the red one in shape as well
                for (i in 0..3) { c.save(); c.rotate(i * 90f, 50f, 65f); c.drawCircle(50f, 39f, 21f, p); c.restore() }
                c.drawCircle(50f, 65f, 18f, p)
                p.color = stone.face; c.drawCircle(50f, 65f, 9f, p)
            } else text(c, "發", 50f, 65f, 98f, stone.green)
            else -> {
                p.style = Paint.Style.STROKE
                p.color = stone.blue
                p.strokeWidth = 9f; c.drawRoundRect(RectF(9f, 10f, 91f, 120f), 10f, 10f, p)
                p.strokeWidth = 3.5f; c.drawRoundRect(RectF(23f, 24f, 77f, 106f), 4f, 4f, p)
                p.style = Paint.Style.FILL
            }
        }
    }

    /** Flowers share a pink round frame and seasons a teal square one: same frame, same family, they match. */
    private fun frame(c: Canvas, colour: Int, round: Boolean, mark: String) {
        val box = RectF(2f, 34f, 98f, 130f)
        p.color = Palette.alpha(colour, if (dark) .3f else .16f)
        if (round) c.drawOval(box, p) else c.drawRoundRect(box, 18f, 18f, p)
        p.style = Paint.Style.STROKE
        p.strokeWidth = 4.5f
        p.color = colour
        if (round) c.drawOval(box, p) else c.drawRoundRect(box, 18f, 18f, p)
        p.style = Paint.Style.FILL
        text(c, mark, 50f, 12f, 31f, if (dark) Palette.mix(colour, -1, .3f) else Palette.mix(colour, 0xFF000000.toInt(), .18f))
    }

    private fun petals(c: Canvas, n: Int, len: Float, wide: Float, colour: Int, turn: Float = 0f) {
        p.color = colour
        for (i in 0 until n) {
            c.save()
            c.rotate(turn + i * 360f / n, 50f, 82f)
            c.drawOval(RectF(50f - wide / 2, 82f - len, 50f + wide / 2, 82f - len * .12f), p)
            c.restore()
        }
    }

    private fun flower(c: Canvas, r: Int) {
        val gold = 0xFFF7D98A.toInt()
        frame(c, 0xFFD0568A.toInt(), true, "梅蘭菊竹".substring(r - 1, r))
        when (r) {
            1 -> { petals(c, 5, 36f, 30f, 0xFFD94C74.toInt()); p.color = gold; c.drawCircle(50f, 82f, 9f, p) }
            2 -> { petals(c, 3, 39f, 17f, 0xFF6F4BB0.toInt(), 60f); petals(c, 3, 37f, 24f, 0xFFA07BDB.toInt()); p.color = gold; c.drawCircle(50f, 82f, 7f, p) }
            3 -> { petals(c, 14, 39f, 10f, 0xFFD9821F.toInt()); petals(c, 10, 26f, 9f, 0xFFF2B54A.toInt(), 13f); p.color = 0xFF9A5310.toInt(); c.drawCircle(50f, 82f, 7f, p) }
            else -> {
                val leaf = 0xFF2F8A5B.toInt()
                p.color = leaf
                for (k in 0..2) c.drawRoundRect(RectF(45.5f, 46f + k * 24.5f, 54.5f, 69f + k * 24.5f), 3f, 3f, p)
                for ((x, y, a) in listOf(Triple(54f, 68f, 58f), Triple(46f, 82f, -60f), Triple(54f, 98f, 66f))) {
                    c.save(); c.translate(x, y); c.rotate(a)
                    shape(c) { moveTo(0f, 0f); quadTo(-9f, -17f, 0f, -34f); quadTo(9f, -17f, 0f, 0f) }
                    c.restore()
                }
            }
        }
    }

    private fun season(c: Canvas, r: Int) {
        frame(c, 0xFF1F8C96.toInt(), false, "春夏秋冬".substring(r - 1, r))
        when (r) {
            1 -> { // a sprout
                p.color = 0xFF3F9A4E.toInt()
                c.drawRoundRect(RectF(46.5f, 76f, 53.5f, 119f), 3f, 3f, p)
                shape(c) { moveTo(50f, 86f); cubicTo(27f, 88f, 15f, 70f, 15f, 53f); cubicTo(37f, 51f, 50f, 64f, 50f, 86f) }
                p.color = 0xFF66BC62.toInt()
                shape(c) { moveTo(50f, 95f); cubicTo(72f, 96f, 85f, 80f, 85f, 62f); cubicTo(63f, 61f, 50f, 73f, 50f, 95f) }
            }
            2 -> { // the sun
                p.color = 0xFFE39A1E.toInt()
                for (i in 0 until 8) { c.save(); c.rotate(i * 45f, 50f, 82f); c.drawRoundRect(RectF(46f, 42f, 54f, 56f), 4f, 4f, p); c.restore() }
                c.drawCircle(50f, 82f, 20f, p)
            }
            3 -> { // a falling leaf
                val rust = 0xFFC4572A.toInt()
                c.save()
                c.rotate(28f, 50f, 82f)
                p.color = rust
                shape(c) { moveTo(50f, 43f); cubicTo(81f, 64f, 79f, 96f, 50f, 110f); cubicTo(21f, 96f, 19f, 64f, 50f, 43f) }
                p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeWidth = 3.6f; p.color = stone.edge
                c.drawLine(50f, 58f, 50f, 108f, p)
                for (y in intArrayOf(77, 92)) { c.drawLine(50f, y + 4f, 64f, y - 8f, p); c.drawLine(50f, y + 4f, 36f, y - 8f, p) }
                p.color = rust; p.strokeWidth = 5f
                c.drawLine(50f, 110f, 50f, 121f, p)
                p.style = Paint.Style.FILL
                c.restore()
            }
            else -> { // a snowflake
                p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeWidth = 5.5f; p.color = stone.blue
                for (i in 0 until 6) {
                    val a = i * PI / 3 - PI / 2
                    fun at(d: Double, turn: Double = 0.0, l: Double = 0.0) = Pair((50 + d * cos(a) + l * cos(a + turn)).toFloat(), (82 + d * sin(a) + l * sin(a + turn)).toFloat())
                    val end = at(38.0)
                    c.drawLine(50f, 82f, end.first, end.second, p)
                    val m = at(21.0)
                    for (s in doubleArrayOf(.9, -.9)) { val k = at(21.0, s, 13.0); c.drawLine(m.first, m.second, k.first, k.second, p) }
                }
                p.style = Paint.Style.FILL
            }
        }
    }

    companion object {
        const val RATIO = 1.3f
        const val DEPTH_X = .045f
        const val DEPTH_Y = .15f
    }
}
