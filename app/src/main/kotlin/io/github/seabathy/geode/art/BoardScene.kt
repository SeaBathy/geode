package io.github.seabathy.geode.art

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Typeface
import geode.core.Effects
import geode.core.Faces
import geode.core.Game
import geode.core.Gem
import geode.core.Graph
import geode.core.Rng
import io.github.seabathy.geode.R
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Everything that moves on the board. It knows nothing about rules: the game changes first, then the
 * scene is told what happened and plays it out. Time comes in through [update], so tests can step it.
 */
class BoardScene(private val context: Context) {
    /** Told about moments that need a sound or a buzz. */
    interface Listener {
        fun onContact(combo: Int, diamonds: Int) {}
        fun onGemLanded(gem: Gem) {}
        fun onCleared() {}
    }

    var listener: Listener = object : Listener {}
    var effects = Effects.FULL
    var speed = 1f
    var dimBlocked = true
    var accent = -1
    var shade = 0xFF0A1B18.toInt()
    var lightBackdrop = false

    /** Where collected gems fly to, in canvas pixels. */
    var gemTargetX = 0f
    var gemTargetY = 0f

    private class Tile {
        var present = true
        var dim = 0f; var dimTo = 0f
        var lift = 0f; var liftTo = 0f
        var partner = 0f; var partnerTo = 0f
        var shake = 0f
        var dealDelay = 0f; var deal = 1f
        var appear = 1f
        var dragX = 0f; var dragY = 0f
    }

    private class Mover(val sprite: Bitmap, val fromX: Float, val fromY: Float, val toX: Float, val toY: Float, val tilt: Float)
    private class Match(val a: Mover, val b: Mover, val cx: Float, val cy: Float, val travel: Float, val gem: Gem, val gems: Int, val diamonds: Int, val combo: Int, val last: Boolean) { var t = 0f; var hit = false }
    private class Bit(
        val sprite: Bitmap, var x: Float, var y: Float, var vx: Float, var vy: Float, val size: Float,
        var rot: Float, val spin: Float, var flip: Float, val flipSpeed: Float, val life: Float, val gravity: Float, val drag: Float, val add: Boolean, val tint: PorterDuffColorFilter?, val delay: Float = 0f,
    ) { var t = 0f }
    private class FlyGem(val gem: Gem, val x: Float, val y: Float, val size: Float, val delay: Float, val bend: Float, val land: Boolean) { var t = 0f }
    private class Wave(val x: Float, val y: Float, val colour: PorterDuffColorFilter, val strength: Float, val push: Float, val reach: Float) { var t = 0f }
    private class Flash(val x: Float, val y: Float, val tint: PorterDuffColorFilter, val colour: Int, val size: Float) { var t = 0f }
    private class Words(val text: String, val x: Float, val y: Float, val ramp: Palette.Ramp, val size: Float) { var t = 0f }

    private var game: Game? = null
    private var graph: Graph? = null
    private var tiles = emptyArray<Tile>()
    private val matches = ArrayList<Match>()
    private val bits = ArrayList<Bit>()
    private val flying = ArrayList<FlyGem>()
    private val waves = ArrayList<Wave>()
    private val flashes = ArrayList<Flash>()
    private val words = ArrayList<Words>()
    private var selected = -1
    private var hintA = -1
    private var hintB = -1
    private var hintT = 0f
    private var hintStays = false
    private var clock = 0f
    private var shuffleT = -1f
    private var afterShuffle: (() -> Unit)? = null
    private val rng = Rng(System.nanoTime())

    private var area = RectF()
    private var baseW = 60f
    private var originX = 0f
    private var originY = 0f
    var zoom = 1f; private set
    private var panX = 0f
    private var panY = 0f
    private var look: Look? = null
    private var art: TileArt? = null

    private val gemBitmaps = HashMap<Gem, Bitmap>()
    private val shards = HashMap<Gem, List<Bitmap>>()
    private var chips = emptyList<Bitmap>()
    private val glow by lazy { GemArt.glow(256) }
    private val star by lazy { GemArt.star(64) }
    private val font: Typeface by lazy { context.resources.getFont(R.font.figtree_bold) }

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val addPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.ADD) }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val rect = RectF()
    private val tints = HashMap<Int, PorterDuffColorFilter>()
    private fun tint(c: Int) = tints.getOrPut(c) { PorterDuffColorFilter(c, PorterDuff.Mode.SRC_IN) }

    /** Tile width on screen right now. */
    val tileW get() = baseW * zoom
    private val tileH get() = tileW * TileArt.RATIO

    /** True while a frame would look different from the last one. */
    val busy: Boolean
        get() = matches.isNotEmpty() || bits.isNotEmpty() || flying.isNotEmpty() || waves.isNotEmpty() || flashes.isNotEmpty() || words.isNotEmpty() ||
            shuffleT >= 0f || (hintA >= 0 && hintT < HINT) || tiles.any { it.present && (it.deal < 1f || it.appear < 1f || it.shake > 0f || abs(it.dim - it.dimTo) > .004f || abs(it.lift - it.liftTo) > .004f || abs(it.partner - it.partnerTo) > .004f) }

    val gemsInFlight get() = flying.count { it.land } + matches.sumOf { if (it.hit) 0 else min(it.gems, 4) + it.diamonds }

    // ---- being told things ------------------------------------------------------------------

    fun setLook(l: Look) { if (l != look) { look = l; art = null; chips = emptyList() } }

    fun resize(left: Float, top: Float, right: Float, bottom: Float) {
        val r = RectF(left, top, right, bottom)
        if (r == area) return
        area = r
        fit()
    }

    private fun fit() {
        val g = game ?: return
        if (area.width() <= 0 || area.height() <= 0) return
        val cols = (g.slots.maxOf { it.x } + 2) / 2f
        val rows = (g.slots.maxOf { it.y } + 2) / 2f
        val top = g.slots.maxOf { it.z }
        val across = cols + TileArt.DEPTH_X * (top + 1) + .1f
        val down = rows * TileArt.RATIO + TileArt.DEPTH_Y * (top + 1) + .1f
        val density = context.resources.displayMetrics.density
        val w = min(min(area.width() / across, area.height() / down), 92f * density)
        if (abs(w - baseW) > .5f) { baseW = w; art = null }
        // Upper layers lean up and left, so the middle of the pile is not the middle of the bottom layer.
        originX = area.centerX() - cols * baseW / 2 + TileArt.DEPTH_X * baseW * (top - 1) / 2
        originY = area.centerY() - rows * baseW * TileArt.RATIO / 2 + TileArt.DEPTH_Y * baseW * (top - 1) / 2
        clampPan()
    }

    private fun sprites(): TileArt = art ?: TileArt(context, checkNotNull(look), tileW.coerceIn(16f, 420f)).also { art = it }

    fun show(g: Game, gr: Graph, deal: Boolean) {
        game = g; graph = gr
        tiles = Array(g.slots.size) { Tile() }
        matches.clear(); bits.clear(); flying.clear(); waves.clear(); flashes.clear(); words.clear()
        selected = -1; hintA = -1; hintB = -1; shuffleT = -1f; afterShuffle = null; zoom = 1f; panX = 0f; panY = 0f
        fit()
        val cx = g.slots.maxOf { it.x } / 2f
        val cy = g.slots.maxOf { it.y } / 2f
        val p = g.present()
        tiles.forEachIndexed { i, t ->
            t.present = p[i]
            t.dimTo = if (p[i] && !gr.free(i, p)) 1f else 0f
            if (deal && effects != Effects.OFF) {
                val s = g.slots[i]
                t.deal = 0f
                t.dealDelay = s.z * .12f + hypot(s.x - cx, s.y - cy) * .022f
            } else t.dim = t.dimTo
        }
    }

    /** If a shuffle is still gathering tiles, its result counts from now on; only the movement plays out. */
    private fun settleShuffle() { afterShuffle?.invoke(); afterShuffle = null }

    /** Brings tiles up to date with the game after a move. */
    private fun sync(g: Game, gr: Graph) {
        game = g; graph = gr
        val p = g.present()
        tiles.forEachIndexed { i, t -> t.present = p[i]; t.dimTo = if (p[i] && !gr.free(i, p)) 1f else 0f }
    }

    fun select(i: Int, partners: List<Int> = emptyList()) {
        if (selected in tiles.indices) tiles[selected].liftTo = 0f
        tiles.forEachIndexed { k, t -> t.partnerTo = if (k in partners) 1f else 0f }
        selected = i
        if (i in tiles.indices) { tiles[i].liftTo = 1f; if (effects != Effects.OFF) tiles[i].lift = max(tiles[i].lift, .35f) }
    }

    /** Makes a pair pulse for a few seconds. With [stay] it then holds a steady glow until played, which costs no frames. */
    fun hint(a: Int, b: Int, stay: Boolean = false) { hintA = a; hintB = b; hintT = 0f; hintStays = stay }
    fun clearHint() { hintA = -1; hintB = -1 }

    fun blocked(i: Int, by: List<Int>) {
        tiles[i].shake = 1f
        by.forEach { tiles[it].shake = max(tiles[it].shake, .55f) }
    }

    fun drag(i: Int, dx: Float, dy: Float) { if (i in tiles.indices) { tiles[i].dragX = dx; tiles[i].dragY = dy } }

    fun match(before: Game, after: Game, gr: Graph, a: Int, b: Int, gems: Map<Gem, Int>) {
        settleShuffle()
        val art = sprites()
        val (ax, ay) = centre(before, a)
        val (bx, by) = centre(before, b)
        val aLeft = ax <= bx
        val cx = ((ax + bx) / 2).coerceIn(area.left + tileW * 1.1f, max(area.left + tileW * 1.1f, area.right - tileW * 1.1f))
        val cy = (ay + by) / 2
        val off = tileW * .5f
        val far = hypot(ax - bx, ay - by) / tileW
        val travel = (.17f + min(far, 8f) * .014f)
        val main = Faces.suit(before.faces[a]).gem
        val ma = Mover(art.tile(before.faces[a], a in before.crystals), ax, ay, cx + if (aLeft) -off else off, cy, if (aLeft) -1f else 1f)
        val mb = Mover(art.tile(before.faces[b], b in before.crystals), bx, by, cx + if (aLeft) off else -off, cy, if (aLeft) 1f else -1f)
        tiles[a].dragX = 0f; tiles[a].dragY = 0f; tiles[b].dragX = 0f; tiles[b].dragY = 0f
        tiles[a].lift = 0f; tiles[b].lift = 0f
        select(-1)
        clearHint()
        sync(after, gr)
        matches += Match(ma, mb, cx, cy, travel, main, gems[main] ?: 1, gems[Gem.DIAMOND] ?: 0, after.combo, after.won)
    }

    fun undoMatch(g: Game, gr: Graph, a: Int, b: Int) {
        settleShuffle()
        select(-1); clearHint()
        sync(g, gr)
        for (i in intArrayOf(a, b)) { tiles[i].appear = if (effects == Effects.OFF) 1f else 0f; tiles[i].dim = 0f }
    }

    fun shuffle(g: Game, gr: Graph) {
        select(-1); clearHint()
        if (effects == Effects.OFF) { sync(g, gr); tiles.forEach { it.dim = it.dimTo }; return }
        // A second shuffle during the first takes over from it.
        afterShuffle = { sync(g, gr); tiles.forEach { it.dim = it.dimTo } }
        if (shuffleT >= .5f || shuffleT < 0f) shuffleT = 0f
    }

    // ---- where things are -------------------------------------------------------------------

    /** Middle of a tile's face on screen. */
    private fun centre(g: Game, i: Int): Pair<Float, Float> {
        val s = g.slots[i]
        val x = originX + (s.x / 2f + .5f) * baseW - s.z * TileArt.DEPTH_X * baseW
        val y = originY + (s.y / 2f + .5f) * baseW * TileArt.RATIO - s.z * TileArt.DEPTH_Y * baseW
        return Pair((x - area.centerX()) * zoom + area.centerX() + panX, (y - area.centerY()) * zoom + area.centerY() + panY)
    }

    /** Tiles the scene is showing; always the game's own once a move has been passed on. */
    val showing: Set<Int> get() = tiles.indices.filterTo(HashSet()) { tiles[it].present }

    fun tileCentre(i: Int) = centre(checkNotNull(game), i)

    /** The topmost tile under a finger, with a little forgiveness around the edges. */
    fun hit(x: Float, y: Float, ignore: Int = -1): Int {
        val g = game ?: return -1
        var best = -1
        for (i in tiles.indices) {
            if (!tiles[i].present || i == ignore) continue
            val (cx, cy) = centre(g, i)
            if (abs(x - cx) <= tileW / 2 && y >= cy - tileH / 2 && y <= cy + tileH / 2 + TileArt.DEPTH_Y * tileW && (best < 0 || g.slots[i].z >= g.slots[best].z)) best = i
        }
        if (best >= 0) return best
        var near = tileW * .4f
        for (i in tiles.indices) {
            if (!tiles[i].present || i == ignore) continue
            val (cx, cy) = centre(g, i)
            val d = hypot(max(0f, abs(x - cx) - tileW / 2), max(0f, abs(y - cy) - tileH / 2))
            if (d < near) { near = d; best = i }
        }
        return best
    }

    fun transform(fx: Float, fy: Float, dx: Float, dy: Float, scale: Float) {
        val z = (zoom * scale).coerceIn(1f, 3.2f)
        val k = z / zoom
        panX = (panX - (fx - area.centerX())) * k + (fx - area.centerX()) + dx
        panY = (panY - (fy - area.centerY())) * k + (fy - area.centerY()) + dy
        zoom = z
        clampPan()
    }

    /** Redraws tile pictures at the new size once the fingers lift, so zoomed tiles stay sharp. */
    fun settleZoom() { val a = art; if (a != null && abs(a.w - tileW) > 1f) art = null }

    private fun clampPan() {
        val mx = area.width() * (zoom - 1) / 2
        val my = area.height() * (zoom - 1) / 2
        panX = panX.coerceIn(-mx, mx)
        panY = panY.coerceIn(-my, my)
    }

    // ---- time -------------------------------------------------------------------------------

    private fun approach(v: Float, to: Float, rate: Float, dt: Float): Float { val n = to + (v - to) * exp(-rate * dt); return if (abs(n - to) < .004f) to else n }

    fun update(dtRaw: Float) {
        val dt = min(dtRaw, .05f)
        val m = dt * speed
        clock += dt
        for (t in tiles) {
            if (t.deal < 1f) { if (t.dealDelay > 0) t.dealDelay -= m else t.deal = min(1f, t.deal + m / .3f) }
            if (t.appear < 1f) t.appear = min(1f, t.appear + m / .24f)
            if (effects == Effects.OFF) { t.dim = t.dimTo; t.lift = t.liftTo; t.partner = t.partnerTo }
            else {
                if (t.deal >= .9f) t.dim = approach(t.dim, t.dimTo, 9f, m)
                t.lift = approach(t.lift, t.liftTo, 26f, dt)
                t.partner = approach(t.partner, t.partnerTo, 14f, dt)
            }
            if (t.shake > 0) t.shake = max(0f, t.shake - dt / .34f)
        }
        if (hintA >= 0) { hintT = min(HINT, hintT + dt); if (hintT >= HINT && !hintStays) clearHint() }
        if (shuffleT >= 0) {
            val was = shuffleT
            shuffleT += m / .85f
            if (was < .5f && shuffleT >= .5f) settleShuffle()
            if (shuffleT >= 1f) shuffleT = -1f
        }
        var i = 0
        while (i < matches.size) {
            val x = matches[i]
            x.t += m
            val contact = if (effects == Effects.OFF) 0f else LIFT + x.travel
            if (!x.hit && x.t >= contact) { x.hit = true; burst(x) }
            if (x.hit) matches.removeAt(i) else i++
        }
        bits.removeAll { b ->
            b.t += dt
            if (b.t > b.delay) {
                val k = exp(-b.drag * dt)
                b.vx *= k; b.vy = b.vy * k + b.gravity * dt
                b.x += b.vx * dt; b.y += b.vy * dt
                b.rot += b.spin * dt; b.flip += b.flipSpeed * dt
            }
            b.t > b.life + b.delay
        }
        flying.removeAll { f -> f.t += m; (f.t - f.delay >= POP + HOLD + FLY).also { if (it && f.land) listener.onGemLanded(f.gem) } }
        waves.removeAll { it.t += m; it.t > 1.1f }
        flashes.removeAll { it.t += dt; it.t > .55f }
        words.removeAll { it.t += dt; it.t > .95f }
    }

    private fun gemBitmap(g: Gem) = gemBitmaps.getOrPut(g) { GemArt.bitmap(g, max(96, (72 * context.resources.displayMetrics.density).toInt())) }
    private fun shardsOf(g: Gem) = shards.getOrPut(g) { List(7) { GemArt.shard(Palette.gem(g), 96, g.ordinal * 100L + it) } }
    private fun chipsOf(): List<Bitmap> {
        if (chips.isEmpty()) {
            val s = Palette.stone(look!!.material, false)
            chips = List(4) { GemArt.shard(Palette.Ramp(s.side, s.face, s.edge, s.edge), 64, 900L + it) }
        }
        return chips
    }

    private fun f(lo: Float, hi: Float) = lo + (hi - lo) * rng.nextFloat()

    /** The two tiles have met: crack them open. */
    private fun burst(m: Match) {
        listener.onContact(m.combo, m.diamonds)
        val ramp = Palette.gem(m.gem)
        val w = min(tileW, 120f * context.resources.displayMetrics.density)
        val heat = min(m.combo, 14) / 14f
        if (effects == Effects.FULL) {
            scatter(m.gem, m.cx, m.cy, w, 15 + (heat * 16).toInt(), 1f + heat * .35f)
            if (m.diamonds > 0) scatter(Gem.DIAMOND, m.cx, m.cy, w, 16 * m.diamonds, 1.3f)
            repeat(8) {
                val a = f(0f, 2 * PI.toFloat()); val v = w * f(2.5f, 7f)
                bits += Bit(chipsOf()[rng.nextInt(chips.size)], m.cx + f(-.5f, .5f) * w, m.cy + f(-.6f, .6f) * w, cos(a) * v, sin(a) * v - w * 2, w * f(.1f, .2f), f(0f, 360f), f(-500f, 500f), f(0f, 6f), f(4f, 12f), f(.4f, .65f), w * 22, 1.6f, false, null)
            }
            repeat(9 + (heat * 8).toInt()) {
                val a = f(0f, 2 * PI.toFloat()); val r = w * f(.3f, 1.7f + heat * .6f)
                bits += Bit(star, m.cx + cos(a) * r * .5f, m.cy + sin(a) * r * .5f, cos(a) * r * 1.6f, sin(a) * r * 1.6f, w * f(.16f, .42f), f(-15f, 15f), f(-40f, 40f), 0f, 0f, f(.35f, .7f), 0f, 3f, !lightBackdrop, tint(if (rng.chance(.5f)) ramp.glint else ramp.bright), f(0f, .22f))
            }
        }
        if (effects != Effects.OFF) {
            flashes += Flash(m.cx, m.cy, tint(ramp.bright), ramp.bright, w * (2.1f + heat * .7f))
            val full = effects == Effects.FULL
            waves += Wave(m.cx, m.cy, tint(ramp.bright), if (full) .16f + heat * .3f else .12f, if (full) .045f + heat * .03f else 0f, if (full) 4.5f + heat * 9f else 4f)
        }
        val n = min(m.gems, 4)
        val half = (n + m.diamonds - 1) / 2f * w * .62f + w * .5f
        val gx = m.cx.coerceIn(area.left + half, max(area.left + half, area.right - half))
        for (k in 0 until n + m.diamonds) {
            val diamond = k >= n
            val spread = (k - (n + m.diamonds - 1) / 2f) * w * .62f
            flying += FlyGem(if (diamond) Gem.DIAMOND else m.gem, gx + spread, m.cy - abs(spread) * .12f, w * (if (diamond) 1f else if (k == 0) .92f else .7f), k * .06f, f(-1f, 1f), true)
        }
        if (m.combo >= 2 && effects != Effects.OFF) words += Words("×${m.combo}", m.cx, m.cy - w * .95f, ramp, w * (.5f + heat * .25f))
        if (m.last) listener.onCleared()
    }

    private fun scatter(g: Gem, x: Float, y: Float, w: Float, count: Int, power: Float) {
        val s = shardsOf(g)
        repeat(count) {
            val a = f(0f, 2 * PI.toFloat())
            val v = w * f(3f, 11f) * power
            bits += Bit(s[rng.nextInt(s.size)], x + cos(a) * w * .25f, y + sin(a) * w * .3f, cos(a) * v, sin(a) * v - w * 3.2f, w * f(.2f, .52f), a * 57.3f + 90f + f(-25f, 25f), f(-320f, 320f), f(0f, 6.28f), f(5f, 13f), f(.55f, 1.05f), w * 20, 1.5f, false, null)
        }
    }

    /** Gems pour across the screen when a board is cleared. */
    fun celebrate(gems: Map<Gem, Int>, width: Float, height: Float) {
        if (effects != Effects.FULL) return
        val w = 46f * context.resources.displayMetrics.density
        val pool = gems.flatMap { (g, n) -> List(min(n, 10)) { g } }.ifEmpty { listOf(Gem.DIAMOND) }
        repeat(46) {
            val g = pool[rng.nextInt(pool.size)]
            val left = it % 2 == 0
            bits += Bit(gemBitmap(g), if (left) -w * .5f else width + w * .5f, height * f(.55f, .8f), (if (left) 1 else -1) * width * f(.5f, 1.5f), -height * f(.55f, 1.15f), w * f(.45f, .95f), f(0f, 360f), f(-260f, 260f), f(0f, 6f), f(2f, 6f), 2.6f, height * 1.25f, .5f, false, null, it * .018f)
        }
        repeat(30) {
            val r = Palette.gem(pool[rng.nextInt(pool.size)])
            bits += Bit(star, width * f(.05f, .95f), height * f(.08f, .6f), 0f, 0f, w * f(.3f, .8f), f(-10f, 10f), 20f, 0f, 0f, f(.5f, .9f), 0f, 0f, !lightBackdrop, tint(r.bright), f(.1f, 1.7f))
        }
    }

    // ---- drawing ----------------------------------------------------------------------------

    private fun outBack(t: Float): Float { val k = t - 1; return 1 + 2.4f * k * k * k + 1.4f * k * k }
    private fun inOut(t: Float) = t * t * (3 - 2 * t)

    fun draw(c: Canvas) {
        val g = game ?: return
        if (look == null || area.width() <= 0) return
        val art = sprites()
        val k = tileW / art.w
        var layer = -1
        for (i in tiles.indices) {
            val z = g.slots[i].z
            if (z != layer) {
                layer = z
                // Shadows of a whole layer go down first, so they never fall on neighbours at the same height.
                var j = i
                while (j < tiles.size && g.slots[j].z == z) { if (tiles[j].present && j != selected) shadow(c, art, g, j, k); j++ }
            }
            if (tiles[i].present && i != selected) tile(c, art, g, i, k)
        }
        if (selected in tiles.indices && tiles[selected].present) { shadow(c, art, g, selected, k); tile(c, art, g, selected, k) }
        for (f in flashes) flash(c, f)
        for (m in matches) if (!m.hit) movers(c, art, m, k)
        for (b in bits) bit(c, b)
        for (f in flying) fly(c, f)
        for (w in words) word(c, w)
    }

    private val pos = FloatArray(3) // x, y, scale

    /** Where a tile is drawn, with every running movement added in. */
    private fun place(g: Game, i: Int) {
        val t = tiles[i]
        var (x, y) = centre(g, i)
        var s = 1f
        if (t.deal < 1f) { val e = 1 - (1 - t.deal) * (1 - t.deal) * (1 - t.deal); y -= (1 - e) * tileW * 1.5f; s += (1 - e) * .14f }
        if (t.appear < 1f) s *= .6f + .4f * outBack(t.appear)
        if (t.lift > 0) { y -= t.lift * tileW * .09f; x -= t.lift * tileW * .02f; s += t.lift * .05f }
        if (t.shake > 0) x += sin(t.shake * 17f) * t.shake * tileW * .06f
        x += t.dragX; y += t.dragY
        if (shuffleT >= 0f) {
            val q = if (shuffleT < .5f) inOut(shuffleT * 2) else 1 - inOut((shuffleT - .5f) * 2)
            val a = q * 2.4f * (if (shuffleT < .5f) 1 else -1)
            val rx = (x - area.centerX()) * (1 - q * .78f)
            val ry = (y - area.centerY()) * (1 - q * .78f)
            x = area.centerX() + rx * cos(a) - ry * sin(a)
            y = area.centerY() + rx * sin(a) + ry * cos(a)
            s *= 1 - q * .18f
        }
        for (w in waves) if (w.push > 0) {
            val dx = x - w.x; val dy = y - w.y
            val d = hypot(dx, dy) / tileW
            val front = w.t * 15f
            val near = 1 - abs(d - front) / 1.8f
            if (near > 0 && d > .01f && d < w.reach) { val a = near * near * w.push * tileW * (1 - d / w.reach) / d / tileW; x += dx * a; y += dy * a }
        }
        pos[0] = x; pos[1] = y; pos[2] = s
    }

    private fun dealAlpha(t: Tile) = (if (t.deal < 1f) min(1f, t.deal * 2.2f) else 1f) * min(1f, t.appear * 2.5f)

    private fun shadow(c: Canvas, art: TileArt, g: Game, i: Int, k: Float) {
        place(g, i)
        val t = tiles[i]
        val s = pos[2] * k
        val up = t.lift * tileW * .06f + (if (t.dragX != 0f || t.dragY != 0f) tileW * .06f else 0f)
        val l = pos[0] - tileW / 2 * pos[2] - (art.margin + art.shadowPad) * s + up * .6f
        val tp = pos[1] - tileH / 2 * pos[2] - (art.margin + art.shadowPad) * s + up * 1.6f
        rect.set(l, tp, l + art.shadow.width * s, tp + art.shadow.height * s)
        paint.colorFilter = null
        paint.alpha = ((if (lightBackdrop) 170 else 255) * dealAlpha(t)).toInt()
        c.drawBitmap(art.shadow, null, rect, paint)
    }

    private fun tile(c: Canvas, art: TileArt, g: Game, i: Int, k: Float) {
        place(g, i)
        val t = tiles[i]
        val b = art.tile(g.faces[i], i in g.crystals)
        val s = pos[2] * k
        val l = pos[0] - tileW / 2 * pos[2] - art.margin * s
        val tp = pos[1] - tileH / 2 * pos[2] - art.margin * s
        val a = dealAlpha(t)
        paint.colorFilter = null
        paint.alpha = (255 * a).toInt()
        if (s > .997f && s < 1.003f) c.drawBitmap(b, l, tp, paint) else { rect.set(l, tp, l + b.width * s, tp + b.height * s); c.drawBitmap(b, null, rect, paint) }
        rect.set(l, tp, l + b.width * s, tp + b.height * s)
        if (dimBlocked && t.dim > 0.01f) { paint.colorFilter = tint(shade); paint.alpha = (DIM * 255 * t.dim * a).toInt(); c.drawBitmap(art.mask, null, rect, paint) }
        for (w in waves) {
            val d = hypot(pos[0] - w.x, pos[1] - w.y) / tileW
            val near = 1 - abs(d - w.t * 15f) / 2f
            if (near > 0 && d < w.reach) { addPaint.colorFilter = w.colour; addPaint.alpha = (255 * near * w.strength * (1 - d / w.reach)).toInt(); c.drawBitmap(art.mask, null, rect, addPaint) }
        }
        val glowing = i == hintA || i == hintB
        val rim = max(t.lift, max(t.partner * .75f, if (!glowing) 0f else if (hintT >= HINT) 1f else .65f + .35f * sin(hintT * 5f)))
        if (rim > .02f) { paint.colorFilter = tint(accent); paint.alpha = (255 * min(1f, rim)).toInt(); c.drawBitmap(art.rim, null, rect, paint) }
        paint.colorFilter = null
    }

    private fun movers(c: Canvas, art: TileArt, m: Match, k: Float) {
        val up = min(1f, m.t / LIFT)
        val q = ((m.t - LIFT) / m.travel).coerceIn(0f, 1f)
        val e = q * q * (1.6f * q - .6f) // a small pull back, then a snap together
        for (v in arrayOf(m.a, m.b)) {
            val x = v.fromX + (v.toX - v.fromX) * e
            val y = v.fromY + (v.toY - v.fromY) * e - up * tileW * .1f * (1 - q)
            val s = k * (1 + .08f * up)
            val bw = v.sprite.width * s; val bh = v.sprite.height * s
            c.save()
            c.rotate(v.tilt * sin(q * PI.toFloat()) * 7f, x, y)
            rect.set(x - bw / 2 - art.shadowPad * s + tileW * .06f, y - bh / 2 - art.shadowPad * s + tileW * .14f, x + bw / 2 + art.shadowPad * s + tileW * .06f, y + bh / 2 + art.shadowPad * s + tileW * .14f)
            paint.colorFilter = null; paint.alpha = 255
            c.drawBitmap(art.shadow, null, rect, paint)
            rect.set(x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2)
            c.drawBitmap(v.sprite, null, rect, paint)
            c.restore()
        }
    }

    private fun flash(c: Canvas, f: Flash) {
        val q = f.t / .55f
        val r = f.size * (.55f + .6f * (1 - (1 - q) * (1 - q)))
        val p = if (lightBackdrop) paint else addPaint
        p.colorFilter = f.tint
        p.alpha = (230 * (1 - q) * (1 - q)).toInt()
        rect.set(f.x - r, f.y - r, f.x + r, f.y + r)
        c.drawBitmap(glow, null, rect, p)
        paint.colorFilter = null
        if (effects == Effects.FULL) {
            val o = 1 - (1 - q) * (1 - q) * (1 - q)
            ringPaint.color = Palette.alpha(f.colour, .75f * (1 - q))
            ringPaint.strokeWidth = tileW * .07f * (1 - q) + 1f
            c.drawCircle(f.x, f.y, f.size * (.15f + .8f * o), ringPaint)
        }
    }

    private fun bit(c: Canvas, b: Bit) {
        val t = b.t - b.delay
        if (t < 0) return
        val q = t / b.life
        val p = if (b.add) addPaint else paint
        // Stars swell and fade; shards keep their size and fade late.
        val twinkle = b.sprite === star
        val s = b.size * if (twinkle) sin(min(1f, q) * PI.toFloat()) else 1f
        val alpha = if (twinkle) 1f else min(1f, (1 - q) * 3f)
        if (s <= 0 || alpha <= 0) return
        c.save()
        c.translate(b.x, b.y)
        c.rotate(b.rot)
        val turn = cos(b.flip)
        if (b.flipSpeed != 0f) c.scale(max(.12f, abs(turn)), 1f)
        rect.set(-s, -s, s, s)
        p.colorFilter = b.tint
        p.alpha = (255 * alpha).toInt()
        c.drawBitmap(b.sprite, null, rect, p)
        // A face turned straight at the light flares for a moment.
        if (!twinkle && b.flipSpeed != 0f && turn > .93f) {
            addPaint.colorFilter = null
            addPaint.alpha = (190 * (turn - .93f) / .07f * alpha).toInt()
            c.drawBitmap(b.sprite, null, rect, addPaint)
        }
        c.restore()
        p.colorFilter = null
    }

    private fun fly(c: Canvas, f: FlyGem) {
        val t = f.t - f.delay
        if (t < 0) return
        val b = gemBitmap(f.gem)
        var x = f.x; var y = f.y; var s = f.size * .62f
        val full = effects != Effects.OFF
        if (t < POP) s *= if (full) max(0f, outBack(t / POP)) else 1f
        else if (t > POP + HOLD) {
            val q = ((t - POP - HOLD) / FLY).coerceIn(0f, 1f)
            val e = q * q * (3 - 2 * q) * .6f + q * q * .4f
            val mx = (f.x + gemTargetX) / 2 + f.bend * tileW * 1.6f
            val my = min(f.y, gemTargetY) + abs(f.y - gemTargetY) * .42f
            val n = 1 - e
            x = n * n * f.x + 2 * n * e * mx + e * e * gemTargetX
            y = n * n * f.y + 2 * n * e * my + e * e * gemTargetY
            val end = 12f * context.resources.displayMetrics.density
            s += (end - s) * e
            if (effects == Effects.FULL && q < .9f && rng.chance(.5f))
                bits += Bit(star, x + f(-.2f, .2f) * s, y + f(-.2f, .2f) * s, 0f, tileW * .3f, s * f(.25f, .5f), f(-20f, 20f), 0f, 0f, 0f, f(.2f, .4f), 0f, 0f, !lightBackdrop, tint(Palette.gem(f.gem).bright))
        }
        if (full) {
            val p = if (lightBackdrop) paint else addPaint
            p.colorFilter = tint(Palette.gem(f.gem).base)
            p.alpha = 120
            rect.set(x - s * 1.7f, y - s * 1.7f, x + s * 1.7f, y + s * 1.7f)
            c.drawBitmap(glow, null, rect, p)
        }
        paint.colorFilter = null; paint.alpha = 255
        rect.set(x - s, y - s, x + s, y + s)
        c.drawBitmap(b, null, rect, paint)
        // A glint crosses the stone while it hangs in the air.
        val g = (t - POP * .7f) / (HOLD + .12f)
        if (full && g in 0f..1f) {
            val z = s * .95f * sin(g * PI.toFloat())
            addPaint.colorFilter = null; addPaint.alpha = 235
            rect.set(x - s * .32f - z, y - s * .36f - z, x - s * .32f + z, y - s * .36f + z)
            c.drawBitmap(star, null, rect, addPaint)
        }
    }

    private fun word(c: Canvas, w: Words) {
        val q = w.t / .95f
        textPaint.typeface = font
        textPaint.textSize = w.size * min(1f, outBack(min(1f, q * 5)))
        if (textPaint.textSize <= 1f) return
        val a = min(1f, (1 - q) * 2.6f)
        val y = w.y - q * w.size * .7f
        // Dark outline, pale fill: readable over tiles and over the backdrop.
        textPaint.style = Paint.Style.STROKE
        textPaint.strokeJoin = Paint.Join.ROUND
        textPaint.strokeWidth = w.size * .24f
        textPaint.color = Palette.alpha(w.ramp.deep, a)
        c.drawText(w.text, w.x, y, textPaint)
        textPaint.style = Paint.Style.FILL
        textPaint.color = Palette.alpha(w.ramp.glint, a)
        c.drawText(w.text, w.x, y, textPaint)
    }

    private companion object {
        const val LIFT = .05f
        const val HINT = 6f
        const val POP = .2f
        const val HOLD = .17f
        const val FLY = .46f
        const val DIM = .42f
    }
}
