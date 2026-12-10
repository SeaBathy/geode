package io.github.seabathy.geode.art

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PointF
import android.graphics.RadialGradient
import android.graphics.Shader
import geode.core.Gem
import geode.core.Rng
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sin

/** Cut stones, drawn facet by facet with one light at the upper left. */
object GemArt {
    private fun p(x: Double, y: Double) = PointF(x.toFloat(), y.toFloat())
    private fun ring(n: Int, rx: Double, ry: Double, turn: Double = 0.0) =
        List(n) { i -> (2 * PI * (i + turn) / n - PI / 2).let { p(rx * cos(it), ry * sin(it)) } }

    /** Outline in a circle of radius 1, clockwise from the top. */
    private fun outline(g: Gem): List<PointF> = when (g) {
        Gem.SAPPHIRE -> ring(10, .94, .94)
        Gem.RUBY -> ring(12, .78, .98, .5)
        Gem.AMETHYST -> listOf(p(.0, -1.0), p(.34, -.5), p(.64, -.02), p(.72, .38), p(.52, .76), p(.2, .95), p(-.2, .95), p(-.52, .76), p(-.72, .38), p(-.64, -.02), p(-.34, -.5))
        Gem.CITRINE -> ring(6, .96, .96)
        Gem.ROSE -> listOf(p(.0, -.52), p(.26, -.83), p(.62, -.86), p(.92, -.56), p(.92, -.14), p(.58, .38), p(.0, .92), p(-.58, .38), p(-.92, -.14), p(-.92, -.56), p(-.62, -.86), p(-.26, -.83))
        Gem.AQUAMARINE -> listOf(p(.0, -1.0), p(.38, -.62), p(.58, .0), p(.38, .62), p(.0, 1.0), p(-.38, .62), p(-.58, .0), p(-.38, -.62))
        Gem.EMERALD -> listOf(p(.36, -.96), p(.68, -.66), p(.68, .66), p(.36, .96), p(-.36, .96), p(-.68, .66), p(-.68, -.66), p(-.36, -.96))
        Gem.DIAMOND -> emptyList()
    }

    private fun newPaint() = Paint(Paint.ANTI_ALIAS_FLAG)

    private fun path(pts: List<PointF>) = Path().apply {
        pts.forEachIndexed { i, q -> if (i == 0) moveTo(q.x, q.y) else lineTo(q.x, q.y) }
        close()
    }

    private fun poly(c: Canvas, paint: Paint, colour: Int, vararg pts: PointF) {
        paint.shader = null
        paint.color = colour
        // A hairline in the same colour closes the gaps antialiasing leaves between facets.
        paint.style = Paint.Style.FILL_AND_STROKE
        paint.strokeWidth = .012f
        paint.strokeJoin = Paint.Join.ROUND
        c.drawPath(path(pts.asList()), paint)
    }

    /** Brightness of a facet from the direction it faces, with a little alternation for sparkle. */
    private fun lit(mx: Float, my: Float, i: Int, steep: Float): Float {
        val len = max(.001f, hypot(mx, my))
        val d = (-mx * .55f - my * .83f) / len
        return (.46f + d * steep + (if (i % 2 == 0) .075f else -.075f)).coerceIn(.04f, .97f)
    }

    fun draw(c: Canvas, g: Gem, cx: Float, cy: Float, r: Float) {
        val paint = newPaint()
        val ramp = Palette.gem(g)
        c.save()
        c.translate(cx, cy)
        c.scale(r, r)
        when (g) {
            Gem.DIAMOND -> diamond(c, paint, ramp)
            Gem.EMERALD -> stepCut(c, paint, ramp, outline(g))
            else -> brilliant(c, paint, ramp, outline(g), if (g == Gem.ROSE) p(.0, -.08) else if (g == Gem.AMETHYST) p(.0, .2) else p(.0, .0))
        }
        c.restore()
    }

    private fun brilliant(c: Canvas, paint: Paint, ramp: Palette.Ramp, o: List<PointF>, centre: PointF) {
        val n = o.size
        fun toward(q: PointF, k: Float) = PointF(centre.x + (q.x - centre.x) * k, centre.y + (q.y - centre.y) * k)
        val mids = List(n) { i -> PointF((o[i].x + o[(i + 1) % n].x) / 2, (o[i].y + o[(i + 1) % n].y) / 2) }
        val table = mids.map { toward(it, .6f) }
        for (i in 0 until n) {
            val j = (i + 1) % n
            val m = mids[i]
            poly(c, paint, Palette.shade(ramp, lit(m.x - centre.x, m.y - centre.y, i, .40f)), o[i], o[j], table[i])
            poly(c, paint, Palette.shade(ramp, lit(o[j].x - centre.x, o[j].y - centre.y, i + 1, .34f) + .07f), table[i], o[j], table[j])
        }
        // Pavilion facets seen through the table are lit from the other side.
        for (i in 0 until n) {
            val j = (i + 1) % n
            val q = o[j]
            poly(c, paint, Palette.shade(ramp, (if (i % 2 == 0) .68f else .5f) - (lit(q.x - centre.x, q.y - centre.y, 0, .3f) - .46f) * .3f), centre, table[i], table[j])
        }
        gloss(c, paint, table, ramp)
        edge(c, paint, o, ramp)
    }

    private fun stepCut(c: Canvas, paint: Paint, ramp: Palette.Ramp, o: List<PointF>) {
        val n = o.size
        val rings = listOf(1f, .78f, .55f).map { k -> o.map { PointF(it.x * k, it.y * (k + (1 - k) * .22f)) } }
        for (s in 0..1) for (i in 0 until n) {
            val j = (i + 1) % n
            val a = rings[s]
            val b = rings[s + 1]
            poly(c, paint, Palette.shade(ramp, lit(a[i].x + a[j].x, a[i].y + a[j].y, i, .36f) + s * .06f), a[i], a[j], b[j], b[i])
        }
        val t = rings[2]
        poly(c, paint, Palette.shade(ramp, .5f), *t.toTypedArray())
        poly(c, paint, Palette.shade(ramp, .66f), t[7], t[0], t[1], PointF(0f, .05f), t[6])
        gloss(c, paint, t, ramp)
        edge(c, paint, o, ramp)
    }

    private fun diamond(c: Canvas, paint: Paint, ramp: Palette.Ramp) {
        val top = listOf(p(-.56, -.72), p(-.2, -.72), p(.2, -.72), p(.56, -.72))
        val mid = listOf(p(-.98, -.22), p(-.46, -.22), p(.0, -.22), p(.46, -.22), p(.98, -.22))
        val tip = p(.0, .92)
        fun f(v: Float, vararg q: PointF) = poly(c, paint, Palette.shade(ramp, v), *q)
        f(.80f, top[0], mid[0], mid[1]); f(.98f, top[0], top[1], mid[1]); f(.62f, top[1], mid[1], mid[2])
        f(.90f, top[1], top[2], mid[2]); f(.52f, top[2], mid[2], mid[3]); f(.70f, top[2], top[3], mid[3]); f(.44f, top[3], mid[3], mid[4])
        f(.66f, mid[0], mid[1], tip); f(.95f, mid[1], mid[2], tip); f(.48f, mid[2], mid[3], tip); f(.26f, mid[3], mid[4], tip)
        edge(c, paint, listOf(top[0], top[3], mid[4], tip, mid[0]), ramp)
    }

    private fun gloss(c: Canvas, paint: Paint, t: List<PointF>, ramp: Palette.Ramp) {
        paint.style = Paint.Style.FILL
        paint.color = -1
        paint.shader = LinearGradient(-.5f, -.6f, .35f, .4f, intArrayOf(Palette.alpha(ramp.glint, .85f), Palette.alpha(ramp.glint, .3f), Palette.alpha(ramp.glint, 0f)), floatArrayOf(0f, .42f, .75f), Shader.TileMode.CLAMP)
        c.drawPath(path(t), paint)
        paint.shader = null
    }

    private fun edge(c: Canvas, paint: Paint, o: List<PointF>, ramp: Palette.Ramp) {
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = .045f
        paint.color = -1
        paint.shader = LinearGradient(-.6f, -.8f, .6f, .9f, Palette.alpha(ramp.glint, .9f), Palette.alpha(ramp.deep, .75f), Shader.TileMode.CLAMP)
        c.drawPath(path(o), paint)
        paint.shader = null
        paint.style = Paint.Style.FILL
    }

    fun bitmap(g: Gem, px: Int): Bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888).also { draw(Canvas(it), g, px / 2f, px / 2f, px * .46f) }

    /** A splinter of crystal: a long irregular kite with a raised ridge. */
    fun shard(ramp: Palette.Ramp, px: Int, seed: Long): Bitmap {
        val b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        val r = Rng(seed)
        val paint = newPaint()
        c.translate(px / 2f, px / 2f)
        c.scale(px * .46f, px * .46f)
        val wide = .26 + r.nextFloat() * .3
        val o = listOf(
            p(r.nextFloat() * .2 - .1, -.98), p(wide, -.35 + r.nextFloat() * .3), p(wide * .7, .5),
            p(r.nextFloat() * .3 - .15, .96), p(-wide * .9, .3 - r.nextFloat() * .4),
        )
        val ridge = p(wide * (r.nextFloat() * .5 - .35), -.2 + r.nextFloat() * .35)
        val v = floatArrayOf(.72f, .42f, .3f, .62f, .93f)
        for (i in o.indices) poly(c, paint, Palette.alpha(Palette.shade(ramp, v[i] + r.nextFloat() * .06f), .94f), o[i], o[(i + 1) % o.size], ridge)
        edge(c, paint, o, ramp)
        return b
    }

    /** White on clear, tinted when drawn. */
    fun glow(px: Int): Bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888).also {
        val stops = FloatArray(9) { i -> i / 8f }
        val cols = IntArray(9) { i -> Palette.alpha(-1, (1 - i / 8f).pow(2.4f)) }
        val paint = newPaint().apply { shader = RadialGradient(px / 2f, px / 2f, px / 2f, cols, stops, Shader.TileMode.CLAMP) }
        Canvas(it).drawCircle(px / 2f, px / 2f, px / 2f, paint)
    }

    fun star(px: Int): Bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888).also {
        val c = Canvas(it)
        val h = px / 2f
        val path = Path().apply {
            moveTo(h, 0f); quadTo(h * 1.06f, h * .94f, px.toFloat(), h); quadTo(h * 1.06f, h * 1.06f, h, px.toFloat())
            quadTo(h * .94f, h * 1.06f, 0f, h); quadTo(h * .94f, h * .94f, h, 0f); close()
        }
        c.drawPath(path, newPaint().apply { color = -1 })
        c.drawCircle(h, h, h * .5f, newPaint().apply { shader = RadialGradient(h, h, h * .5f, Palette.alpha(-1, .8f), 0x00FFFFFF, Shader.TileMode.CLAMP) })
    }

    // x, lean, height, width of each crystal point, in the order they grow
    private val points = listOf(
        floatArrayOf(.02f, .03f, .34f, .085f), floatArrayOf(-.13f, -.28f, .3f, .075f), floatArrayOf(.15f, .3f, .33f, .078f),
        floatArrayOf(-.05f, -.08f, .56f, .1f), floatArrayOf(.1f, .14f, .5f, .085f), floatArrayOf(-.24f, -.5f, .26f, .062f),
        floatArrayOf(.26f, .55f, .24f, .06f), floatArrayOf(.0f, .0f, .7f, .115f), floatArrayOf(-.16f, -.2f, .46f, .075f), floatArrayOf(.2f, .26f, .42f, .07f),
    )

    /** The cabinet piece for one gem: crystal points on a bed of rock, growing with [stage] 0 to 6. */
    fun cluster(g: Gem, stage: Int, w: Int, h: Int, rockTop: Int, rockLow: Int): Bitmap {
        val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        val paint = newPaint()
        val ramp = Palette.gem(g)
        val u = minOf(w.toFloat(), h * 1.1f)
        c.translate(w / 2f, h * .84f)
        c.scale(u, u)
        val n = intArrayOf(0, 1, 3, 5, 7, 8, 10)[stage.coerceIn(0, 6)]
        points.take(n).sortedByDescending { it[2] }.forEachIndexed { i, s ->
            c.save()
            c.translate(s[0], -.01f)
            c.rotate(s[1] * 57.3f)
            fun q(x: Float, y: Float) = PointF(x * s[3], -y * s[2])
            val k = (i % 3) * .035f
            poly(c, paint, Palette.shade(ramp, .78f - k), q(-1f, 0f), q(-.3f, 0f), q(-.3f, .74f), q(-1f, .8f))
            poly(c, paint, Palette.shade(ramp, .55f - k), q(-.3f, 0f), q(.5f, 0f), q(.5f, .72f), q(-.3f, .74f))
            poly(c, paint, Palette.shade(ramp, .26f + k), q(.5f, 0f), q(1f, 0f), q(1f, .8f), q(.5f, .72f))
            poly(c, paint, Palette.shade(ramp, .95f), q(-1f, .8f), q(-.3f, .74f), q(.05f, 1f))
            poly(c, paint, Palette.shade(ramp, .7f), q(-.3f, .74f), q(.5f, .72f), q(.05f, 1f))
            poly(c, paint, Palette.shade(ramp, .4f), q(.5f, .72f), q(1f, .8f), q(.05f, 1f))
            c.restore()
        }
        val bed = path(listOf(
            p(-.43, .1), p(-.36, .01), p(-.25, -.035), p(-.13, .0), p(-.02, -.03), p(.1, .005),
            p(.22, -.04), p(.35, .015), p(.43, .1), p(.3, .14), p(-.3, .14),
        ))
        paint.style = Paint.Style.FILL
        paint.color = -1
        paint.shader = LinearGradient(0f, -.04f, 0f, .14f, rockTop, rockLow, Shader.TileMode.CLAMP)
        c.drawPath(bed, paint)
        return b
    }
}
