package com.shayn.agent

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
 private lateinit var webView: WebView

 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
   setShowWhenLocked(true)
   setTurnScreenOn(true)
  } else {
   window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
  }
  window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

  webView = WebView(this)
  webView.settings.javaScriptEnabled = true
  webView.settings.domStorageEnabled = true
  webView.settings.setGeolocationEnabled(true)
  webView.settings.useWideViewPort = true
  webView.settings.loadWithOverviewMode = false
  webView.settings.builtInZoomControls = false
  webView.settings.displayZoomControls = false
  webView.settings.textZoom = 100
  webView.settings.allowFileAccess = false
  webView.settings.allowContentAccess = true
  webView.webViewClient = object : WebViewClient() {
   override fun onPageFinished(view: WebView?, url: String?) {
    super.onPageFinished(view, url)
    if (url?.contains("cache-reset=1") != true) {
     webView.postDelayed({ resetWebCacheAndReload() }, 150)
    } else {
     deliverWakeCommand()
    }
   }
  }
  webView.webChromeClient = object : WebChromeClient() {
   override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
        checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
     callback.invoke(origin, true, false)
    } else {
     pendingGeoOrigin = origin
     pendingGeoCallback = callback
     requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), LOCATION_REQUEST)
    }
   }
  }
  webView.addJavascriptInterface(ShaynNativeBridge(this), "ShaynAndroid")
  setContentView(webView)

  if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
      checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
   requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), LOCATION_REQUEST)
  }

  webView.settings.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
  webView.clearCache(true)
  webView.clearHistory()
  webView.loadUrl("https://ismayelgafgaz1370-hub.github.io/shayn/?platform=android&v=2&cache-reset=1")
  if (intent?.getBooleanExtra("shayn_wake", false) == true) {
   window.addFlags(WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD)
   if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
    getSystemService(android.app.KeyguardManager::class.java)?.requestDismissKeyguard(this, null)
   }
  }
 }

 private fun resetWebCacheAndReload() {
  webView.evaluateJavascript("""
   (async function(){
    try {
     if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) await reg.unregister();
     }
     if (window.caches) {
      const keys = await caches.keys();
      for (const key of keys) await caches.delete(key);
     }
     if (window.localStorage) localStorage.removeItem("shayn-cache-reset");
    } catch (e) {}
   })();
  """.trimIndent(), null)
  webView.postDelayed({
   webView.settings.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
   webView.loadUrl("https://ismayelgafgaz1370-hub.github.io/shayn/?platform=android&v=2&cache-reset=1&ts=" + System.currentTimeMillis())
  }, 350)
 }

 private fun deliverWakeCommand() {
  val command = intent?.getStringExtra("shayn_wake_command") ?: return
  val km = getSystemService(android.app.KeyguardManager::class.java)
  if (km?.isDeviceLocked == true) {
   if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) km.requestDismissKeyguard(this, null)
   return
  }
  val escaped = org.json.JSONObject.quote(command)
  webView.postDelayed({
   webView.evaluateJavascript("(function(){var c=$escaped; if(window.shaynReceiveWakeCommand && !window.__shaynWakeDelivered){window.__shaynWakeDelivered=true; window.shaynReceiveWakeCommand(c);}})();", null)
  }, 900)
 }

 override fun onNewIntent(newIntent: Intent) {
  super.onNewIntent(newIntent)
  setIntent(newIntent)
  if (newIntent.getBooleanExtra("shayn_wake", false)) {
   window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
   if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
    getSystemService(android.app.KeyguardManager::class.java)?.requestDismissKeyguard(this, null)
   }
   window.decorView.postDelayed({ deliverWakeCommand() }, 500)
  }
 }

 override fun onResume() {
  super.onResume()
  val km = getSystemService(android.app.KeyguardManager::class.java)
  if (intent?.getBooleanExtra("shayn_wake", false) == true && km?.isDeviceLocked == false) {
   val command = intent?.getStringExtra("shayn_wake_command")
   if (!command.isNullOrBlank()) deliverWakeCommand()
  }
 }

 override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
  super.onRequestPermissionsResult(requestCode, permissions, grantResults)
  if (requestCode == LOCATION_REQUEST) {
   val granted = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
   pendingGeoCallback?.invoke(pendingGeoOrigin ?: "", granted, false)
   pendingGeoCallback = null
   pendingGeoOrigin = null
  }
  if (requestCode == WAKE_VOICE_REQUEST) {
   val granted = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
   val prefs = getSharedPreferences("shayn_device_control", MODE_PRIVATE)
   if (granted && prefs.getBoolean("wake_on_voice", false)) {
    try { startForegroundService(Intent(this, ShaynWakeVoiceService::class.java)) } catch (_: Exception) {}
   } else {
    prefs.edit().putBoolean("wake_on_voice", false).apply()
   }
  }
 }

 companion object {
  private const val LOCATION_REQUEST = 701
  private const val WAKE_VOICE_REQUEST = 702
  private var pendingGeoOrigin: String? = null
  private var pendingGeoCallback: GeolocationPermissions.Callback? = null
 }
}
