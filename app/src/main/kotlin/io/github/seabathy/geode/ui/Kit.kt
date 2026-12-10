package io.github.seabathy.geode.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import geode.core.Gem
import io.github.seabathy.geode.R
import io.github.seabathy.geode.art.GemArt
import io.github.seabathy.geode.art.Scheme

val LocalScheme = staticCompositionLocalOf<Scheme> { error("No colours") }
val ink @Composable get() = Color(LocalScheme.current.text)
val soft @Composable get() = Color(LocalScheme.current.soft)
val accent @Composable get() = Color(LocalScheme.current.accent)
val panel @Composable get() = Color(LocalScheme.current.panel)
val line @Composable get() = Color(LocalScheme.current.line)

private val figtree = FontFamily(Font(R.font.figtree_medium, FontWeight.Medium), Font(R.font.figtree_bold, FontWeight.Bold))
private fun style(size: Int, lineHeight: Int, w: FontWeight = FontWeight.Medium) = TextStyle(fontFamily = figtree, fontSize = size.sp, lineHeight = lineHeight.sp, fontWeight = w)
private val type = Typography(
    displaySmall = style(38, 44, FontWeight.Bold), headlineSmall = style(24, 30, FontWeight.Bold), titleMedium = style(19, 25, FontWeight.Bold),
    bodyLarge = style(17, 24), bodyMedium = style(15, 21), labelLarge = style(17, 22, FontWeight.Bold), labelMedium = style(14, 18),
)

@Composable
fun GeodeTheme(c: Scheme, content: @Composable () -> Unit) {
    val base = if (c.light) lightColorScheme() else darkColorScheme()
    val colours = base.copy(
        primary = Color(c.accent), onPrimary = Color(c.onAccent), surface = Color(c.panel), onSurface = Color(c.text), background = Color(c.bottom),
        onBackground = Color(c.text), outline = Color(c.line), onSurfaceVariant = Color(c.soft), surfaceVariant = Color(c.line), secondaryContainer = Color(c.line),
        surfaceContainerHighest = Color(c.line), surfaceContainerHigh = Color(c.panel),
    )
    MaterialTheme(colorScheme = colours, typography = type) {
        CompositionLocalProvider(LocalScheme provides c, LocalContentColor provides Color(c.text)) {
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(c.top), Color(c.bottom))))) { content() }
        }
    }
}

/** Line icons on a 24 grid. */
enum class Ico(val d: String) {
    BACK("M15 5 L8 12 L15 19"),
    NEXT("M9 5 L16 12 L9 19"),
    SETTINGS("M4 7 H13 M17 7 H20 M4 17 H7 M11 17 H20 M15 4.8 A2.2 2.2 0 1 0 15 9.2 A2.2 2.2 0 1 0 15 4.8 M9 14.8 A2.2 2.2 0 1 0 9 19.2 A2.2 2.2 0 1 0 9 14.8"),
    PAUSE("M8.5 5.5 V18.5 M15.5 5.5 V18.5"),
    UNDO("M8.5 5 L4.5 9 L8.5 13 M4.5 9 H14 A5 5 0 0 1 14 19 H9"),
    HINT("M9 17.5 H15 M10 20.5 H14 M9 17.5 C9 14.8 6.2 13.6 6.2 9.6 A5.8 5.8 0 0 1 17.8 9.6 C17.8 13.6 15 14.8 15 17.5"),
    SHUFFLE("M4 7 H7.5 C12.5 7 11.5 17 16.5 17 H20 M17.5 14.2 L20.3 17 L17.5 19.8 M4 17 H7.5 C9.3 17 10.3 15.8 11 14.3 M13 9.7 C13.7 8.2 14.7 7 16.5 7 H20 M17.5 4.2 L20.3 7 L17.5 9.8"),
    CALENDAR("M5 6.5 H19 V19.5 H5 Z M5 10.5 H19 M8.8 4 V7.5 M15.2 4 V7.5"),
    BOARDS("M5 4.5 H10 V11 H5 Z M14 4.5 H19 V11 H14 Z M5 14 H10 V20.5 H5 Z M14 14 H19 V20.5 H14 Z"),
    GEM("M7.5 5 H16.5 L20.5 10 L12 20 L3.5 10 Z M3.5 10 H20.5 M9.5 10 L12 20 L14.5 10"),
    RECORDS("M5 20 V13 M12 20 V5 M19 20 V9.5"),
    HELP("M9 9.2 A3.1 3.1 0 1 1 13.6 12 C12.4 12.8 12 13.4 12 14.8 M12 18.6 V18.7"),
    CHECK("M5 12.5 L10 17.5 L19 7.5"),
}

@Composable
fun Icon(i: Ico, size: Dp = 24.dp, colour: Color = LocalContentColor.current, modifier: Modifier = Modifier) {
    val path = remember(i) { PathParser().parsePathString(i.d).toPath() }
    Canvas(modifier.size(size)) {
        scale(this.size.width / 24f, androidx.compose.ui.geometry.Offset.Zero) {
            drawPath(path, colour, style = Stroke(2f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

@Composable
fun GemIcon(g: Gem, size: Dp, modifier: Modifier = Modifier) {
    Canvas(modifier.size(size)) { drawIntoCanvas { GemArt.draw(it.nativeCanvas, g, this.size.width / 2, this.size.height / 2, this.size.width * .46f) } }
}

@Composable
fun IconButton(i: Ico, label: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    Box(modifier.size(52.dp).clip(RoundedCornerShape(10.dp)).clickable(enabled, role = Role.Button, onClick = onClick).semantics { contentDescription = label }, Alignment.Center) {
        Icon(i, 26.dp, if (enabled) ink else soft.copy(alpha = .35f))
    }
}

@Composable
fun MainButton(text: String, modifier: Modifier = Modifier, detail: String? = null, onClick: () -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(accent).clickable(role = Role.Button, onClick = onClick).heightIn(min = 56.dp).padding(horizontal = 18.dp, vertical = 10.dp),
        Arrangement.Center, Alignment.CenterHorizontally,
    ) {
        val on = Color(LocalScheme.current.onAccent)
        Text(text, color = on, style = MaterialTheme.typography.labelLarge.copy(fontSize = 19.sp))
        if (detail != null) Text(detail, color = on.copy(alpha = .78f), style = MaterialTheme.typography.labelMedium)
    }
}

@Composable
fun PlainButton(text: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Box(
        modifier.clip(RoundedCornerShape(10.dp)).border(1.5.dp, line, RoundedCornerShape(10.dp)).clickable(role = Role.Button, onClick = onClick).heightIn(min = 50.dp).padding(horizontal = 16.dp, vertical = 10.dp),
        Alignment.Center,
    ) { Text(text, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center) }
}

fun Modifier.panel(colour: Color) = clip(RoundedCornerShape(10.dp)).background(colour)

/** A titled, scrolling page. Text stays in a readable column on tablets. */
@Composable
fun Page(title: String, onBack: () -> Unit, action: @Composable RowScope.() -> Unit = {}, body: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().safeDrawingPadding(), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.widthIn(max = 720.dp).fillMaxWidth().padding(horizontal = 6.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(Ico.BACK, "Back", onClick = onBack)
            Text(title, Modifier.weight(1f).padding(start = 4.dp).semantics { heading() }, style = MaterialTheme.typography.headlineSmall)
            action()
        }
        Column(Modifier.widthIn(max = 720.dp).fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp).padding(bottom = 28.dp)) { body() }
    }
}

@Composable
fun Heading(text: String) {
    Text(text, Modifier.padding(top = 22.dp, bottom = 8.dp).semantics { heading() }, color = accent, style = MaterialTheme.typography.labelLarge)
}

/** One choice out of a few, as a row of equal cells. */
@Composable
fun <T> Choice(label: String, options: List<T>, current: T, name: (T) -> String, onPick: (T) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(vertical = 7.dp)) {
        if (label.isNotEmpty()) Text(label, Modifier.padding(bottom = 6.dp), style = MaterialTheme.typography.bodyLarge)
        val perRow = if (options.size > 4) (options.size + 1) / 2 else options.size
        options.chunked(perRow).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 6.dp), Arrangement.spacedBy(6.dp)) {
                row.forEach { o ->
                    val on = o == current
                    Box(
                        Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).background(if (on) accent else panel)
                            .clickable(role = Role.RadioButton) { onPick(o) }.semantics { this[androidx.compose.ui.semantics.SemanticsProperties.Selected] = on }.heightIn(min = 46.dp).padding(horizontal = 4.dp, vertical = 8.dp),
                        Alignment.Center,
                    ) { Text(name(o), color = if (on) Color(LocalScheme.current.onAccent) else ink, style = MaterialTheme.typography.bodyMedium, maxLines = 1) }
                }
                repeat(perRow - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

fun clock(ms: Long): String { val s = ms / 1000; return if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60) }
fun Int.grouped(): String = "%,d".format(this)
fun plural(n: Int, one: String, many: String = one + "s") = "${n.grouped()} ${if (n == 1) one else many}"
