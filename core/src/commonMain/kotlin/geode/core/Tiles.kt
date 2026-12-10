package geode.core

import kotlinx.serialization.Serializable

/** The crystals a match can release. Each suit has its own. */
@Serializable
enum class Gem(val title: String) {
    SAPPHIRE("Sapphire"), EMERALD("Emerald"), RUBY("Ruby"), AMETHYST("Amethyst"),
    CITRINE("Citrine"), ROSE("Rose quartz"), AQUAMARINE("Aquamarine"), DIAMOND("Diamond"),
}

enum class Suit(val gem: Gem) {
    DOTS(Gem.SAPPHIRE), BAMBOO(Gem.EMERALD), CHARACTERS(Gem.RUBY), WINDS(Gem.AMETHYST),
    DRAGONS(Gem.CITRINE), FLOWERS(Gem.ROSE), SEASONS(Gem.AQUAMARINE),
}

/**
 * The 42 faces, stored in saves as plain numbers:
 * 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds, 31-33 dragons, 34-37 flowers, 38-41 seasons.
 */
object Faces {
    const val COUNT = 42
    const val ORDINARY = 34

    fun suit(face: Int): Suit = when (face) {
        in 0..8 -> Suit.DOTS
        in 9..17 -> Suit.BAMBOO
        in 18..26 -> Suit.CHARACTERS
        in 27..30 -> Suit.WINDS
        in 31..33 -> Suit.DRAGONS
        in 34..37 -> Suit.FLOWERS
        in 38..41 -> Suit.SEASONS
        else -> error("No face $face")
    }

    /** 1-based position inside the suit. */
    fun rank(face: Int): Int = when (suit(face)) {
        Suit.DOTS -> face + 1
        Suit.BAMBOO -> face - 8
        Suit.CHARACTERS -> face - 17
        Suit.WINDS -> face - 26
        Suit.DRAGONS -> face - 30
        Suit.FLOWERS -> face - 33
        Suit.SEASONS -> face - 37
    }

    /** Two tiles match when their groups are equal: any flower takes any flower, any season any season. */
    fun group(face: Int): Int = when {
        face < ORDINARY -> face
        face < 38 -> 34
        else -> 35
    }

    fun matches(a: Int, b: Int) = group(a) == group(b)

    private val winds = listOf("East wind", "South wind", "West wind", "North wind")
    private val dragons = listOf("Red dragon", "Green dragon", "White dragon")
    private val flowers = listOf("Plum flower", "Orchid flower", "Chrysanthemum flower", "Bamboo flower")
    private val seasons = listOf("Spring season", "Summer season", "Autumn season", "Winter season")

    /** Spoken by screen readers. */
    fun name(face: Int): String {
        val r = rank(face)
        return when (suit(face)) {
            Suit.DOTS -> "$r of dots"
            Suit.BAMBOO -> "$r of bamboo"
            Suit.CHARACTERS -> "$r of characters"
            Suit.WINDS -> winds[r - 1]
            Suit.DRAGONS -> dragons[r - 1]
            Suit.FLOWERS -> flowers[r - 1]
            Suit.SEASONS -> seasons[r - 1]
        }
    }
}

/** A tile position in half-tile units. A tile covers 2 x 2 units. */
@Serializable
data class Slot(val x: Int, val y: Int, val z: Int)
