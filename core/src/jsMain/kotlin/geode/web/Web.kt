@file:OptIn(kotlin.js.ExperimentalJsExport::class)

package geode.web

import geode.core.*
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json

// The web app's door into the rules. Only numbers, strings and arrays cross it.

/** Spells out defaults, so the web side never has to know them. */
private val full = Json(Saves.json) { encodeDefaults = true }
private fun Map<Gem, Int>.counts() = Gem.entries.map { this[it] ?: 0 }.toTypedArray()
private fun profile(json: String) = Saves.json.decodeFromString(Profile.serializer(), json)

@JsExport
class WebMove(val a: Int, val b: Int)

@JsExport
class WebHint(val a: Int, val b: Int, val hopeless: Boolean)

@JsExport
class WebGame internal constructor(internal val g: Game) {
    private val graph = Graph(g.slots)
    private val here = g.present()

    val mode: String get() = g.mode.name
    val number: Double get() = g.number.toDouble()
    val layoutId: String get() = g.layoutId
    val layoutTitle: String get() = g.layoutTitle
    val difficulty: String get() = g.difficulty.title
    val size: Int get() = g.slots.size
    val xs: Array<Int> = g.slots.map { it.x }.toTypedArray()
    val ys: Array<Int> = g.slots.map { it.y }.toTypedArray()
    val zs: Array<Int> = g.slots.map { it.z }.toTypedArray()
    val faces: Array<Int> = g.faces.toTypedArray()
    val crystal: Array<Boolean> = g.slots.indices.map { it in g.crystals }.toTypedArray()
    val present: Array<Boolean> = here.toTypedArray()
    val free: Array<Boolean> = g.slots.indices.map { graph.free(it, here) }.toTypedArray()
    val covered: Array<Boolean> = g.slots.indices.map { graph.covered(it, here) }.toTypedArray()
    val moves: Int = g.moves(graph).size
    val remaining: Int get() = g.remaining
    val score: Int get() = g.score
    val combo: Int get() = g.combo
    val bestCombo: Int get() = g.bestCombo
    val lastMatchMs: Double get() = g.lastMatchMs.toDouble()
    val elapsedMs: Double get() = g.elapsedMs.toDouble()
    val gems: Array<Int> get() = g.gems.counts()
    val gemCount: Int get() = g.gemCount
    val won: Boolean get() = g.won
    val flawless: Boolean get() = g.flawless
    val shuffles: Int get() = g.shuffles
    val canUndo: Boolean get() = g.history.isNotEmpty()
    /** The pair the last step removed, or null if it was a shuffle or there is none. */
    val lastPair: WebMove? get() = (g.history.lastOrNull() as? Step.Match)?.let { WebMove(it.a, it.b) }
    val lastGems: Array<Int> get() = (g.history.lastOrNull() as? Step.Match)?.gems.orEmpty().counts()

    fun canMatch(a: Int, b: Int): Boolean = g.canMatch(graph, a, b)
    fun blockers(i: Int): Array<Int> = graph.blockers(i, here).toTypedArray()
    fun at(ms: Double): WebGame = WebGame(g.copy(elapsedMs = ms.toLong()))
    fun match(a: Int, b: Int, windowMs: Double): WebGame = WebGame(g.match(graph, a, b, windowMs.toLong()))
    fun undo(): WebGame = WebGame(g.undo())
    fun shuffle(): WebGame = WebGame(g.shuffle())
    fun hinted(): WebGame = WebGame(g.hinted())
    fun hint(): WebHint? = g.hint(graph)?.let { WebHint(it.a, it.b, it.hopeless) }
    fun deadEnd(): Boolean = Solver.solve(graph, g.faces.toIntArray(), here, 2000) is Solver.Result.Impossible
    fun toJson(): String = Saves.json.encodeToString(Game.serializer(), g)
}

@JsExport
class WebFinish(val profile: String, val milestones: Array<String>, val bestTime: Boolean, val bestScore: Boolean, val streakGrew: Boolean)

@JsExport
class WebStreak(val length: Int, val restDays: Int, val longest: Int, val rested: Array<Double>)

@JsExport
class WebMilestone(val title: String, val detail: String, val goal: Int, val value: Int, val done: Boolean)

@JsExport
class WebLayout(val id: String, val title: String, val xs: Array<Int>, val ys: Array<Int>, val zs: Array<Int>)

@JsExport
class WebBackup(val profile: String, val games: String)

@JsExport
object Core {
    val layouts: Array<WebLayout> = Layouts.all.map { l -> WebLayout(l.id, l.title, l.slots.map { it.x }.toTypedArray(), l.slots.map { it.y }.toTypedArray(), l.slots.map { it.z }.toTypedArray()) }.toTypedArray()
    val gemTitles: Array<String> = Gem.entries.map { it.title }.toTypedArray()
    val gemNames: Array<String> = Gem.entries.map { it.name }.toTypedArray()

    fun journey(level: Int): WebGame = WebGame(Game.journey(level))
    fun daily(day: Double): WebGame = WebGame(Game.daily(day.toLong()))
    fun free(layout: String, difficulty: String, seed: Double): WebGame =
        WebGame(Game.start(Mode.FREE, 0, Layouts.byId.getValue(layout), Difficulty.valueOf(difficulty), seed.toLong()))

    /** The same deal from the top. */
    fun again(w: WebGame): WebGame = when (w.g.mode) {
        Mode.JOURNEY -> journey(w.g.number.toInt())
        Mode.DAILY -> daily(w.g.number.toDouble())
        Mode.FREE -> WebGame(Game.start(Mode.FREE, 0, Layouts.byId.getValue(w.g.layoutId), w.g.difficulty, w.g.seed))
    }

    fun gameFromJson(json: String): WebGame? = runCatching { Saves.json.decodeFromString(Game.serializer(), json) }.getOrNull()?.takeIf(Saves::sane)?.let(::WebGame)

    fun faceName(f: Int): String = Faces.name(f)
    fun faceSuit(f: Int): String = Faces.suit(f).name
    fun faceRank(f: Int): Int = Faces.rank(f)
    fun faceGem(f: Int): Int = Faces.suit(f).gem.ordinal
    fun growth(count: Int): Int = Growth.stage(count)
    fun nextGrowth(count: Int): Int = Growth.next(count) ?: 0

    /** A profile with every default filled in, or null if the text is not one. */
    fun readProfile(json: String): String? = runCatching { full.encodeToString(Profile.serializer(), profile(json)) }.getOrNull()
    fun bank(profileJson: String, w: WebGame): String = full.encodeToString(Profile.serializer(), profile(profileJson).bank(w.g))
    fun finish(profileJson: String, w: WebGame, today: Double): WebFinish {
        val f = profile(profileJson).finish(w.g, today.toLong())
        return WebFinish(full.encodeToString(Profile.serializer(), f.profile.copy(tutorialDone = true)), f.newMilestones.map { "${it.title}: ${it.detail.lowercase()}" }.toTypedArray(), f.bestTime, f.bestScore, f.streakGrew)
    }

    fun streak(profileJson: String, today: Double): WebStreak = profile(profileJson).streak(today.toLong()).let { s -> WebStreak(s.length, s.restDays, s.longest, s.rested.map { it.toDouble() }.toTypedArray()) }
    fun milestones(profileJson: String, today: Double): Array<WebMilestone> = profile(profileJson).let { p ->
        Milestone.entries.map { WebMilestone(it.title, it.detail, it.goal, it.value(p, today.toLong()), it.name in p.milestones || it.reached(p, today.toLong())) }.toTypedArray()
    }

    // Save files are the Android app's own format, so progress moves both ways.
    private val games = MapSerializer(String.serializer(), Game.serializer())
    fun exportSave(profileJson: String, gamesJson: String): String = Saves.encode(Saves.Backup(profile = profile(profileJson), games = Saves.json.decodeFromString(games, gamesJson)))
    fun importSave(text: String): WebBackup? = Saves.decode(text)?.let { WebBackup(full.encodeToString(Profile.serializer(), it.profile), Saves.json.encodeToString(games, it.games)) }
}
