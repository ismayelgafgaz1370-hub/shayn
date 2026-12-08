package com.shayn.agent

import android.app.Activity
import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.speech.tts.TextToSpeech
import java.util.Locale

class ShaynNativeBridge(private val context: Context) : TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = TextToSpeech(context.applicationContext, this)
    private var ttsReady = false
    private var pendingSpeech: String? = null

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            val result = tts?.setLanguage(Locale("fa", "IR"))
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.language = Locale.getDefault()
            }
            tts?.setSpeechRate(0.92f)
            pendingSpeech?.let {
                speakNow(it)
                pendingSpeech = null
            }
        }
    }

    private fun speakNow(text: String) {
        try {
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "shayn-" + System.currentTimeMillis())
        } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun isTtsReady(): Boolean = ttsReady

    @JavascriptInterface
    fun speak(text: String): Boolean {
        val value = text.trim()
        if (value.isEmpty()) return true
        if (!ttsReady) {
            pendingSpeech = value
            return true
        }
        speakNow(value)
        return true
    }

    @JavascriptInterface
    fun stopSpeaking(): Boolean {
        return try {
            tts?.stop()
            true
        } catch (_: Exception) { false }
    }

    private val prefs = context.getSharedPreferences("shayn_device_control", Context.MODE_PRIVATE)

    private fun enabled(): Boolean = prefs.getBoolean("enabled", false)

    @JavascriptInterface
    fun isDeviceControlEnabled(): Boolean = enabled()

    @JavascriptInterface
    fun setDeviceControlEnabled(value: Boolean): Boolean {
        prefs.edit().putBoolean("enabled", value).apply()
        return value
    }

    @JavascriptInterface
    fun isWakeOnVoiceEnabled(): Boolean = prefs.getBoolean("wake_on_voice", false)

    @JavascriptInterface
    fun setWakeOnVoiceEnabled(value: Boolean): Boolean {
        prefs.edit().putBoolean("wake_on_voice", value).apply()
        if (value) {
            if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                val activity = context as? Activity ?: return false
                prefs.edit().putBoolean("wake_on_voice", true).apply()
                activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 702)
                return true
            }
            try {
                val serviceIntent = Intent(context, ShaynWakeVoiceService::class.java)
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent)
                } else {
                    context.startService(serviceIntent)
                }
            } catch (_: SecurityException) {
                prefs.edit().putBoolean("wake_on_voice", false).apply()
                return false
            } catch (_: IllegalStateException) {
                prefs.edit().putBoolean("wake_on_voice", false).apply()
                return false
            } catch (_: Exception) {
                prefs.edit().putBoolean("wake_on_voice", false).apply()
                return false
            }
        } else {
            try {
                context.stopService(Intent(context, ShaynWakeVoiceService::class.java))
            } catch (_: Exception) {}
        }
        return value
    }

    @JavascriptInterface
    fun requestWakeOnVoicePermission(): Boolean {
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) return true
        val activity = context as? Activity ?: return false
        activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 702)
        return false
    }

    @JavascriptInterface
    fun openAccessibilitySettings() {
        context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }

    @JavascriptInterface
    fun isAccessibilityEnabled(): Boolean = ShaynAccessibilityService.instance != null

    @JavascriptInterface
    fun startSnappRide(request: String): Boolean {
        if (!enabled()) return false
        val parts = request.split("|||", limit = 2)
        val origin = parts.getOrNull(0)?.trim().orEmpty()
        val destination = parts.getOrNull(1)?.trim().orEmpty()
        val packageName = "cab.snapp"
        val label = "اسنپ"
        if (!ShaynPermissionManager.request(context, packageName, label, "کنترل رابط کاربری")) return false
        return ShaynAccessibilityService.instance?.requestSnappRide(origin, destination)
            ?: run {
                val i = context.packageManager.getLaunchIntentForPackage(packageName) ?: return false
                context.startActivity(i)
                true
            }
    }

    @JavascriptInterface
    fun openApp(packageName: String): Boolean {
        if (!enabled()) return false
        val pm = context.packageManager
        val info = try { pm.getApplicationInfo(packageName, 0) } catch (_: Exception) { return false }
        val label = pm.getApplicationLabel(info).toString()
        if (!ShaynPermissionManager.request(context, packageName, label, "باز کردن برنامه")) return false
        val i = pm.getLaunchIntentForPackage(packageName) ?: return false
        context.startActivity(i)
        return true
    }

    @JavascriptInterface
    fun requestAppPermission(packageName: String, action: String): Boolean {
        if (!enabled()) return false
        val pm = context.packageManager
        val info = try { pm.getApplicationInfo(packageName, 0) } catch (_: Exception) { return false }
        return ShaynPermissionManager.request(
            context,
            packageName,
            pm.getApplicationLabel(info).toString(),
            action
        )
    }

    @JavascriptInterface
    fun revokeAppPermission(packageName: String, action: String) {
        ShaynPermissionManager.revoke(context, packageName, action)
    }

    @JavascriptInterface
    fun openUrl(url: String): Boolean {
        if (!enabled()) return false
        return try {
            context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)))
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun installedAppsJson(): String {
        val pm = context.packageManager
        return pm.getInstalledApplications(0).joinToString(prefix = "[", postfix = "]") { app ->
            "{\"package\":\"" + app.packageName + "\",\"label\":\"" + pm.getApplicationLabel(app) + "\"}"
        }
    }
}
