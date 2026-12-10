package io.github.seabathy.geode

import android.media.AudioManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import io.github.seabathy.geode.ui.BoardsScreen
import io.github.seabathy.geode.ui.DailyScreen
import io.github.seabathy.geode.ui.GameScreen
import io.github.seabathy.geode.ui.GemsScreen
import io.github.seabathy.geode.ui.GeodeTheme
import io.github.seabathy.geode.ui.HelpScreen
import io.github.seabathy.geode.ui.HomeScreen
import io.github.seabathy.geode.ui.RecordsScreen
import io.github.seabathy.geode.ui.SettingsScreen

class MainActivity : ComponentActivity() {
    val model: AppModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        volumeControlStream = AudioManager.STREAM_MUSIC
        setContent {
            val c = model.scheme(isSystemInDarkTheme())
            LaunchedEffect(c.light) {
                val bar = if (c.light) SystemBarStyle.light(0, 0) else SystemBarStyle.dark(0)
                enableEdgeToEdge(bar, bar)
            }
            GeodeTheme(c) { App(model) }
        }
    }

    override fun onResume() { super.onResume(); model.inFront = true; model.sound.setActive(true) }

    override fun onPause() {
        super.onPause()
        model.inFront = false
        model.keepTime()
        model.sound.setActive(false)
    }
}

@Composable
fun App(m: AppModel) {
    BackHandler(m.stack.size > 1) {
        if (m.screen == Screen.GAME && m.paused) m.paused = false else m.back()
    }
    AnimatedContent(m.screen, transitionSpec = { fadeIn(tween(180)) togetherWith fadeOut(tween(120)) }, label = "screen") { s ->
        when (s) {
            Screen.HOME -> HomeScreen(m)
            Screen.GAME -> GameScreen(m)
            Screen.DAILY -> DailyScreen(m)
            Screen.BOARDS -> BoardsScreen(m)
            Screen.GEMS -> GemsScreen(m)
            Screen.RECORDS -> RecordsScreen(m)
            Screen.SETTINGS -> SettingsScreen(m)
            Screen.HELP -> HelpScreen(m)
        }
    }
}
