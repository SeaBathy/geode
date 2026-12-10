package io.github.seabathy.geode.art

import geode.core.Backdrop
import geode.core.Gem
import geode.core.Material

/** Screen colours, all muted: the board should be the brightest thing on the screen. */
class Scheme(
    val top: Int, val bottom: Int, val panel: Int, val line: Int,
    val text: Int, val soft: Int, val accent: Int, val onAccent: Int, val shade: Int, val light: Boolean = false,
)

object Palette {
    private fun scheme(top: Long, bottom: Long, panel: Long, line: Long, text: Long, soft: Long, accent: Long, onAccent: Long, shade: Long, light: Boolean = false) =
        Scheme(top.toInt(), bottom.toInt(), panel.toInt(), line.toInt(), text.toInt(), soft.toInt(), accent.toInt(), onAccent.toInt(), shade.toInt(), light)

    fun scheme(b: Backdrop, night: Boolean): Scheme = when (b) {
        Backdrop.PINE -> scheme(0xFF1B3B35, 0xFF102622, 0xFF1F433C, 0xFF315B52, 0xFFF1EFE6, 0xFFA9C0B8, 0xFFE3C27A, 0xFF2A2310, 0xFF0A1B18)
        Backdrop.DUSK -> scheme(0xFF383350, 0xFF211E33, 0xFF403B5A, 0xFF5A5477, 0xFFF2EFF6, 0xFFB9B3CC, 0xFFE5B8A0, 0xFF33201A, 0xFF161325)
        Backdrop.SLATE -> scheme(0xFF33414E, 0xFF1F2931, 0xFF3A4956, 0xFF536473, 0xFFEFF2F4, 0xFFAFBDC8, 0xFF9CC7DD, 0xFF14252F, 0xFF131B21)
        Backdrop.CLAY -> scheme(0xFF553C33, 0xFF33241F, 0xFF5E443A, 0xFF7C5E52, 0xFFF7EFE8, 0xFFD0B7AA, 0xFFE9C08A, 0xFF35230F, 0xFF221612)
        Backdrop.INK -> scheme(0xFF000000, 0xFF000000, 0xFF17191B, 0xFF303438, 0xFFE4E4E0, 0xFF9A9E9F, 0xFFD6B878, 0xFF262010, 0xFF000000)
        Backdrop.PAPER -> scheme(0xFFD9DCD3, 0xFFC6CBC1, 0xFFE9EBE4, 0xFFB2B9AD, 0xFF24302C, 0xFF4F5C56, 0xFF2F6657, 0xFFF6F7F2, 0xFF4C5A54, light = true)
        Backdrop.AUTO -> scheme(if (night) Backdrop.PINE else Backdrop.PAPER, night)
    }

    /** A gem's colour from shadow to glint. */
    class Ramp(val deep: Int, val base: Int, val bright: Int, val glint: Int)

    private fun ramp(deep: Long, base: Long, bright: Long, glint: Long) = Ramp(deep.toInt(), base.toInt(), bright.toInt(), glint.toInt())
    private val ramps = Gem.entries.associateWith {
        when (it) {
            Gem.SAPPHIRE -> ramp(0xFF0F2F7A, 0xFF2C6BD6, 0xFF7FB4FF, 0xFFE2F0FF)
            Gem.EMERALD -> ramp(0xFF06503A, 0xFF16A06D, 0xFF6FE3B2, 0xFFE0FFF2)
            Gem.RUBY -> ramp(0xFF6E0F26, 0xFFD02C4B, 0xFFFF8296, 0xFFFFE6EA)
            Gem.AMETHYST -> ramp(0xFF3F1C7A, 0xFF8A4FD6, 0xFFC79BFF, 0xFFF4E9FF)
            Gem.CITRINE -> ramp(0xFF8A4A06, 0xFFEBA21F, 0xFFFFD779, 0xFFFFF7DE)
            Gem.ROSE -> ramp(0xFF8C3560, 0xFFE787AE, 0xFFFFC2D9, 0xFFFFF1F7)
            Gem.AQUAMARINE -> ramp(0xFF0B5F6E, 0xFF2FB6C6, 0xFF93ECF2, 0xFFE7FEFF)
            Gem.DIAMOND -> ramp(0xFF6E8CA8, 0xFFBFD9EC, 0xFFEAF7FF, 0xFFFFFFFF)
        }
    }

    fun gem(g: Gem): Ramp = ramps.getValue(g)

    /** Tile body and ink colours. */
    class Stone(val face: Int, val edge: Int, val side: Int, val back: Int, val backDeep: Int, val ink: Int, val red: Int, val green: Int, val blue: Int)

    fun stone(m: Material, strong: Boolean): Stone {
        val dark = m == Material.ONYX
        val ink = if (dark) 0xFFE9E6DC else 0xFF23304F
        // The strong set is the Okabe-Ito one, chosen to stay apart for every common kind of colour blindness.
        val red = if (strong) (if (dark) 0xFFFF9A4D else 0xFFC85200) else (if (dark) 0xFFFF7F7C else 0xFFBF2A35)
        val green = if (strong) (if (dark) 0xFFF0E442 else 0xFF1B1B1B) else (if (dark) 0xFF74D3A0 else 0xFF1D7A4F)
        val blue = if (strong) (if (dark) 0xFF6FC3F2 else 0xFF0072B2) else (if (dark) 0xFF8DB7FF else 0xFF27509B)
        fun s(face: Long, edge: Long, side: Long, back: Long, deep: Long) =
            Stone(face.toInt(), edge.toInt(), side.toInt(), back.toInt(), deep.toInt(), ink.toInt(), red.toInt(), green.toInt(), blue.toInt())
        return when (m) {
            Material.IVORY -> s(0xFFF8F3E6, 0xFFFFFEFA, 0xFFDCD2B9, 0xFF4E8A6E, 0xFF2F5F4A)
            Material.PORCELAIN -> s(0xFFF5F8FA, 0xFFFFFFFF, 0xFFCCD6DE, 0xFF5580AE, 0xFF355A82)
            Material.JADE -> s(0xFFDDEDDF, 0xFFF5FCF4, 0xFFB0CDB6, 0xFF3F7F63, 0xFF275743)
            Material.ROSE -> s(0xFFF8E9E6, 0xFFFFF9F7, 0xFFDFC3BE, 0xFFB06A78, 0xFF7E4552)
            Material.AMBER -> s(0xFFF7E3B6, 0xFFFFF6DC, 0xFFDDBD7D, 0xFFA86A2C, 0xFF74461A)
            Material.ONYX -> s(0xFF343A43, 0xFF596270, 0xFF242930, 0xFF8C7A4E, 0xFF5E5132)
        }
    }

    fun mix(a: Int, b: Int, t: Float): Int {
        val k = t.coerceIn(0f, 1f)
        fun c(s: Int) = ((a ushr s and 255) + ((b ushr s and 255) - (a ushr s and 255)) * k).toInt().coerceIn(0, 255) shl s
        return c(24) or c(16) or c(8) or c(0)
    }

    fun alpha(c: Int, a: Float) = (c and 0xFFFFFF) or ((a.coerceIn(0f, 1f) * 255).toInt() shl 24)

    fun shade(r: Ramp, v: Float): Int = when {
        v < .45f -> mix(r.deep, r.base, v / .45f)
        v < .8f -> mix(r.base, r.bright, (v - .45f) / .35f)
        else -> mix(r.bright, r.glint, (v - .8f) / .2f)
    }
}
