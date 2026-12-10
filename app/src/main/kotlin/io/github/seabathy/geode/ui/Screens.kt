package io.github.seabathy.geode.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import geode.core.Backdrop
import geode.core.ChainTime
import geode.core.Difficulty
import geode.core.Effects
import geode.core.FaceSet
import geode.core.Gem
import geode.core.Growth
import geode.core.Haptics
import geode.core.Layout
import geode.core.Layouts
import geode.core.Material
import geode.core.Milestone
import io.github.seabathy.geode.AppModel
import io.github.seabathy.geode.BuildConfig
import io.github.seabathy.geode.Screen
import io.github.seabathy.geode.Sound
import io.github.seabathy.geode.art.GemArt
import io.github.seabathy.geode.art.Look
import io.github.seabathy.geode.art.Palette
import io.github.seabathy.geode.art.TileArt
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter

// ---- home -----------------------------------------------------------------------------------

@Composable
fun HomeScreen(m: AppModel) {
    BoxWithConstraints(Modifier.fillMaxSize().safeDrawingPadding()) {
        val wide = maxWidth > maxHeight
        val tall = maxHeight
        if (wide) Row(Modifier.fillMaxSize().padding(horizontal = 28.dp), verticalAlignment = Alignment.CenterVertically) {
            Hero(m, Modifier.weight(1f), (tall * .55f).coerceAtMost(300.dp))
            Column(Modifier.weight(1f).widthIn(max = 460.dp).verticalScroll(rememberScrollState()).padding(vertical = 56.dp)) { Menu(m) }
        } else Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).heightIn(min = tall).padding(top = 56.dp, bottom = 12.dp), Arrangement.Center, Alignment.CenterHorizontally) {
            Hero(m, Modifier, (tall * .31f).coerceIn(140.dp, 380.dp))
            Column(Modifier.widthIn(max = 460.dp).padding(horizontal = 22.dp).padding(top = 26.dp)) { Menu(m) }
        }
        // After the scrolling column, so it cannot cover them.
        Row(Modifier.align(Alignment.TopEnd).padding(6.dp)) {
            IconButton(Ico.HELP, "How to play") { m.open(Screen.HELP) }
            IconButton(Ico.SETTINGS, "Settings") { m.open(Screen.SETTINGS) }
        }
    }
}

/** The crystal you own most of, as it stands in the cabinet. */
@Composable
private fun Hero(m: AppModel, modifier: Modifier, height: Dp) {
    val top = m.profile.gems.maxByOrNull { it.value }?.key ?: Gem.EMERALD
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Cluster(top, maxOf(3, Growth.stage(m.profile.gems[top] ?: 0)), height * 1.1f, height)
        Text("Geode", style = MaterialTheme.typography.displaySmall)
    }
}

@Composable
private fun Cluster(g: Gem, stage: Int, w: Dp, h: Dp) {
    val c = LocalScheme.current
    val d = LocalDensity.current.density
    val rock = Palette.mix(c.line, c.soft, .25f)
    val b = remember(g, stage, w, h, d, rock) { GemArt.cluster(g, stage, (w.value * d).toInt().coerceAtLeast(1), (h.value * d).toInt().coerceAtLeast(1), rock, c.line).asImageBitmap() }
    Image(b, null, Modifier.size(w, h))
}

@Composable
private fun Menu(m: AppModel) {
    val today = m.today()
    val journey = m.journeyInProgress
    MainButton("Level ${m.profile.level}", detail = if (journey != null && journey.removed.isNotEmpty()) "Continue, ${plural(journey.remaining / 2, "pair")} left" else null) { m.playJourney() }
    Spacer(Modifier.height(10.dp))
    Column(Modifier.fillMaxWidth().panel(panel).clickable(role = Role.Button) { m.open(Screen.DAILY) }.padding(horizontal = 16.dp, vertical = 13.dp)) {
        val s = m.profile.streak(today)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Ico.CALENDAR, 24.dp, accent)
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text("Daily board", style = MaterialTheme.typography.labelLarge)
                val state = if (today in m.profile.daily) "Cleared today" else if (m.dailyInProgress(today)?.removed?.isNotEmpty() == true) "In progress" else LocalDate.ofEpochDay(today).format(DateTimeFormatter.ofPattern("d MMM"))
                Text(state, color = soft, style = MaterialTheme.typography.labelMedium)
            }
            if (s.length > 0) Column(horizontalAlignment = Alignment.End) {
                Text("${s.length}", color = accent, style = MaterialTheme.typography.titleMedium)
                Text("day streak", color = soft, style = MaterialTheme.typography.labelMedium)
            }
        }
        Week(m, today)
    }
    Spacer(Modifier.height(10.dp))
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp)) {
        Cell(Ico.BOARDS, "Boards", Modifier.weight(1f)) { m.open(Screen.BOARDS) }
        Cell(Ico.GEM, "Gems", Modifier.weight(1f)) { m.open(Screen.GEMS) }
        Cell(Ico.RECORDS, "Records", Modifier.weight(1f)) { m.open(Screen.RECORDS) }
    }
}

@Composable
private fun Week(m: AppModel, today: Long) {
    val rested = m.profile.streak(today).rested
    Row(Modifier.fillMaxWidth().padding(top = 12.dp).semantics(mergeDescendants = true) { contentDescription = "Played on ${(today - 6..today).count { it in m.profile.days }} of the last 7 days" }, Arrangement.SpaceBetween) {
        for (d in today - 6..today) Column(horizontalAlignment = Alignment.CenterHorizontally) {
            DayDot(d in m.profile.days, d in rested, d == today, 26.dp)
            Text(LocalDate.ofEpochDay(d).format(DateTimeFormatter.ofPattern("EEEEE")), Modifier.padding(top = 3.dp), color = if (d == today) ink else soft, style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun DayDot(played: Boolean, rested: Boolean, today: Boolean, size: Dp) {
    Box(Modifier.size(size).clip(CircleShape).background(if (played) accent else Color.Transparent).border(2.dp, if (played || today) accent else line, CircleShape), Alignment.Center) {
        if (played) Icon(Ico.CHECK, size * .62f, Color(LocalScheme.current.onAccent))
        else if (rested) Box(Modifier.size(size * .3f, 2.5.dp).background(soft))
    }
}

@Composable
private fun Cell(i: Ico, label: String, modifier: Modifier, onClick: () -> Unit) {
    Column(modifier.panel(panel).clickable(role = Role.Button, onClick = onClick).heightIn(min = 78.dp).padding(8.dp), Arrangement.Center, Alignment.CenterHorizontally) {
        Icon(i, 26.dp, accent)
        Text(label, Modifier.padding(top = 5.dp), style = MaterialTheme.typography.bodyMedium)
    }
}

// ---- daily ----------------------------------------------------------------------------------

@Composable
fun DailyScreen(m: AppModel) {
    val today = m.today()
    val now = YearMonth.from(LocalDate.ofEpochDay(today))
    var month by remember { mutableStateOf(now) }
    var picked by remember { mutableStateOf(today) }
    val s = m.profile.streak(today)
    Page("Daily board", { m.back() }) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(Ico.BACK, "Previous month") { month = month.minusMonths(1) }
            Text(month.format(DateTimeFormatter.ofPattern("MMMM yyyy")), Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
            IconButton(Ico.NEXT, "Next month", enabled = month < now) { month = month.plusMonths(1) }
        }
        val first = java.time.temporal.WeekFields.of(java.util.Locale.getDefault()).firstDayOfWeek
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
            for (i in 0L..6L) Text(first.plus(i).getDisplayName(java.time.format.TextStyle.NARROW, java.util.Locale.getDefault()), Modifier.weight(1f), color = soft, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
        }
        val lead = Math.floorMod(month.atDay(1).dayOfWeek.value - first.value, 7)
        for (row in 0..5) Row(Modifier.fillMaxWidth()) {
            for (col in 0..6) {
                val n = row * 7 + col - lead + 1
                if (n !in 1..month.lengthOfMonth()) { if (row * 7 < lead + month.lengthOfMonth()) Spacer(Modifier.weight(1f).aspectRatio(1.05f)) else Spacer(Modifier.weight(1f)); continue }
                val day = month.atDay(n).toEpochDay()
                val done = m.profile.daily[day]
                val open = day <= today
                Box(
                    Modifier.weight(1f).aspectRatio(1.05f).padding(2.dp).clip(RoundedCornerShape(8.dp)).background(if (done != null) line else Color.Transparent)
                        .border(2.dp, if (day == picked) accent else Color.Transparent, RoundedCornerShape(8.dp)).clickable(open) { picked = day }
                        .semantics(mergeDescendants = true) { contentDescription = dayName(day) + if (done != null) ", cleared" else "" },
                    Alignment.Center,
                ) {
                    if (done != null) GemIcon(if (done.flawless) Gem.DIAMOND else Gem.entries[Math.floorMod(day, 7L).toInt()], 30.dp)
                    else Text("$n", color = if (open) ink else soft.copy(alpha = .4f), style = MaterialTheme.typography.bodyLarge)
                }
            }
        }
        val r = m.profile.daily[picked]
        Spacer(Modifier.height(10.dp))
        Text(dayName(picked), style = MaterialTheme.typography.titleMedium)
        Text(if (r == null) "Not cleared yet" else "Cleared in ${clock(r.timeMs)}, score ${r.score.grouped()}" + if (r.flawless) ", without help" else "", color = soft, style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(10.dp))
        MainButton(if (m.dailyInProgress(picked)?.removed?.isNotEmpty() == true) "Continue" else if (r != null) "Play again" else "Play") { m.playDaily(picked) }
        Heading("Days in a row")
        Text(
            (if (s.length == 0) "Clear any board today to start." else "${plural(s.length, "day")}. Your longest is ${s.longest}.") +
                " Every seventh day earns a rest day, used by itself if you miss one" + (if (s.restDays > 0) "; you have ${s.restDays} saved." else "."),
            color = soft, style = MaterialTheme.typography.bodyMedium,
        )
    }
}

// ---- boards ---------------------------------------------------------------------------------

@Composable
fun BoardsScreen(m: AppModel) {
    var difficulty by remember { mutableStateOf(Difficulty.BALANCED) }
    Page("Boards", { m.back() }) {
        m.freeInProgress?.let { g -> MainButton("Continue ${g.layoutTitle}", detail = "${plural(g.remaining / 2, "pair")} left") { m.resumeFree() }; Spacer(Modifier.height(8.dp)) }
        Choice("", Difficulty.entries, difficulty, { it.title }) { difficulty = it }
        BoxWithConstraints {
            val cols = if (maxWidth > 560.dp) 4 else if (maxWidth > 300.dp) 3 else 2
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Layouts.all.chunked(cols).forEach { row ->
                    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
                        row.forEach { l ->
                            Column(Modifier.weight(1f).panel(panel).clickable(role = Role.Button) { m.playFree(l, difficulty) }.padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                Shape(l, Modifier.fillMaxWidth().height(96.dp))
                                Text(l.title, Modifier.padding(top = 6.dp), style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                                val b = m.profile.best[l.id]
                                Text(if (b == null) "${l.size} tiles" else "Best ${clock(b.timeMs)}", color = soft, style = MaterialTheme.typography.labelMedium, maxLines = 1)
                            }
                        }
                        repeat(cols - row.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun Shape(l: Layout, modifier: Modifier) {
    val stone = Palette.stone(Material.IVORY, false)
    val low = Color(stone.backDeep)
    val high = Color(stone.face)
    Canvas(modifier) {
        val cols = (l.slots.maxOf { it.x } + 2) / 2f
        val rows = (l.slots.maxOf { it.y } + 2) / 2f
        val w = minOf(size.width / cols, size.height / (rows * 1.3f + .3f), 15.dp.toPx())
        val ox = (size.width - cols * w) / 2
        val oy = (size.height - rows * w * 1.3f) / 2
        val top = l.slots.maxOf { it.z }.coerceAtLeast(1)
        l.slots.forEach { s ->
            val at = Offset(ox + s.x / 2f * w - s.z * w * .05f, oy + s.y / 2f * w * 1.3f - s.z * w * .13f)
            val box = Size(w * .92f, w * 1.3f * .92f)
            drawRoundRect(low, at + Offset(0f, w * .12f), box, CornerRadius(w * .14f))
            drawRoundRect(lerp(low, high, .5f + .5f * s.z / top), at, box, CornerRadius(w * .14f))
        }
    }
}

// ---- gems -----------------------------------------------------------------------------------

@Composable
fun GemsScreen(m: AppModel) {
    Page("Gems", { m.back() }) {
        Text("Every match releases gems, and each kind grows its own crystal. Gems are only for collecting: there is nothing to buy.", color = soft, style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(12.dp))
        BoxWithConstraints {
            val cols = if (maxWidth > 560.dp) 4 else 2
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Gem.entries.chunked(cols).forEach { row ->
                    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
                        row.forEach { g ->
                            val n = m.profile.gems[g] ?: 0
                            Column(Modifier.weight(1f).panel(panel).padding(10.dp).semantics(mergeDescendants = true) {}, horizontalAlignment = Alignment.CenterHorizontally) {
                                Cluster(g, Growth.stage(n), 130.dp, 116.dp)
                                Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    GemIcon(g, 22.dp)
                                    Text(n.grouped(), Modifier.padding(start = 6.dp), style = MaterialTheme.typography.titleMedium)
                                }
                                Text(g.title, style = MaterialTheme.typography.bodyMedium)
                                Text(Growth.next(n)?.let { "Grows at ${it.grouped()}" } ?: "Fully grown", color = soft, style = MaterialTheme.typography.labelMedium)
                            }
                        }
                    }
                }
            }
        }
        Heading("Where they come from")
        Text("Dots hold sapphires, bamboo emeralds, characters rubies, winds amethysts, dragons citrines, flowers rose quartz and seasons aquamarines. Shimmering tiles with a small stone in the corner hold diamonds.", color = soft, style = MaterialTheme.typography.bodyMedium)
    }
}

// ---- records --------------------------------------------------------------------------------

@Composable
fun RecordsScreen(m: AppModel) {
    val p = m.profile
    val today = m.today()
    val s = p.streak(today)
    Page("Records", { m.back() }) {
        val rows = listOf(
            "Boards cleared" to p.boardsCleared.grouped(), "Cleared without help" to p.flawless.grouped(), "Pairs matched" to p.pairs.grouped(), "Gems collected" to p.gemCount.grouped(),
            "Longest chain" to p.bestCombo.grouped(), "Best score" to p.bestScore.grouped(), "Days in a row" to "${s.length}", "Most days in a row" to "${s.longest}",
            "Time played" to (p.playMs / 60000).let { if (it >= 60) "${it / 60} h ${it % 60} min" else "$it min" },
        )
        rows.forEach { (a, b) ->
            Row(Modifier.fillMaxWidth().padding(vertical = 9.dp).semantics(mergeDescendants = true) {}) {
                Text(a, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                Text(b, style = MaterialTheme.typography.labelLarge)
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(line.copy(alpha = .6f)))
        }
        Heading("Milestones, ${Milestone.entries.count { it.name in p.milestones || it.reached(p, today) }} of ${Milestone.entries.size}")
        Milestone.entries.forEach { k ->
            val done = k.name in p.milestones || k.reached(p, today)
            val v = k.value(p, today).coerceAtMost(k.goal)
            Row(Modifier.fillMaxWidth().padding(vertical = 7.dp).semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically) {
                DayDot(done, false, false, 30.dp)
                Column(Modifier.weight(1f).padding(start = 14.dp)) {
                    Text(k.title, style = MaterialTheme.typography.labelLarge)
                    Text(k.detail, color = soft, style = MaterialTheme.typography.bodyMedium)
                }
                if (!done) Text("${v.grouped()} / ${k.goal.grouped()}", color = soft, style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}

// ---- settings -------------------------------------------------------------------------------

@Composable
private fun Toggle(label: String, detail: String?, on: Boolean, change: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().toggleable(on, role = Role.Switch, onValueChange = change).padding(vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f).padding(end = 12.dp)) {
            Text(label, style = MaterialTheme.typography.bodyLarge)
            if (detail != null) Text(detail, color = soft, style = MaterialTheme.typography.labelMedium)
        }
        Switch(on, null, colors = SwitchDefaults.colors(uncheckedThumbColor = soft, uncheckedTrackColor = panel, uncheckedBorderColor = soft))
    }
}

@Composable
private fun Level(label: String, value: Float, range: ClosedFloatingPointRange<Float>, text: String, onDone: () -> Unit = {}, change: (Float) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
        Row { Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge); Text(text, color = soft, style = MaterialTheme.typography.bodyMedium) }
        Slider(value, change, Modifier.semantics { contentDescription = label }, valueRange = range, onValueChangeFinished = onDone)
    }
}

@Composable
private fun TileStrip(m: AppModel) {
    val s = m.settings
    val context = LocalContext.current
    val w = 46 * LocalDensity.current.density
    val tiles = remember(s.faces, s.material, s.strongColours, s.cornerLabels, w) {
        val art = TileArt(context, Look(s.faces, s.material, s.strongColours, s.cornerLabels), w)
        listOf(4, 9, 14, 20, 27, 31, 32, 34, 39).map { art.tile(it, it == 14).asImageBitmap() }
    }
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(vertical = 8.dp), Arrangement.spacedBy(1.dp)) { tiles.forEach { Image(it, null) } }
}

@Composable
fun SettingsScreen(m: AppModel) {
    val s = m.settings
    val context = LocalContext.current
    var message by remember { mutableStateOf<String?>(null) }
    var erase by remember { mutableStateOf(false) }
    var restore by remember { mutableStateOf<String?>(null) }
    val save = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) message = if (runCatching { checkNotNull(context.contentResolver.openOutputStream(uri, "wt")).use { it.write(m.exportText().encodeToByteArray()) } }.isSuccess) "Progress saved." else "That file could not be written."
    }
    val load = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) runCatching { checkNotNull(context.contentResolver.openInputStream(uri)).use { it.readBytes().decodeToString() } }.onSuccess { restore = it }.onFailure { message = "That file could not be read." }
    }
    Page("Settings", { m.back() }) {
        Heading("Tiles and colours")
        TileStrip(m)
        Choice("Faces", FaceSet.entries, s.faces, { it.title }) { v -> m.change { it.copy(faces = v) } }
        Choice("Tiles", Material.entries, s.material, { it.title }) { v -> m.change { it.copy(material = v) } }
        Choice("Background", Backdrop.entries, s.backdrop, { it.title }) { v -> m.change { it.copy(backdrop = v) } }
        Toggle("Corner labels", "A small number or letter on every tile", s.cornerLabels) { v -> m.change { it.copy(cornerLabels = v) } }
        Toggle("Colour-blind colours", "Orange, blue and black instead of red, blue and green", s.strongColours) { v -> m.change { it.copy(strongColours = v) } }

        Heading("Sound and feel")
        Level("Sounds", s.sound, 0f..1f, if (s.sound == 0f) "Off" else "${(s.sound * 100).toInt()}%", { m.sound.play(Sound.Fx.DIAMOND) }) { v -> m.change { it.copy(sound = v) } }
        Level("Music", s.music, 0f..1f, if (s.music == 0f) "Off" else "${(s.music * 100).toInt()}%") { v -> m.change { it.copy(music = v) } }
        Choice("Vibration", Haptics.entries, s.haptics, { it.title }) { v -> m.change { it.copy(haptics = v) }; m.buzz.big() }
        Choice("Crystal effects", Effects.entries, s.effects, { it.title }) { v -> m.change { it.copy(effects = v) } }
        Choice("Animation speed", listOf(.75f, 1f, 1.5f), s.speed, { if (it < 1) "Slow" else if (it > 1) "Fast" else "Normal" }) { v -> m.change { it.copy(speed = v) } }

        Heading("Play")
        Choice("Time to keep a chain going", ChainTime.entries, s.chain, { it.title }) { v -> m.change { it.copy(chain = v) } }
        Toggle("Darken locked tiles", null, s.dimBlocked) { v -> m.change { it.copy(dimBlocked = v) } }
        Toggle("Show partners", "Pick a tile and its free matches light up", s.showPartners) { v -> m.change { it.copy(showPartners = v) } }
        Toggle("Warn about dead ends", "Says so as soon as a board can't be cleared any more", s.warnDeadEnd) { v -> m.change { it.copy(warnDeadEnd = v) } }
        Toggle("Shuffle by itself", "When no matches are left", s.autoShuffle) { v -> m.change { it.copy(autoShuffle = v) } }

        Heading("On screen")
        Toggle("Score", null, s.showScore) { v -> m.change { it.copy(showScore = v) } }
        Toggle("Clock", null, s.showTimer) { v -> m.change { it.copy(showTimer = v) } }
        Toggle("Number of open matches", null, s.showMoves) { v -> m.change { it.copy(showMoves = v) } }
        Toggle("Keep the screen on while playing", null, s.keepAwake) { v -> m.change { it.copy(keepAwake = v) } }

        Heading("Your progress")
        Text("Everything is kept on this device. Save a copy to move it to another one.", color = soft, style = MaterialTheme.typography.bodyMedium)
        Row(Modifier.fillMaxWidth().padding(top = 10.dp), Arrangement.spacedBy(8.dp)) {
            PlainButton("Save a copy", Modifier.weight(1f)) { runCatching { save.launch("geode-progress.json") }.onFailure { message = "No app here can save files." } }
            PlainButton("Load a copy", Modifier.weight(1f)) { runCatching { load.launch(arrayOf("application/json", "text/*", "application/octet-stream")) }.onFailure { message = "No app here can open files." } }
        }
        Spacer(Modifier.height(8.dp))
        PlainButton("Erase progress", Modifier.fillMaxWidth()) { erase = true }

        Heading("About")
        Text(
            "Geode ${BuildConfig.VERSION_NAME}. Free software under the GNU GPL, version 3. No ads, no purchases, no accounts, no tracking, and no internet permission.\n\n" +
                "Tile characters: Noto Serif TC. Text: Figtree. Both under the SIL Open Font License. Artwork and sounds were made for Geode.",
            color = soft, style = MaterialTheme.typography.bodyMedium,
        )
    }
    message?.let { Ask(it, "OK", null, { message = null }) { message = null } }
    if (erase) Ask("Erase all levels, gems and records? Settings stay as they are. This can't be undone.", "Erase", "Cancel", { erase = false }) { m.home(); m.eraseProgress() }
    restore?.let { t -> Ask("Replace the progress on this device with the copy?", "Replace", "Cancel", { restore = null }) { restore = null; m.home(); if (m.importText(t)) m.open(Screen.SETTINGS) else { m.open(Screen.SETTINGS); message = "That file is not a Geode copy. Nothing was changed." } } }
}

@Composable
private fun Ask(text: String, yes: String, no: String?, dismiss: () -> Unit, act: () -> Unit) {
    AlertDialog(
        dismiss, { TextButton(act) { Text(yes, style = MaterialTheme.typography.labelLarge) } },
        dismissButton = no?.let { { TextButton(dismiss) { Text(it, style = MaterialTheme.typography.labelLarge) } } },
        text = { Text(text, color = ink, style = MaterialTheme.typography.bodyLarge) }, shape = RoundedCornerShape(14.dp),
    )
}

// ---- help -----------------------------------------------------------------------------------

@Composable
fun HelpScreen(m: AppModel) {
    val s = m.settings
    val context = LocalContext.current
    val w = 54 * LocalDensity.current.density
    val art = remember(s, w) { TileArt(context, Look(s.faces, s.material, s.strongColours, s.cornerLabels), w) }
    @Composable fun tiles(vararg t: Int, crystal: Boolean = false) = Row(Modifier.padding(vertical = 6.dp), Arrangement.spacedBy(2.dp)) { t.forEach { f -> Image(remember(art, f) { art.tile(f, crystal).asImageBitmap() }, null) } }
    @Composable fun say(t: String) = Text(t, color = soft, style = MaterialTheme.typography.bodyLarge)
    Page("How to play", { m.back() }) {
        Heading("Clear the board")
        tiles(4, 4)
        say("Tap two tiles with the same face, or drag one onto the other. Clear every tile to finish.")
        Heading("Free tiles")
        say("A tile is free when nothing lies on it and its left or right side is open. Locked tiles are darker; tap one and the tiles holding it will shake.")
        Heading("Flowers and seasons")
        tiles(34, 35, 36, 37)
        say("Any flower matches any other flower: look for the round pink frame.")
        tiles(38, 39, 40, 41)
        say("Any season matches any other season: look for the square teal frame.")
        Heading("Gems and chains")
        tiles(20, crystal = true)
        say("Each match cracks open a gem. Match again before the line under “Chain” runs out and the chain grows: 3, 7 and 12 in a row each add one more gem to every match. Shimmering tiles hold a diamond as well.")
        Heading("Help is free")
        say("Every board can be cleared. Undo, Hint and Shuffle never run out. Hint and Shuffle end the chain, and a board cleared without any help is marked as such.")
        Heading("Getting closer")
        say("Pinch to zoom in on large boards and drag to move around. Turning the phone sideways suits the Turtle.")
    }
}
