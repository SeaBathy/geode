package io.github.seabathy.geode

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import geode.core.Game
import geode.core.Haptics
import geode.core.Profile
import geode.core.Saves
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference

/** Short sounds and the optional music. Never takes audio focus, so a podcast or radio keeps playing. */
class Sound(private val context: Context) {
    enum class Fx(val res: Int) {
        SELECT(R.raw.select), DESELECT(R.raw.deselect), BLOCKED(R.raw.blocked), GEM(R.raw.gem), DIAMOND(R.raw.diamond),
        SURGE(R.raw.surge), DEAL(R.raw.deal), SHUFFLE(R.raw.shuffle), UNDO(R.raw.undo), HINT(R.raw.hint), WIN(R.raw.win),
    }

    private val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    private val pool = SoundPool.Builder().setMaxStreams(10).setAudioAttributes(attributes).build()
    private val ids = Fx.entries.associateWith { pool.load(context, it.res, 1) }
    private val chain = intArrayOf(
        R.raw.match_01, R.raw.match_02, R.raw.match_03, R.raw.match_04, R.raw.match_05, R.raw.match_06,
        R.raw.match_07, R.raw.match_08, R.raw.match_09, R.raw.match_10, R.raw.match_11, R.raw.match_12,
    ).map { pool.load(context, it, 1) }
    private var music: MediaPlayer? = null
    private var active = false
    var volume = .7f
    var musicVolume = 0f
        set(v) { field = v; refreshMusic() }

    fun play(fx: Fx, gain: Float = 1f) { if (volume > 0) pool.play(ids.getValue(fx), volume * gain, volume * gain, 1, 0, 1f) }

    /** Climbs a five-note scale with the chain, then keeps to the top few notes. */
    fun match(combo: Int) {
        if (volume <= 0) return
        val i = if (combo <= 12) combo - 1 else 9 + (combo - 1) % 3
        pool.play(chain[i.coerceIn(0, 11)], volume, volume, 2, 0, 1f)
    }

    fun setActive(on: Boolean) {
        active = on
        if (on) pool.autoResume() else pool.autoPause()
        refreshMusic()
    }

    private fun refreshMusic() {
        if (active && musicVolume > 0) {
            val m = music ?: MediaPlayer.create(context, R.raw.music)?.also { it.isLooping = true; music = it } ?: return
            m.setVolume(musicVolume * .6f, musicVolume * .6f)
            if (!m.isPlaying) m.start()
        } else music?.let { if (it.isPlaying) it.pause() }
    }

    fun release() { music?.release(); music = null; pool.release() }
}

class Buzz(context: Context) {
    private val vibrator: Vibrator? =
        if (Build.VERSION.SDK_INT >= 31) context.getSystemService(VibratorManager::class.java)?.defaultVibrator
        else @Suppress("DEPRECATION") (context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator)
    var level = Haptics.LIGHT

    /** [strength] 0 to 1. Uses the phone's own crisp clicks where it has them. */
    private fun tap(strength: Float, ms: Long, primitive: Int) {
        val v = vibrator ?: return
        if (level == Haptics.OFF || !v.hasVibrator()) return
        val s = (strength * if (level == Haptics.STRONG) 1f else .5f).coerceIn(.05f, 1f)
        val effect = if (Build.VERSION.SDK_INT >= 30 && v.areAllPrimitivesSupported(primitive)) VibrationEffect.startComposition().addPrimitive(primitive, s).compose()
        else VibrationEffect.createOneShot(ms, if (v.hasAmplitudeControl()) (s * 255).toInt().coerceIn(1, 255) else VibrationEffect.DEFAULT_AMPLITUDE)
        v.vibrate(effect)
    }

    fun select() = tap(.45f, 8, TICK)
    fun blocked() = tap(.3f, 14, TICK)
    fun match(combo: Int) = tap(.7f + minOf(combo, 10) * .03f, 18, CLICK)
    fun gem() = tap(.2f, 5, TICK)
    fun big() = tap(1f, 34, CLICK)

    private companion object {
        const val CLICK = 1 // VibrationEffect.Composition.PRIMITIVE_CLICK
        const val TICK = 7 // VibrationEffect.Composition.PRIMITIVE_TICK
    }
}

/** Two small JSON files, written in the background and swapped in whole, so a crash cannot leave half a save. */
class Store(private val dir: File) {
    private val io = Executors.newSingleThreadExecutor()
    private val games = MapSerializer(String.serializer(), Game.serializer())

    private fun read(name: String): String? = runCatching { File(dir, name).readText() }.getOrNull()

    private fun write(name: String, text: String) {
        val new = File(dir, "$name.new")
        try {
            FileOutputStream(new).use { it.write(text.encodeToByteArray()); it.fd.sync() }
            Files.move(new.toPath(), File(dir, name).toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
        } catch (e: IOException) {
            Log.w("Geode", "Could not save $name", e) // the previous save is still whole
        }
    }

    fun loadProfile(): Profile {
        val text = read("profile.json") ?: return Profile()
        return runCatching { Saves.json.decodeFromString(Profile.serializer(), text) }.getOrElse {
            // Keep the unreadable file rather than writing over someone's history.
            runCatching { File(dir, "profile.json").copyTo(File(dir, "profile-unreadable.json"), overwrite = true) }
            Profile()
        }
    }

    fun loadGames(): Map<String, Game> = read("games.json")
        ?.let { t -> runCatching { Saves.json.decodeFromString(games, t) }.getOrNull() }.orEmpty().filterValues(Saves::sane)

    // Only the newest state matters, so a burst of changes (a slider being dragged) becomes one or two writes.
    private val nextProfile = AtomicReference<Profile?>()
    private val nextGames = AtomicReference<Map<String, Game>?>()

    fun save(p: Profile) {
        if (nextProfile.getAndSet(p) == null) io.execute { nextProfile.getAndSet(null)?.let { write("profile.json", Saves.json.encodeToString(Profile.serializer(), it)) } }
    }

    fun save(g: Map<String, Game>) {
        if (nextGames.getAndSet(g) == null) io.execute { nextGames.getAndSet(null)?.let { write("games.json", Saves.json.encodeToString(games, it)) } }
    }
}
