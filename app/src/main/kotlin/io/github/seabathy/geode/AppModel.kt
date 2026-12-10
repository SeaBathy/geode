package io.github.seabathy.geode

import android.app.Application
import android.provider.Settings.Global
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import geode.core.ChainTime
import geode.core.Difficulty
import geode.core.Effects
import geode.core.Game
import geode.core.Gem
import geode.core.Graph
import geode.core.Layout
import geode.core.Mode
import geode.core.Profile
import geode.core.Saves
import geode.core.Settings
import geode.core.Solver
import geode.core.Step
import io.github.seabathy.geode.art.BoardScene
import io.github.seabathy.geode.art.Look
import io.github.seabathy.geode.art.Palette
import io.github.seabathy.geode.art.Scheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

enum class Screen { HOME, GAME, DAILY, BOARDS, GEMS, RECORDS, SETTINGS, HELP }

/** What a finger landing on a tile did. */
enum class Press { NOTHING, PICKED, ALREADY_PICKED, MATCHED, BLOCKED }

/** The line shown above the buttons when the player needs to know something. */
enum class Notice { NONE, NO_MOVES, DEAD_END, HINT_HOPELESS, LEARN_MATCH, LEARN_LOCKED, LEARN_CHAIN }

class AppModel(app: Application) : AndroidViewModel(app) {
    private val store = Store(app.filesDir)
    val sound = Sound(app)
    val buzz = Buzz(app)
    val scene = BoardScene(app)

    /** Poked whenever the scene has something new to draw. */
    val wake = Channel<Unit>(Channel.CONFLATED)

    var profile by mutableStateOf(store.loadProfile()); private set
    var games by mutableStateOf(store.loadGames()); private set
    val stack = mutableStateListOf(Screen.HOME)
    val screen get() = stack.last()

    var game by mutableStateOf<Game?>(null); private set
    private var graph = Graph(emptyList())
    var selected by mutableIntStateOf(-1); private set
    var movesLeft by mutableIntStateOf(0); private set
    var notice by mutableStateOf(Notice.NONE); private set
    var dealing by mutableStateOf(false); private set
    var paused by mutableStateOf(false)
    var result by mutableStateOf<Profile.Finish?>(null); private set
    /** Gems that have reached the counter; the ones in the air are not counted yet. */
    var shownGems by mutableIntStateOf(0); private set

    /** Play time of the current board. Kept apart from [game] so ticking does not redraw the screen. */
    var elapsed = 0L; private set
    private var finishing: Job? = null
    private var thinking: Job? = null
    private var dealJob: Job? = null

    val settings get() = profile.settings
    var today: () -> Long = { LocalDate.now().toEpochDay() }

    init {
        scene.listener = object : BoardScene.Listener {
            override fun onContact(combo: Int, diamonds: Int) {
                sound.match(combo)
                if (diamonds > 0) { sound.play(Sound.Fx.DIAMOND, .8f); buzz.big() } else buzz.match(combo)
                if (combo >= 5 && combo % 5 == 0) sound.play(Sound.Fx.SURGE, .7f)
            }

            override fun onGemLanded(gem: Gem) {
                shownGems = minOf(shownGems + 1, game?.gemCount ?: 0)
                sound.play(Sound.Fx.GEM, .5f)
                buzz.gem()
            }
        }
        applySettings()
    }

    // ---- getting around ---------------------------------------------------------------------

    fun open(s: Screen) { if (screen != s) stack += s }

    fun back(): Boolean {
        if (stack.size <= 1) return false
        if (screen == Screen.GAME) leaveGame()
        stack.removeAt(stack.lastIndex)
        return true
    }

    fun home() {
        if (Screen.GAME in stack) leaveGame()
        while (stack.size > 1) stack.removeAt(stack.lastIndex)
    }

    private fun leaveGame() {
        keepTime()
        dealJob?.cancel(); thinking?.cancel(); finishing?.cancel()
        dealing = false
        game = null; result = null; paused = false; notice = Notice.NONE
    }

    // ---- settings and data ------------------------------------------------------------------

    fun scheme(night: Boolean): Scheme = Palette.scheme(settings.backdrop, night)

    fun change(edit: (Settings) -> Settings) {
        profile = profile.copy(settings = edit(profile.settings))
        store.save(profile)
        applySettings()
    }

    private fun applySettings() {
        val s = settings
        sound.volume = s.sound
        sound.musicVolume = s.music
        buzz.level = s.haptics
        scene.setLook(Look(s.faces, s.material, s.strongColours, s.cornerLabels))
        val still = Global.getFloat(getApplication<Application>().contentResolver, Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
        scene.effects = if (still && s.effects == Effects.FULL) Effects.GENTLE else s.effects
        scene.speed = s.speed
        scene.dimBlocked = s.dimBlocked
        wake.trySend(Unit)
    }

    fun applyScheme(c: Scheme) {
        scene.accent = if (c.light) 0xFFC98A1B.toInt() else c.accent
        scene.shade = c.shade
        scene.lightBackdrop = c.light
        wake.trySend(Unit)
    }

    fun exportText(): String { keepTime(); return Saves.encode(Saves.Backup(profile = profile, games = games)) }

    fun importText(text: String): Boolean {
        val b = Saves.decode(text) ?: return false
        profile = b.profile
        games = b.games
        store.save(profile); store.save(games)
        applySettings()
        return true
    }

    fun eraseProgress() {
        profile = Profile(settings = profile.settings, tutorialDone = true)
        games = emptyMap()
        store.save(profile); store.save(games)
    }

    // ---- starting boards --------------------------------------------------------------------

    private fun saved(mode: Mode) = games[mode.name]

    val journeyInProgress get() = saved(Mode.JOURNEY)?.takeIf { it.number == profile.level.toLong() }
    fun dailyInProgress(day: Long) = saved(Mode.DAILY)?.takeIf { it.number == day }
    val freeInProgress get() = saved(Mode.FREE)

    fun playJourney() { val level = profile.level; begin(journeyInProgress) { Game.journey(level) } }
    fun playDaily(day: Long) = begin(dailyInProgress(day)) { Game.daily(day) }
    fun resumeFree() { freeInProgress?.let { g -> begin(g) { g } } }
    fun playFree(l: Layout, d: Difficulty) = begin(null) { Game.start(Mode.FREE, 0, l, d, System.nanoTime()) }

    /** The same deal again from the top. Gems already released stay yours. */
    fun restart() {
        val g = game ?: return
        paused = false
        begin(null) { restartOf(g) }
    }

    private fun restartOf(g: Game): Game = when (g.mode) {
        Mode.JOURNEY -> Game.journey(g.number.toInt())
        Mode.DAILY -> Game.daily(g.number)
        Mode.FREE -> Game.start(Mode.FREE, 0, geode.core.Layouts.byId.getValue(g.layoutId), g.difficulty, g.seed)
    }

    fun next() {
        val g = game ?: return
        when (g.mode) {
            Mode.JOURNEY -> playJourney()
            Mode.FREE -> playFree(geode.core.Layouts.byId.getValue(g.layoutId), g.difficulty)
            Mode.DAILY -> back()
        }
    }

    private fun begin(resume: Game?, make: () -> Game) {
        finishing?.cancel(); thinking?.cancel(); dealJob?.cancel()
        result = null; notice = Notice.NONE; paused = false; selected = -1
        open(Screen.GAME)
        if (resume != null && !resume.won) { enter(resume, deal = false); return }
        dealing = true
        game = null
        dealJob = viewModelScope.launch {
            val g = withContext(Dispatchers.Default) { make() }
            // A board of the same kind left unfinished is put away first, and its gems are kept.
            saved(g.mode)?.let { if (!it.won) { profile = profile.bank(it); store.save(profile) } }
            enter(g, deal = true)
            keep()
        }
    }

    private fun enter(g: Game, deal: Boolean) {
        game = g
        graph = Graph(g.slots)
        elapsed = g.elapsedMs
        shownGems = g.gemCount
        dealing = false
        scene.show(g, graph, deal)
        if (deal) sound.play(Sound.Fx.DEAL)
        look()
        if (!profile.tutorialDone && g.mode == Mode.JOURNEY && g.number == 1L) teach()
        wake.trySend(Unit)
    }

    private fun keep() {
        val g = game ?: return
        games = if (g.won) games - g.mode.name else games + (g.mode.name to g)
        store.save(games)
    }

    /** Writes the clock into the save. Called when the app goes to the background too. */
    fun keepTime() {
        val g = game ?: return
        if (g.won) return
        game = g.copy(elapsedMs = elapsed)
        keep()
    }

    /** False while the app is in the background, when the clock must stand still. */
    var inFront = true

    fun tick(ms: Long) { if (inFront && game?.won == false && !paused && !dealing) elapsed += ms }

    /** Share of the chain time left, 0 when there is no chain. */
    fun chainLeft(): Float {
        val g = game ?: return 0f
        if (g.combo == 0) return 0f
        if (settings.chain == ChainTime.ENDLESS) return 1f
        return (1f - (elapsed - g.lastMatchMs).toFloat() / settings.chain.ms).coerceIn(0f, 1f)
    }

    // ---- playing ----------------------------------------------------------------------------

    fun isFree(i: Int): Boolean { val g = game ?: return false; return graph.free(i, g.present()) }
    fun isCovered(i: Int): Boolean { val g = game ?: return false; return graph.covered(i, g.present()) }

    fun press(i: Int): Press {
        val g = game ?: return Press.NOTHING
        if (dealing || paused || g.won) return Press.NOTHING
        if (i < 0) { if (selected >= 0) pick(-1); return Press.NOTHING }
        if (!isFree(i)) return Press.BLOCKED
        if (selected == i) return Press.ALREADY_PICKED
        if (selected >= 0 && g.canMatch(graph, selected, i)) { play(selected, i); return Press.MATCHED }
        pick(i)
        sound.play(Sound.Fx.SELECT); buzz.select()
        return Press.PICKED
    }

    fun refuse(i: Int) {
        val g = game ?: return
        if (g.won || i < 0) return
        scene.blocked(i, graph.blockers(i, g.present()))
        sound.play(Sound.Fx.BLOCKED); buzz.blocked()
        wake.trySend(Unit)
    }

    fun unpick() { pick(-1); sound.play(Sound.Fx.DESELECT) }

    private fun pick(i: Int) {
        selected = i
        val g = game
        val partners = if (i >= 0 && settings.showPartners && g != null) graph.freeTiles(g.present()).filter { g.canMatch(graph, i, it) } else emptyList()
        scene.select(i, partners)
        wake.trySend(Unit)
    }

    /** A tile was dragged and let go over [target]. */
    fun drop(i: Int, target: Int) {
        val g = game ?: return
        scene.drag(i, 0f, 0f)
        if (target >= 0 && g.canMatch(graph, i, target)) play(i, target)
        wake.trySend(Unit)
    }

    private fun play(a: Int, b: Int) {
        val g = (game ?: return).copy(elapsedMs = elapsed)
        val n = g.match(graph, a, b, settings.chain.ms)
        selected = -1
        game = n
        scene.match(g, n, graph, a, b, (n.history.last() as Step.Match).gems)
        wake.trySend(Unit)
        if (n.won) finish(n) else { keep(); look(); teach() }
    }

    fun undo() {
        val g = game ?: return
        val last = g.history.lastOrNull() ?: return
        if (g.won || dealing) return
        val n = g.copy(elapsedMs = elapsed).undo()
        selected = -1
        game = n
        graph = Graph(n.slots)
        when (last) {
            is Step.Match -> scene.undoMatch(n, graph, last.a, last.b)
            is Step.Shuffle -> scene.shuffle(n, graph)
        }
        shownGems = n.gemCount
        sound.play(Sound.Fx.UNDO); buzz.select()
        keep(); look()
        wake.trySend(Unit)
    }

    fun shuffle() {
        val g = game ?: return
        if (g.won || dealing) return
        val n = g.copy(elapsedMs = elapsed).shuffle()
        selected = -1
        game = n
        graph = Graph(n.slots)
        scene.shuffle(n, graph)
        sound.play(Sound.Fx.SHUFFLE); buzz.big()
        keep(); look()
        wake.trySend(Unit)
    }

    fun hint() {
        val g = game ?: return
        if (g.won || dealing || thinking?.isActive == true && notice == Notice.NO_MOVES) return
        thinking?.cancel()
        thinking = viewModelScope.launch {
            val gr = graph
            val h = withContext(Dispatchers.Default) { g.hint(gr) }
            if (game !== g && game?.removed != g.removed) return@launch
            if (h == null) { notice = Notice.NO_MOVES; return@launch }
            game = (game ?: return@launch).hinted()
            pick(-1)
            scene.hint(h.a, h.b)
            sound.play(Sound.Fx.HINT)
            if (h.hopeless) notice = Notice.HINT_HOPELESS
            keep()
            wake.trySend(Unit)
        }
    }

    /** Counts the open moves and works out whether the player needs telling anything. */
    private fun look() {
        val g = game ?: return
        thinking?.cancel()
        movesLeft = g.moves(graph).size
        notice = if (movesLeft == 0 && !g.won) Notice.NO_MOVES else Notice.NONE
        if (movesLeft == 0 && settings.autoShuffle) {
            thinking = viewModelScope.launch { delay(1300); if (game?.removed == g.removed) shuffle() }
        } else if (movesLeft > 0 && settings.warnDeadEnd) {
            val gr = graph
            thinking = viewModelScope.launch {
                val r = withContext(Dispatchers.Default) { Solver.solve(gr, g.faces.toIntArray(), g.present(), 6000) }
                if (r is Solver.Result.Impossible && game?.removed == g.removed) notice = Notice.DEAD_END
            }
        }
    }

    private fun teach() {
        val g = game ?: return
        if (profile.tutorialDone || notice != Notice.NONE) return
        when (g.removed.size / 2) {
            0 -> { notice = Notice.LEARN_MATCH; g.moves(graph).firstOrNull()?.let { scene.hint(it[0], it[1], stay = true) } }
            1, 2 -> notice = Notice.LEARN_LOCKED
            3, 4 -> notice = Notice.LEARN_CHAIN
            else -> { profile = profile.copy(tutorialDone = true); store.save(profile) }
        }
    }

    private fun finish(g: Game) {
        thinking?.cancel()
        notice = Notice.NONE
        movesLeft = 0
        // Banked straight away: closing the app during the fireworks loses nothing.
        val f = profile.finish(g, today())
        profile = f.profile.copy(tutorialDone = true)
        store.save(profile)
        keep()
        finishing = viewModelScope.launch {
            delay((900 / settings.speed).toLong())
            sound.play(Sound.Fx.WIN); buzz.big()
            scene.celebrate(g.gems, boardWidth, boardHeight)
            wake.trySend(Unit)
            delay(if (scene.effects == Effects.FULL) 900 else 200)
            shownGems = g.gemCount
            result = f
        }
    }

    var boardWidth = 0f
    var boardHeight = 0f

    override fun onCleared() { keepTime(); sound.release() }
}
