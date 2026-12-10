package io.github.seabathy.geode.ui

import android.view.accessibility.AccessibilityManager
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import geode.core.Faces
import geode.core.Game
import geode.core.Gem
import geode.core.Mode
import io.github.seabathy.geode.AppModel
import io.github.seabathy.geode.Notice
import io.github.seabathy.geode.Press
import io.github.seabathy.geode.Screen
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import kotlin.math.roundToInt

fun dayName(day: Long): String = LocalDate.ofEpochDay(day).format(DateTimeFormatter.ofPattern("d MMMM"))

fun boardTitle(g: Game) = when (g.mode) {
    Mode.JOURNEY -> "Level ${g.number}"
    Mode.DAILY -> dayName(g.number)
    Mode.FREE -> g.layoutTitle
}

@Composable
fun GameScreen(m: AppModel) {
    val c = LocalScheme.current
    LaunchedEffect(c) { m.applyScheme(c) }
    val view = LocalView.current
    DisposableEffect(m.settings.keepAwake) { view.keepScreenOn = m.settings.keepAwake; onDispose { view.keepScreenOn = false } }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth > maxHeight
        val density = LocalDensity.current
        val dir = LocalLayoutDirection.current
        val ins = WindowInsets.safeDrawing
        val w = constraints.maxWidth.toFloat()
        val h = constraints.maxHeight.toFloat()
        with(density) {
            val l = ins.getLeft(this, dir) + if (wide) 92.dp.toPx() else 6.dp.toPx()
            val r = w - ins.getRight(this, dir) - if (wide) 92.dp.toPx() else 6.dp.toPx()
            val t = ins.getTop(this) + if (wide) 8.dp.toPx() else 104.dp.toPx()
            val b = h - ins.getBottom(this) - if (wide) 8.dp.toPx() else 150.dp.toPx()
            m.boardWidth = w; m.boardHeight = h
            m.scene.resize(l, t, r, b)
        }
        Board(m)
        // Very large system text would push the bars over the tiles, so it stops growing here at 1.3.
        CompositionLocalProvider(LocalDensity provides Density(density.density, density.fontScale.coerceAtMost(1.3f))) { if (wide) WideBars(m) else TallBars(m) }
        if (m.dealing) Text("Dealing…", Modifier.align(Alignment.Center), color = soft)
        Cover(m.paused && m.result == null) { PauseSheet(m) }
        Cover(m.result != null) { WinSheet(m) }
    }
}

@Composable
private fun Board(m: AppModel) {
    var frame by remember { mutableIntStateOf(0) }
    LaunchedEffect(m) {
        var last = 0L
        while (isActive) {
            if (!m.scene.busy) { frame++; m.wake.receive(); last = 0L }
            withFrameNanos { now ->
                m.scene.update(if (last == 0L) 1 / 60f else (now - last) / 1e9f)
                last = now
                frame++
            }
        }
    }
    LaunchedEffect(m) {
        var last = System.nanoTime()
        while (isActive) { delay(100); val now = System.nanoTime(); m.tick(((now - last) / 1_000_000).coerceAtMost(400)); last = now }
    }
    Canvas(
        Modifier.fillMaxSize().testTag("board").pointerInput(m) {
            awaitEachGesture {
                val down = awaitFirstDown()
                val i = m.scene.hit(down.position.x, down.position.y)
                val press = m.press(i)
                val draggable = press == Press.PICKED || press == Press.ALREADY_PICKED
                var moved = false
                var pinched = false
                var at = down.position
                while (true) {
                    val e = awaitPointerEvent()
                    val held = e.changes.filter { it.pressed }
                    if (held.isEmpty()) break
                    if (held.size > 1) {
                        if (!pinched) { pinched = true; if (draggable) m.scene.drag(i, 0f, 0f) }
                        val mid = e.calculateCentroid(useCurrent = false)
                        val pan = e.calculatePan()
                        if (mid != Offset.Unspecified) m.scene.transform(mid.x, mid.y, pan.x, pan.y, e.calculateZoom())
                        m.wake.trySend(Unit); frame++
                    } else if (!pinched) {
                        val p = held.first()
                        at = p.position
                        val d = at - down.position
                        if (d.getDistance() > viewConfiguration.touchSlop) moved = true
                        if (moved && draggable) { m.scene.drag(i, d.x, d.y); frame++ }
                        else if (moved && m.scene.zoom > 1f && p.positionChanged()) { val q = p.position - p.previousPosition; m.scene.transform(0f, 0f, q.x, q.y, 1f); frame++ }
                    }
                    e.changes.forEach { if (it.positionChanged()) it.consume() }
                }
                when {
                    pinched -> { m.scene.settleZoom(); frame++ }
                    moved && draggable -> m.drop(i, m.scene.hit(at.x, at.y, ignore = i))
                    !moved && press == Press.ALREADY_PICKED -> m.unpick()
                    !moved && press == Press.BLOCKED -> m.refuse(i)
                }
            }
        },
    ) {
        frame // read here, so a new frame redraws without recomposing
        drawIntoCanvas { m.scene.draw(it.nativeCanvas) }
    }
    if (screenReaderOn()) SpokenTiles(m)
}

@Composable
private fun screenReaderOn(): Boolean {
    val manager = LocalContext.current.getSystemService(AccessibilityManager::class.java)
    var on by remember { mutableStateOf(manager.isTouchExplorationEnabled) }
    DisposableEffect(manager) {
        val l = AccessibilityManager.TouchExplorationStateChangeListener { on = it }
        manager.addTouchExplorationStateChangeListener(l)
        onDispose { manager.removeTouchExplorationStateChangeListener(l) }
    }
    return on
}

/** Invisible buttons over the tiles, so TalkBack can read and play the board. */
@Composable
private fun SpokenTiles(m: AppModel) {
    val g = m.game ?: return
    val px = with(LocalDensity.current) { m.scene.tileW.toDp() }
    g.slots.indices.filter { it !in g.removed && !m.isCovered(it) }.sortedWith(compareBy({ g.slots[it].y }, { g.slots[it].x })).forEach { i ->
        val (x, y) = m.scene.tileCentre(i)
        val state = if (i == m.selected) ", picked" else if (m.isFree(i)) "" else ", locked"
        val crystal = if (i in g.crystals) ", crystal" else ""
        Box(
            Modifier.offset { IntOffset((x - m.scene.tileW / 2).roundToInt(), (y - m.scene.tileW * .65f).roundToInt()) }.size(px, px * 1.3f).semantics {
                contentDescription = Faces.name(g.faces[i]) + crystal + state
                onClick { if (m.press(i) == Press.BLOCKED) m.refuse(i); true }
            },
        )
    }
}

// ---- bars -----------------------------------------------------------------------------------

@Composable
private fun BoxScope.TallBars(m: AppModel) {
    Column(Modifier.align(Alignment.TopCenter).safeDrawingPadding().widthIn(max = 720.dp).fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.width(88.dp)) { IconButton(Ico.PAUSE, "Pause") { m.paused = true } }
            Title(m, Modifier.weight(1f))
            Box(Modifier.width(88.dp), Alignment.CenterEnd) { GemCounter(m) }
        }
        ChainBar(m, Modifier.align(Alignment.CenterHorizontally).padding(top = 2.dp))
    }
    Column(Modifier.align(Alignment.BottomCenter).safeDrawingPadding().widthIn(max = 560.dp).fillMaxWidth().padding(bottom = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        NoticeLine(m)
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp), Arrangement.spacedBy(8.dp)) { Tools(m, Modifier.weight(1f)) }
    }
}

@Composable
private fun BoxScope.WideBars(m: AppModel) {
    Column(Modifier.align(Alignment.CenterStart).safeDrawingPadding().fillMaxHeight().width(92.dp).padding(vertical = 4.dp), Arrangement.SpaceBetween, Alignment.CenterHorizontally) {
        IconButton(Ico.PAUSE, "Pause") { m.paused = true }
        Column(horizontalAlignment = Alignment.CenterHorizontally) { Title(m, Modifier); Spacer(Modifier.height(8.dp)); ChainBar(m, Modifier) }
        GemCounter(m)
    }
    Column(Modifier.align(Alignment.CenterEnd).safeDrawingPadding().fillMaxHeight().width(92.dp), Arrangement.spacedBy(8.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) { Tools(m, Modifier.width(84.dp)) }
    Box(Modifier.align(Alignment.BottomCenter).safeDrawingPadding().widthIn(max = 520.dp)) { NoticeLine(m) }
}

@Composable
private fun Title(m: AppModel, modifier: Modifier) {
    val g = m.game
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(g?.let(::boardTitle) ?: "", style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center, maxLines = 2)
        if (g != null) {
            var shown by remember { mutableLongStateOf(m.elapsed) }
            if (m.settings.showTimer) LaunchedEffect(Unit) { while (isActive) { shown = m.elapsed; delay(250) } }
            val parts = buildList {
                if (m.settings.showScore) add(g.score.grouped())
                if (m.settings.showTimer) add(clock(shown))
                if (m.settings.showMoves && !g.won) add(plural(m.movesLeft, "match", "matches"))
            }
            if (parts.isNotEmpty()) Text(parts.joinToString("  ·  "), color = soft, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun GemCounter(m: AppModel) {
    val bump = remember { Animatable(1f) }
    LaunchedEffect(m.shownGems) { if (m.shownGems > 0) { bump.snapTo(1.28f); bump.animateTo(1f, spring(.45f, 500f)) } }
    Row(
        Modifier.padding(end = 10.dp).semantics(mergeDescendants = true) { contentDescription = plural(m.shownGems, "gem") + " on this board" },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        GemIcon(Gem.DIAMOND, 26.dp, Modifier.onGloballyPositioned { val r = it.boundsInRoot(); m.scene.gemTargetX = r.center.x; m.scene.gemTargetY = r.center.y }.graphicsLayer { scaleX = bump.value; scaleY = bump.value })
        Text("${m.shownGems}", Modifier.padding(start = 6.dp), style = MaterialTheme.typography.titleMedium)
    }
}

/** The chain: its length, and a line that shortens as its time runs out. */
@Composable
private fun ChainBar(m: AppModel, modifier: Modifier) {
    var left by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(m.game?.combo, m.game?.history?.size) {
        left = m.chainLeft()
        while (isActive && left > 0f) { delay(50); left = m.chainLeft() }
    }
    val n = m.game?.combo ?: 0
    Box(modifier.height(38.dp), Alignment.Center) {
        AnimatedVisibility(n >= 2 && left > 0f && m.game?.won == false, enter = fadeIn(tween(120)), exit = fadeOut(tween(300))) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Chain $n", color = accent, style = MaterialTheme.typography.labelLarge, maxLines = 1)
                val on = accent
                val off = line
                Canvas(Modifier.padding(top = 3.dp).width(84.dp).height(4.dp)) {
                    drawRoundRect(off, cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height / 2))
                    drawRoundRect(on, size = Size(size.width * left, size.height), cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height / 2))
                }
            }
        }
    }
}

@Composable
private fun Tools(m: AppModel, modifier: Modifier) {
    val playing = m.game?.won == false && !m.dealing
    Tool(Ico.UNDO, "Undo", modifier, playing && m.game?.history?.isNotEmpty() == true) { m.undo() }
    Tool(Ico.HINT, "Hint", modifier, playing && m.movesLeft > 0) { m.hint() }
    Tool(Ico.SHUFFLE, "Shuffle", modifier, playing, strong = m.notice == Notice.NO_MOVES) { m.shuffle() }
}

@Composable
private fun Tool(i: Ico, label: String, modifier: Modifier, enabled: Boolean, strong: Boolean = false, onClick: () -> Unit) {
    val colour = if (strong) Color(LocalScheme.current.onAccent) else if (enabled) ink else soft.copy(alpha = .4f)
    Column(
        modifier.clip(RoundedCornerShape(10.dp)).background(if (strong) accent else panel).clickable(enabled, role = Role.Button, onClick = onClick).heightIn(min = 64.dp).padding(vertical = 8.dp),
        Arrangement.Center, Alignment.CenterHorizontally,
    ) {
        Icon(i, 26.dp, colour)
        Text(label, Modifier.padding(top = 2.dp), color = colour, style = MaterialTheme.typography.labelMedium)
    }
}

@Composable
private fun NoticeLine(m: AppModel) {
    val text = when (m.notice) {
        Notice.NONE -> return
        Notice.NO_MOVES -> if (m.settings.autoShuffle) "No matches left. Shuffling…" else "No matches left. Shuffle, or undo a few moves."
        Notice.DEAD_END, Notice.HINT_HOPELESS -> "This board can't be cleared from here. Undo a few moves or shuffle."
        Notice.LEARN_MATCH -> "Tap two tiles that match. The glowing pair is a good start."
        Notice.LEARN_LOCKED -> "Dark tiles are locked: something is on top, or both sides are taken."
        Notice.LEARN_CHAIN -> "Keep matching to build a chain. Longer chains release more gems."
    }
    Box(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 8.dp).panel(panel).padding(horizontal = 14.dp, vertical = 10.dp).semantics { liveRegion = LiveRegionMode.Polite }, Alignment.Center) {
        Text(text, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
    }
}

// ---- sheets ---------------------------------------------------------------------------------

@Composable
private fun Cover(visible: Boolean, content: @Composable () -> Unit) {
    AnimatedVisibility(visible, enter = fadeIn(tween(180)), exit = fadeOut(tween(120))) {
        Box(
            Modifier.fillMaxSize().background(Color(LocalScheme.current.shade).copy(alpha = .72f)).clickable(remember { MutableInteractionSource() }, null) {}.safeDrawingPadding().padding(20.dp),
            Alignment.Center,
        ) {
            Column(
                Modifier.animateEnterExit(enter = slideInVertically(spring(.8f, 380f)) { it / 10 }).widthIn(max = 400.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(panel).verticalScroll(rememberScrollState()).padding(22.dp),
                Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally,
            ) { content() }
        }
    }
}

@Composable
private fun PauseSheet(m: AppModel) {
    val g = m.game ?: return
    Text(boardTitle(g), style = MaterialTheme.typography.headlineSmall)
    Text("${g.difficulty.title}  ·  ${plural(g.remaining / 2, "pair")} left  ·  ${clock(m.elapsed)}", color = soft, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
    Spacer(Modifier.height(4.dp))
    MainButton("Resume") { m.paused = false }
    PlainButton("Start this board again", Modifier.fillMaxWidth()) { m.restart() }
    PlainButton("Settings", Modifier.fillMaxWidth()) { m.open(Screen.SETTINGS) }
    PlainButton("How to play", Modifier.fillMaxWidth()) { m.open(Screen.HELP) }
    PlainButton("Home", Modifier.fillMaxWidth()) { m.home() }
    Text("Your board is saved.", color = soft, style = MaterialTheme.typography.labelMedium)
}

@Composable
private fun WinSheet(m: AppModel) {
    val g = m.game ?: return
    val f = m.result ?: return
    val count = remember { Animatable(0f) }
    LaunchedEffect(f) { count.animateTo(1f, tween(900)) }
    Text(if (g.flawless) "Cleared without help" else "Board cleared", style = MaterialTheme.typography.headlineSmall)
    Text(boardTitle(g), color = soft, style = MaterialTheme.typography.bodyMedium)
    val kinds = Gem.entries.filter { (g.gems[it] ?: 0) > 0 }
    FlowRow(Modifier.padding(top = 6.dp), Arrangement.spacedBy(14.dp, Alignment.CenterHorizontally), Arrangement.spacedBy(8.dp), maxItemsInEachRow = if (kinds.size > 5) (kinds.size + 1) / 2 else 5) {
        kinds.forEach { k ->
            Column(Modifier.semantics(mergeDescendants = true) { contentDescription = "${g.gems[k]} ${k.title}" }, horizontalAlignment = Alignment.CenterHorizontally) {
                GemIcon(k, 44.dp)
                Text("${((g.gems[k] ?: 0) * count.value).roundToInt()}", style = MaterialTheme.typography.titleMedium)
            }
        }
    }
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), Arrangement.SpaceEvenly) {
        Figure(g.score.grouped(), if (f.bestScore) "Best score" else "Score", f.bestScore)
        Figure(clock(g.elapsedMs), if (f.bestTime) "Best time" else "Time", f.bestTime)
        Figure("${g.bestCombo}", "Longest chain", false)
    }
    if (f.streakGrew) m.profile.streak(m.today()).let { s -> if (s.length >= 2) Text("${s.length} days in a row", color = accent, style = MaterialTheme.typography.labelLarge) }
    f.newMilestones.take(3).forEach { Text("${it.title}: ${it.detail.lowercase()}", color = accent, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center) }
    if (f.newMilestones.size > 3) Text("and ${plural(f.newMilestones.size - 3, "more milestone")}", color = accent, style = MaterialTheme.typography.bodyMedium)
    MainButton(when (g.mode) { Mode.JOURNEY -> "Level ${m.profile.level}"; Mode.FREE -> "Deal again"; Mode.DAILY -> "Done" }) { m.next() }
    if (g.mode != Mode.DAILY) PlainButton("Home", Modifier.fillMaxWidth()) { m.home() }
}

@Composable
private fun Figure(value: String, label: String, best: Boolean) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(value, color = if (best) accent else ink, style = MaterialTheme.typography.titleMedium)
        Text(label, color = if (best) accent else soft, style = MaterialTheme.typography.labelMedium)
    }
}
