package io.github.seabathy.geode.arcade

import android.annotation.SuppressLint
import android.graphics.Color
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
import androidx.webkit.WebViewAssetLoader

/** Shows the games packed in assets/site. Nothing is ever fetched from anywhere else. */
class MainActivity : ComponentActivity() {
    private lateinit var frame: FrameLayout
    private lateinit var web: WebView
    private var chosen: ValueCallback<Array<Uri>>? = null
    private var toSave: String? = null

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
            val b = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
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
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // Android may end the page to free memory. Progress is saved after every move, so just start it again.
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
    override fun onDestroy() { super.onDestroy(); frame.removeAllViews(); web.destroy() }

    /** What a web page can't do for itself. Only the packed games can reach it. */
    private inner class Bridge {
        @JavascriptInterface fun save(text: String) = runOnUiThread { toSave = text; runCatching { create.launch("geode-progress.json") } }
        @JavascriptInterface fun keepOn(on: Boolean) = runOnUiThread { web.keepScreenOn = on }
        @JavascriptInterface fun bars(colour: String, light: Boolean) = runOnUiThread {
            val c = runCatching { Color.parseColor(colour) }.getOrNull() ?: return@runOnUiThread
            frame.setBackgroundColor(c)
            val s = if (light) SystemBarStyle.light(0, 0) else SystemBarStyle.dark(0)
            enableEdgeToEdge(s, s)
        }
    }

    private companion object { const val HOST = "appassets.androidplatform.net" }
}
