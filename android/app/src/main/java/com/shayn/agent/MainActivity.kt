package com.shayn.agent
import android.os.Bundle
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
class MainActivity: AppCompatActivity() {
 override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState);val w=WebView(this);w.settings.javaScriptEnabled=true;w.settings.domStorageEnabled=true;w.webViewClient=WebViewClient();w.addJavascriptInterface(ShaynNativeBridge(this),"ShaynAndroid");setContentView(w);w.loadUrl("https://ismayelgafgaz1370-hub.github.io/shayn/")}
}