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
 private lateinit var nativeBridge: ShaynNativeBridge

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
    deliverWakeCommand()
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
  nativeBridge = ShaynNativeBridge(this, webView)
  webView.addJavascriptInterface(nativeBridge, "ShaynAndroid")
  setContentView(webView)

  if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
      checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
   requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), LOCATION_REQUEST)
  }

  webView.loadUrl("https://ismayelgafgaz1370-hub.github.io/shayn/?platform=android")
  if (intent?.getBooleanExtra("shayn_wake", false) == true) {
   window.addFlags(WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD)
   if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
    getSystemService(android.app.KeyguardManager::class.java)?.requestDismissKeyguard(this, null)
   }
  }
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

 override fun onDestroy() {
  if (::nativeBridge.isInitialized) nativeBridge.shutdown()
  super.onDestroy()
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
  if (requestCode == 704) {
   val granted = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
   webView.evaluateJavascript("window.__shaynNativeMicPermission && window.__shaynNativeMicPermission($granted);", null)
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
