package com.shayn.agent
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.webkit.JavascriptInterface
class ShaynNativeBridge(private val context:Context){
 @JavascriptInterface fun openAccessibilitySettings(){context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))}
 @JavascriptInterface fun isAccessibilityEnabled():Boolean=ShaynAccessibilityService.instance!=null
 @JavascriptInterface fun startSnappRide(request:String):Boolean{ val i=context.packageManager.getLaunchIntentForPackage("cab.snapp") ?: return false; context.startActivity(i); return true }
 @JavascriptInterface fun openApp(packageName:String):Boolean{val i=context.packageManager.getLaunchIntentForPackage(packageName)?:return false;context.startActivity(i);return true}
 @JavascriptInterface fun openUrl(url:String):Boolean=try{context.startActivity(Intent(Intent.ACTION_VIEW,android.net.Uri.parse(url)));true}catch(_:Exception){false}
 @JavascriptInterface fun installedAppsJson():String{val pm=context.packageManager;return pm.getInstalledApplications(0).joinToString(prefix="[",postfix="]"){a->"{\"package\":\""+a.packageName+"\",\"label\":\""+pm.getApplicationLabel(a)+"\"}" }}
}