package io.github.seabathy.geode.arcade

import android.annotation.SuppressLint
import android.content.Context
import android.net.wifi.WifiManager
import org.json.JSONArray
import org.json.JSONObject
import android.graphics.Color
import android.graphics.Rect
import android.media.AudioManager
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.doOnLayout
import androidx.webkit.WebViewAssetLoader

/** Shows the games packed in assets/site. Nothing is ever fetched from anywhere else; the only network use is
 *  play between phones on the same local network (see [Lan]). */
class MainActivity : ComponentActivity() {
    private lateinit var frame: FrameLayout
    private lateinit var web: WebView
    private var chosen: ValueCallback<Array<Uri>>? = null
    private var toSave: String? = null
    private var multicast: WifiManager.MulticastLock? = null
    /** Play between phones nearby. Its events go to the page as window.geodeLanEvent(...). */
    private val lan = Lan { e ->
        val o = JSONObject()
        when (e) {
            is Lan.Event.Join -> o.put("type", "peerJoin").put("peer", e.peer)
            is Lan.Event.Leave -> o.put("type", "peerLeave").put("peer", e.peer).put("reason", e.reason)
            is Lan.Event.Message -> o.put("type", "message").put("peer", e.peer).put("data", e.data)
            is Lan.Event.Closed -> o.put("type", "closed").put("reason", e.reason)
            is Lan.Event.Beacon -> o.put("type", "beacon").put("ip", e.ip).put("data", e.data)
            Lan.Event.Connected -> o.put("type", "connected")
            is Lan.Event.ConnectFailed -> o.put("type", "connectFailed").put("reason", e.reason)
        }
        val js = "window.geodeLanEvent&&window.geodeLanEvent($o)"
        runOnUiThread { if (::web.isInitialized) web.evaluateJavascript(js, null) }
    }

    private val open = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        chosen?.onReceiveValue(if (uri == null) null else arrayOf(uri))
        chosen = null
    }
    private val create = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val text = toSave
        toSave = null
        if (uri != null && text != null) {
            val ok = runCatching { checkNotNull(contentResolver.openOutputStream(uri, "wt")).use { it.write(text.encodeToByteArray()) } }.isSuccess
            Toast.makeText(this, if (ok) "Progress saved" else "That file could not be written", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        volumeControlStream = AudioManager.STREAM_MUSIC
        frame = FrameLayout(this)
        setContentView(frame)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, i ->
            // As if the bars were always there, so nothing moves when a swiping game hides the lower one.
            val bars = i.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.systemBars())
            val hole = i.getInsets(WindowInsetsCompat.Type.displayCutout())
            val b = androidx.core.graphics.Insets.max(bars, hole)
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) { if (web.canGoBack()) web.goBack() else finish() }
        start()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun start() {
        web = WebView(this)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.setBackgroundColor(Color.TRANSPARENT)
        web.isVerticalScrollBarEnabled = false
        web.settings.run {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true // for a save file the player picks
            setSupportZoom(false)
        }
        web.addJavascriptInterface(Bridge(), "GeodeApp")
        web.addJavascriptInterface(LanBridge(), "GeodeLan")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // Android may end the page to free memory. Progress is saved after every move, so just start it again.
                // A match between phones can't survive that: close it, so the others see this phone leave.
                lan.stopHost(); lan.disconnect("restarted"); lan.findStop()
                frame.removeView(view)
                view.destroy()
                start()
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                chosen?.onReceiveValue(null)
                chosen = callback
                return runCatching { open.launch(arrayOf("application/json", "text/*", "application/octet-stream")) }.onFailure { chosen = null }.isSuccess
            }
        }
        frame.addView(web, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        web.loadUrl("https://$HOST/site/index.html")
    }

    override fun onPause() { super.onPause(); web.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { super.onDestroy(); lan.shutdown(); releaseMulticast(); frame.removeAllViews(); web.destroy() }

    /** Gives a swiping game the edges of the screen: a cut that begins at the side must not count as "back" and close it.
     *  Android only allows that for the whole height while the lower bar is hidden; a swipe up brings the bar back. */
    private fun edges(on: Boolean) {
        val c = WindowInsetsControllerCompat(window, frame)
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (on) c.hide(WindowInsetsCompat.Type.navigationBars()) else c.show(WindowInsetsCompat.Type.navigationBars())
        frame.doOnLayout { ViewCompat.setSystemGestureExclusionRects(it, if (on) listOf(Rect(0, 0, it.width, it.height)) else emptyList()) }
    }

    private fun releaseMulticast() { runCatching { multicast?.let { if (it.isHeld) it.release() } }; multicast = null }

    /** What a web page can't do for itself. Only the packed games can reach it. */
    private inner class Bridge {
        @JavascriptInterface fun save(text: String) = runOnUiThread { toSave = text; runCatching { create.launch("geode-progress.json") } }
        @JavascriptInterface fun keepOn(on: Boolean) = runOnUiThread { web.keepScreenOn = on }
        @JavascriptInterface fun edges(on: Boolean) = runOnUiThread { this@MainActivity.edges(on) }
        @JavascriptInterface fun bars(colour: String, light: Boolean) = runOnUiThread {
            val c = runCatching { Color.parseColor(colour) }.getOrNull() ?: return@runOnUiThread
            frame.setBackgroundColor(c)
            val s = if (light) SystemBarStyle.light(0, 0) else SystemBarStyle.dark(0)
            enableEdgeToEdge(s, s)
        }
    }

    /** Play between phones on the same Wi-Fi or hotspot. */
    private inner class LanBridge {
        @JavascriptInterface fun hostStart(beacon: String): String = try {
            JSONObject().put("addresses", JSONArray(lan.hostStart(beacon))).toString()
        } catch (e: Exception) { JSONObject().put("error", e.message ?: "could not host").toString() }
        @JavascriptInterface fun hostStop() = lan.stopHost()
        @JavascriptInterface fun setBeacon(beacon: String) = lan.setBeacon(beacon)
        @JavascriptInterface fun broadcast(data: String) = lan.broadcast(data)
        @JavascriptInterface fun send(peer: Int, data: String) = lan.send(peer, data)
        @JavascriptInterface fun connect(host: String) = lan.connect(host)
        @JavascriptInterface fun disconnect() = lan.disconnect()
        @JavascriptInterface fun discoverStart() {
            // Some phones drop broadcasts unless the app holds this while listening.
            releaseMulticast()
            runCatching { (applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager)?.createMulticastLock("geode-find")?.apply { setReferenceCounted(false); acquire() } }.getOrNull()?.let { multicast = it }
            lan.findStart()
        }
        @JavascriptInterface fun discoverStop() { lan.findStop(); releaseMulticast() }
        @JavascriptInterface fun addresses(): String = JSONArray(Lan.addresses()).toString()
    }

    private companion object { const val HOST = "appassets.androidplatform.net" }
}
