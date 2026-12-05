package com.shayn.agent

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

class MainActivity: AppCompatActivity() {
 private lateinit var webView: WebView
 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  webView = WebView(this)
  webView.settings.javaScriptEnabled = true
  webView.settings.domStorageEnabled = true
  webView.settings.setGeolocationEnabled(true)
  webView.webViewClient = WebViewClient()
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
  webView.addJavascriptInterface(ShaynNativeBridge(this),"ShaynAndroid")
  setContentView(webView)
  if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
      checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
   requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), LOCATION_REQUEST)
  }
  webView.loadUrl("https://ismayelgafgaz1370-hub.github.io/shayn/")
 }
 override fun onRequestPermissionsResult(requestCode:Int, permissions:Array<out String>, grantResults:IntArray) {
  super.onRequestPermissionsResult(requestCode, permissions, grantResults)
  if (requestCode == LOCATION_REQUEST) {
   val granted = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
   pendingGeoCallback?.invoke(pendingGeoOrigin ?: "", granted, false)
   pendingGeoCallback = null
   pendingGeoOrigin = null
  }
 }
 companion object {
  private const val LOCATION_REQUEST = 701
  private var pendingGeoOrigin: String? = null
  private var pendingGeoCallback: GeolocationPermissions.Callback? = null
 }
}