package geode.core

import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable enum class Effects(val title: String) { FULL("Full"), GENTLE("Gentle"), OFF("Off") }
@Serializable enum class Haptics(val title: String) { OFF("Off"), LIGHT("Light"), STRONG("Strong") }
@Serializable enum class ChainTime(val title: String, val ms: Long) { BRISK("6 s", 6_000), RELAXED("12 s", 12_000), ENDLESS("No limit", 0) }
@Serializable enum class FaceSet(val title: String) { CLASSIC("Classic"), NUMBERS("Numbers"), JEWELS("Jewels") }
@Serializable enum class Material(val title: String) { IVORY("Ivory"), PORCELAIN("Porcelain"), JADE("Jade"), ROSE("Rose"), AMBER("Amber"), ONYX("Onyx") }
@Serializable enum class Backdrop(val title: String) { PINE("Pine"), DUSK("Dusk"), SLATE("Slate"), CLAY("Clay"), INK("Black"), PAPER("Paper"), AUTO("Day / night") }

@Serializable
data class Settings(
    val sound: Float = 0.7f,
    val music: Float = 0.5f,
    val haptics: Haptics = Haptics.LIGHT,
    val effects: Effects = Effects.FULL,
    val speed: Float = 1f,
    val chain: ChainTime = ChainTime.RELAXED,
    val faces: FaceSet = FaceSet.CLASSIC,
    val material: Material = Material.IVORY,
    val backdrop: Backdrop = Backdrop.PINE,
    val strongColours: Boolean = false,
    val cornerLabels: Boolean = false,
    val dimBlocked: Boolean = false,
    val showPartners: Boolean = false,
    val showTimer: Boolean = false,
    val showScore: Boolean = true,
    val showMoves: Boolean = true,
    val autoShuffle: Boolean = false,
    val warnDeadEnd: Boolean = false,
    val keepAwake: Boolean = true,
)

@Serializable
data class Best(val timeMs: Long, val score: Int, val combo: Int, val wins: Int)

@Serializable
data class DailyResult(val timeMs: Long, val score: Int, val flawless: Boolean)

@Serializable
data class Profile(
    val version: Int = 1,
    val level: Int = 1,
    val gems: Map<Gem, Int> = emptyMap(),
    /** Days (since 1970) with at least one cleared board. */
    val days: Set<Long> = emptySet(),
    val daily: Map<Long, DailyResult> = emptyMap(),
    val best: Map<String, Best> = emptyMap(),
    val milestones: Map<String, Long> = emptyMap(),
    val boardsCleared: Int = 0,
    val flawless: Int = 0,
    val pairs: Int = 0,
    val playMs: Long = 0,
    val bestCombo: Int = 0,
    val bestScore: Int = 0,
    val tutorialDone: Boolean = false,
    val settings: Settings = Settings(),
) {
    val gemCount get() = gems.values.sum()

    class Finish(val profile: Profile, val newMilestones: List<Milestone>, val bestTime: Boolean, val bestScore: Boolean, val streakGrew: Boolean)

    /** Banks a cleared board. */
    fun finish(g: Game, today: Long): Finish {
        require(g.won)
        val key = if (g.layoutId in Layouts.byId) g.layoutId else null
        val old = key?.let { best[it] }
        val newBest = if (key == null) best else best + (key to Best(
            minOf(g.elapsedMs, old?.timeMs ?: Long.MAX_VALUE), maxOf(g.score, old?.score ?: 0),
            maxOf(g.bestCombo, old?.combo ?: 0), (old?.wins ?: 0) + 1))
        val dailyResult = DailyResult(g.elapsedMs, g.score, g.flawless)
        val p = bank(g).copy(
            level = if (g.mode == Mode.JOURNEY && g.number == level.toLong()) level + 1 else level,
            days = days + today,
            daily = if (g.mode == Mode.DAILY) daily + (g.number to better(daily[g.number], dailyResult)) else daily,
            best = newBest,
            boardsCleared = boardsCleared + 1,
            flawless = flawless + if (g.flawless) 1 else 0,
            bestScore = maxOf(bestScore, g.score),
        )
        val fresh = Milestone.entries.filter { it.name !in milestones && it.reached(p, today) }
        return Finish(
            p.copy(milestones = p.milestones + fresh.associate { it.name to today }), fresh,
            old != null && g.elapsedMs < old.timeMs, old != null && g.score > old.score, today !in days,
        )
    }

    private fun better(a: DailyResult?, b: DailyResult) = if (a == null || b.score > a.score) b else a

    /** Keeps the gems and play time of a board, finished or given up, so nothing collected is ever lost. */
    fun bank(g: Game) = copy(
        gems = gems.plusAll(g.gems, 1),
        pairs = pairs + g.removed.size / 2,
        playMs = playMs + g.elapsedMs,
        bestCombo = maxOf(bestCombo, g.bestCombo),
    )

    fun streak(today: Long) = Streak.of(days, today)
}

/**
 * Days in a row. Every seventh day earns a rest day (two at most), spent automatically on a day
 * missed, so one busy evening does not wipe out a long run.
 */
data class Streak(val length: Int, val restDays: Int, val playedToday: Boolean, val longest: Int, val rested: Set<Long>) {
    companion object {
        fun of(days: Set<Long>, today: Long): Streak {
            var n = 0; var rest = 0; var longest = 0
            val rested = HashSet<Long>()
            val past = days.filter { it <= today }.sorted()
            var prev = past.firstOrNull() ?: return Streak(0, 0, false, 0, emptySet())
            fun missed(from: Long, until: Long) {
                for (d in from until until) {
                    if (n == 0) return
                    if (rest > 0) { rest--; rested += d } else { n = 0; rest = 0 }
                }
            }
            past.forEach { d ->
                missed(prev + 1, d)
                n++
                if (n % 7 == 0) rest = minOf(2, rest + 1)
                longest = maxOf(longest, n)
                prev = d
            }
            missed(prev + 1, today)
            return Streak(n, rest, today in days, longest, rested)
        }
    }
}

enum class Milestone(val title: String, val detail: String, val goal: Int, val value: (Profile, Long) -> Int) {
    FIRST("First crack", "Clear a board", 1, { p, _ -> p.boardsCleared }),
    BOARDS_10("Settling in", "Clear 10 boards", 10, { p, _ -> p.boardsCleared }),
    BOARDS_50("Regular", "Clear 50 boards", 50, { p, _ -> p.boardsCleared }),
    BOARDS_250("Stonecutter", "Clear 250 boards", 250, { p, _ -> p.boardsCleared }),
    BOARDS_1000("Master cutter", "Clear 1,000 boards", 1000, { p, _ -> p.boardsCleared }),
    LEVEL_25("Deeper", "Reach level 25", 25, { p, _ -> p.level }),
    LEVEL_100("Bedrock", "Reach level 100", 100, { p, _ -> p.level }),
    CHAIN_5("Linked", "Make a chain of 5", 5, { p, _ -> p.bestCombo }),
    CHAIN_12("Unbroken", "Make a chain of 12", 12, { p, _ -> p.bestCombo }),
    CHAIN_25("Resonance", "Make a chain of 25", 25, { p, _ -> p.bestCombo }),
    CLEAN_1("Clean cut", "Clear a board without help", 1, { p, _ -> p.flawless }),
    CLEAN_25("Steady hand", "Clear 25 boards without help", 25, { p, _ -> p.flawless }),
    STREAK_3("Three days", "Play 3 days in a row", 3, { p, t -> p.streak(t).longest }),
    STREAK_7("One week", "Play 7 days in a row", 7, { p, t -> p.streak(t).longest }),
    STREAK_30("One month", "Play 30 days in a row", 30, { p, t -> p.streak(t).longest }),
    STREAK_100("One hundred", "Play 100 days in a row", 100, { p, t -> p.streak(t).longest }),
    DAILY_10("Calendar", "Clear 10 daily boards", 10, { p, _ -> p.daily.size }),
    DAILY_50("Almanac", "Clear 50 daily boards", 50, { p, _ -> p.daily.size }),
    GEMS_100("Pocketful", "Collect 100 gems", 100, { p, _ -> p.gemCount }),
    GEMS_2500("Treasury", "Collect 2,500 gems", 2500, { p, _ -> p.gemCount }),
    DIAMONDS_100("Brilliant", "Collect 100 diamonds", 100, { p, _ -> p.gems[Gem.DIAMOND] ?: 0 }),
    EVERY_GEM("Full cabinet", "Own 25 of every gem", 8, { p, _ -> Gem.entries.count { (p.gems[it] ?: 0) >= 25 } }),
    SHAPES("Explorer", "Clear 10 different shapes", 10, { p, _ -> p.best.size }),
    TURTLE("Old friend", "Clear the Turtle", 1, { p, _ -> p.best["turtle"]?.wins ?: 0 });

    fun reached(p: Profile, today: Long) = value(p, today) >= goal
}

/** How far a gem's crystal has grown in the cabinet, 0 to 6. */
object Growth {
    val steps = intArrayOf(1, 25, 100, 300, 800, 2000)
    fun stage(count: Int) = steps.count { count >= it }
    fun next(count: Int): Int? = steps.firstOrNull { count < it }
}

object Saves {
    val json = Json { ignoreUnknownKeys = true; coerceInputValues = true; allowStructuredMapKeys = true }

    @OptIn(ExperimentalSerializationApi::class)
    @Serializable
    data class Backup(@EncodeDefault val app: String = "geode", val profile: Profile, val games: Map<String, Game> = emptyMap())

    fun encode(b: Backup) = json.encodeToString(Backup.serializer(), b)

    /** Null unless the text is a whole, sane backup. */
    fun decode(text: String): Backup? = runCatching { json.decodeFromString(Backup.serializer(), text) }.getOrNull()
        ?.takeIf { b -> b.app == "geode" && b.profile.level >= 1 && b.profile.gems.values.all { it >= 0 } && b.games.values.all(::sane) }

    fun sane(g: Game): Boolean = g.slots.size == g.faces.size && g.slots.size in 2..192 &&
        g.faces.all { it in 0 until Faces.COUNT } && g.removed.all { it in g.slots.indices } &&
        g.crystals.all { it in g.slots.indices } && g.removed.size % 2 == 0 &&
        g.history.all { s ->
            when (s) {
                is Step.Match -> s.a in g.slots.indices && s.b in g.slots.indices
                is Step.Shuffle -> s.slots.size == g.slots.size && s.faces.size == g.slots.size && s.faces.all { it in 0 until Faces.COUNT }
            }
        }
}
