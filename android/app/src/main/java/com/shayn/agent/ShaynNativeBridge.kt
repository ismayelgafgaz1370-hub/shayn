package com.shayn.agent

import android.app.Activity
import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.speech.SpeechRecognizer
import android.speech.RecognizerIntent
import android.speech.RecognitionListener
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.os.Bundle
import android.media.AudioAttributes
import java.util.Locale

class ShaynNativeBridge(private val context: Context, private val webView: WebView) {
    private var nativeRecognizer: SpeechRecognizer? = null
    private var nativeTts: TextToSpeech? = null
    @Volatile private var nativeTtsReady = false
    @Volatile private var nativeTtsLanguage = "unknown"
    @Volatile private var nativeTtsEngine = ""

    init {
        nativeTts = TextToSpeech(context) { status ->
            var languageStatus = TextToSpeech.LANG_NOT_SUPPORTED
            if (status == TextToSpeech.SUCCESS) {
                languageStatus = nativeTts?.setLanguage(Locale("fa", "IR")) ?: TextToSpeech.LANG_NOT_SUPPORTED
                if (languageStatus == TextToSpeech.LANG_MISSING_DATA || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
                    languageStatus = nativeTts?.setLanguage(Locale("fa")) ?: TextToSpeech.LANG_NOT_SUPPORTED
                }
            }
            nativeTtsReady = status == TextToSpeech.SUCCESS && languageStatus >= TextToSpeech.LANG_AVAILABLE
            nativeTtsLanguage = if (nativeTtsReady) "fa-IR" else "unavailable"
            nativeTtsEngine = nativeTts?.defaultEngine ?: ""
            if (nativeTtsReady) {
                nativeTts?.setSpeechRate(0.82f)
                nativeTts?.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            }
            dispatchJs("window.__shaynNativeTtsAvailability && window.__shaynNativeTtsAvailability($nativeTtsReady);")
            dispatchJs("window.__shaynNativeTtsStatus && window.__shaynNativeTtsStatus(${org.json.JSONObject.quote(nativeTtsEngine)}, ${org.json.JSONObject.quote(nativeTtsLanguage)}, $nativeTtsReady);")
        }
        nativeTts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) { dispatchTts(utteranceId, "start") }
            override fun onDone(utteranceId: String?) { dispatchTts(utteranceId, "done") }
            override fun onRangeStart(utteranceId: String?, start: Int, end: Int, frame: Int) {
                if (utteranceId.isNullOrBlank()) return
                dispatchJs("window.__shaynNativeTtsRange && window.__shaynNativeTtsRange(${org.json.JSONObject.quote(utteranceId)}, $start, $end);")
            }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) { dispatchTts(utteranceId, "error") }
            override fun onError(utteranceId: String?, errorCode: Int) { dispatchTts(utteranceId, "error") }
        })
    }

    private fun dispatchJs(script: String) {
        (context as? Activity)?.runOnUiThread { webView.evaluateJavascript(script, null) }
    }

    private fun dispatchTts(id: String?, event: String) {
        if (id.isNullOrBlank()) return
        dispatchJs("window.__shaynNativeTtsEvent && window.__shaynNativeTtsEvent(${org.json.JSONObject.quote(id)}, ${org.json.JSONObject.quote(event)});")
    }

    @JavascriptInterface
    fun ttsStatusJson(): String {
        val o = org.json.JSONObject()
        o.put("ready", nativeTtsReady)
        o.put("language", nativeTtsLanguage)
        o.put("engine", nativeTtsEngine)
        return o.toString()
    }

    @JavascriptInterface
    fun speakText(text: String, requestId: String): Boolean {
        if (text.isBlank() || requestId.isBlank() || !nativeTtsReady) return false
        (context as? Activity)?.runOnUiThread {
            try {
                if (nativeTts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, requestId) == TextToSpeech.ERROR) dispatchTts(requestId, "error")
            } catch (_: Exception) { dispatchTts(requestId, "error") }
        }
        return true
    }

    @JavascriptInterface
    fun stopTextToSpeech() {
        (context as? Activity)?.runOnUiThread { try { nativeTts?.stop() } catch (_: Exception) {} }
    }

    @JavascriptInterface
    fun startSpeechRecognition(sessionId: String): Boolean {
        if (sessionId.isBlank()) return false
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            (context as? Activity)?.runOnUiThread {
                (context as? Activity)?.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 704)
            }
            return true
        }
        if (!SpeechRecognizer.isRecognitionAvailable(context)) return false
        (context as? Activity)?.runOnUiThread {
            try {
                nativeRecognizer?.destroy()
                nativeRecognizer = SpeechRecognizer.createSpeechRecognizer(context)
                nativeRecognizer?.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {
                        dispatchJs("window.__shaynNativeSpeechStarted && window.__shaynNativeSpeechStarted(${org.json.JSONObject.quote(sessionId)});")
                    }
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {}
                    override fun onError(error: Int) {
                        dispatchJs("window.__shaynNativeSpeechResult && window.__shaynNativeSpeechResult(${org.json.JSONObject.quote(sessionId)}, '', true, ${org.json.JSONObject.quote(error.toString())});")
                        dispatchJs("window.__shaynNativeSpeechEnded && window.__shaynNativeSpeechEnded(${org.json.JSONObject.quote(sessionId)});")
                    }
                    override fun onResults(results: Bundle?) {
                        val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                        dispatchJs("window.__shaynNativeSpeechResult && window.__shaynNativeSpeechResult(${org.json.JSONObject.quote(sessionId)}, ${org.json.JSONObject.quote(text)}, true, '');")
                        dispatchJs("window.__shaynNativeSpeechEnded && window.__shaynNativeSpeechEnded(${org.json.JSONObject.quote(sessionId)});")
                    }
                    override fun onPartialResults(partialResults: Bundle?) {
                        val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                        if (text.isNotBlank()) dispatchJs("window.__shaynNativeSpeechResult && window.__shaynNativeSpeechResult(${org.json.JSONObject.quote(sessionId)}, ${org.json.JSONObject.quote(text)}, false, '');")
                    }
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "fa-IR")
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                    putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false)
                }
                nativeRecognizer?.startListening(intent)
            } catch (error: Exception) {
                dispatchJs("window.__shaynNativeSpeechResult && window.__shaynNativeSpeechResult(${org.json.JSONObject.quote(sessionId)}, '', true, ${org.json.JSONObject.quote(error.message ?: "recognition_failed")});")
                dispatchJs("window.__shaynNativeSpeechEnded && window.__shaynNativeSpeechEnded(${org.json.JSONObject.quote(sessionId)});")
            }
        }
        return true
    }

    @JavascriptInterface
    fun stopSpeechRecognition() {
        (context as? Activity)?.runOnUiThread {
            try { nativeRecognizer?.cancel(); nativeRecognizer?.destroy() } catch (_: Exception) {}
            nativeRecognizer = null
        }
    }


    @JavascriptInterface
    fun requestContactsAndSmsPermissions(): Boolean {
        val activity = context as? Activity ?: return false
        val needed = arrayOf(Manifest.permission.READ_CONTACTS, Manifest.permission.SEND_SMS)
            .filter { context.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (needed.isEmpty()) return true
        activity.runOnUiThread { activity.requestPermissions(needed.toTypedArray(), 706) }
        return false
    }

    @JavascriptInterface
    fun hasContactsPermission(): Boolean =
        context.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED

    @JavascriptInterface
    fun hasSmsPermission(): Boolean =
        context.checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED

    @JavascriptInterface
    fun findContactsJson(query: String): String {
        if (!hasContactsPermission() || query.isBlank()) return "[]"
        val safe = query.trim()
        val output = org.json.JSONArray()
        val resolver = context.contentResolver
        val cursor = resolver.query(
            android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER),
            android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?",
            arrayOf("%" + safe.replace("%", "\\%") + "%"),
            android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " COLLATE LOCALIZED ASC"
        )
        cursor?.use {
            while (it.moveToNext() && output.length() < 30) {
                val item = org.json.JSONObject()
                item.put("name", it.getString(0) ?: "")
                item.put("phone", it.getString(1) ?: "")
                output.put(item)
            }
        }
        return output.toString()
    }

    @JavascriptInterface
    fun scheduleSms(phone: String, message: String, triggerAtMillis: Long): Boolean {
        if (!hasSmsPermission() || phone.isBlank() || message.isBlank() || triggerAtMillis <= System.currentTimeMillis()) return false
        return try {
            val intent = Intent(context, ShaynScheduledActionReceiver::class.java).apply {
                action = ShaynScheduledActionReceiver.ACTION_SMS
                putExtra("phone", phone)
                putExtra("message", message)
            }
            val requestId = (phone + triggerAtMillis.toString()).hashCode()
            val pending = android.app.PendingIntent.getBroadcast(
                context, requestId, intent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
            )
            val alarm = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
            if (android.os.Build.VERSION.SDK_INT >= 23) alarm.setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, triggerAtMillis, pending)
            else alarm.set(android.app.AlarmManager.RTC_WAKEUP, triggerAtMillis, pending)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun scheduleCallReminder(phone: String, contactName: String, triggerAtMillis: Long): Boolean {
        if (phone.isBlank() || triggerAtMillis <= System.currentTimeMillis()) return false
        return try {
            val intent = Intent(context, ShaynScheduledActionReceiver::class.java).apply {
                action = ShaynScheduledActionReceiver.ACTION_CALL
                putExtra("phone", phone)
                putExtra("contactName", contactName)
            }
            val requestId = (phone + "call" + triggerAtMillis.toString()).hashCode()
            val pending = android.app.PendingIntent.getBroadcast(
                context, requestId, intent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
            )
            val alarm = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
            if (android.os.Build.VERSION.SDK_INT >= 23) alarm.setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, triggerAtMillis, pending)
            else alarm.set(android.app.AlarmManager.RTC_WAKEUP, triggerAtMillis, pending)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun requestDeviceCommunicationPermissions(): Boolean {
        val activity = context as? Activity ?: return false
        val permissions = arrayOf(
            Manifest.permission.READ_CONTACTS,
            Manifest.permission.READ_SMS,
            Manifest.permission.SEND_SMS,
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.CALL_PHONE
        ).filter { context.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (permissions.isEmpty()) return true
        activity.runOnUiThread { activity.requestPermissions(permissions.toTypedArray(), 707) }
        return false
    }

    @JavascriptInterface
    fun hasDeviceCommunicationPermissions(): String {
        val result = org.json.JSONObject()
        result.put("contacts", hasContactsPermission())
        result.put("readSms", context.checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED)
        result.put("sendSms", hasSmsPermission())
        result.put("callLog", context.checkSelfPermission(Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED)
        result.put("call", context.checkSelfPermission(Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED)
        result.put("accessibility", ShaynAccessibilityService.instance != null)
        result.put("deviceControl", enabled())
        return result.toString()
    }

    @JavascriptInterface
    fun findSmsJson(query: String): String {
        if (context.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) return "[]"
        val output = org.json.JSONArray()
        val safe = query.trim()
        val cursor = context.contentResolver.query(
            android.net.Uri.parse("content://sms/inbox"),
            arrayOf("address", "body", "date", "read"),
            if (safe.isBlank()) null else "(address LIKE ? OR body LIKE ?)",
            if (safe.isBlank()) null else arrayOf("%$safe%", "%$safe%"),
            "date DESC"
        )
        cursor?.use {
            while (it.moveToNext() && output.length() < 50) {
                val item = org.json.JSONObject()
                item.put("address", it.getString(0) ?: "")
                item.put("body", it.getString(1) ?: "")
                item.put("date", it.getLong(2))
                item.put("read", it.getInt(3) != 0)
                output.put(item)
            }
        }
        return output.toString()
    }

    @JavascriptInterface
    fun readCallLogJson(limit: Int): String {
        if (context.checkSelfPermission(Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return "[]"
        val output = org.json.JSONArray()
        val safeLimit = limit.coerceIn(1, 100)
        val cursor = context.contentResolver.query(
            android.provider.CallLog.Calls.CONTENT_URI,
            arrayOf(
                android.provider.CallLog.Calls.CACHED_NAME,
                android.provider.CallLog.Calls.NUMBER,
                android.provider.CallLog.Calls.TYPE,
                android.provider.CallLog.Calls.DATE,
                android.provider.CallLog.Calls.DURATION
            ),
            null, null, android.provider.CallLog.Calls.DATE + " DESC"
        )
        cursor?.use {
            while (it.moveToNext() && output.length() < safeLimit) {
                val item = org.json.JSONObject()
                item.put("name", it.getString(0) ?: "")
                item.put("number", it.getString(1) ?: "")
                item.put("type", it.getInt(2))
                item.put("date", it.getLong(3))
                item.put("duration", it.getLong(4))
                output.put(item)
            }
        }
        return output.toString()
    }

    @JavascriptInterface
    fun sendSms(phone: String, message: String): Boolean {
        if (!enabled() || phone.isBlank() || message.isBlank() || !hasSmsPermission()) return false
        return try {
            android.telephony.SmsManager.getDefault().sendTextMessage(phone.trim(), null, message, null, null)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun makePhoneCall(phone: String): Boolean {
        if (!enabled() || phone.isBlank() || context.checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) return false
        return try {
            val intent = Intent(Intent.ACTION_CALL, android.net.Uri.parse("tel:" + android.net.Uri.encode(phone.trim())))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun openTelegramAndSend(contact: String, message: String): Boolean {
        if (!enabled() || contact.isBlank() || message.isBlank()) return false
        val service = ShaynAccessibilityService.instance ?: return false
        val packageName = "org.telegram.messenger"
        return try {
            val launch = context.packageManager.getLaunchIntentForPackage(packageName) ?: return false
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launch)
            service.sendTelegramMessage(contact.trim(), message)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun requestAllDevicePermissions(): Boolean {
        val activity = context as? Activity ?: return false
        val permissions = mutableListOf<String>()
        val candidates = arrayOf(
            Manifest.permission.READ_CONTACTS,
            Manifest.permission.READ_SMS,
            Manifest.permission.SEND_SMS,
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.CALL_PHONE,
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.ANSWER_PHONE_CALLS,
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CAMERA,
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        )
        for (permission in candidates) {
            if (android.os.Build.VERSION.SDK_INT >= 26 || permission != Manifest.permission.ANSWER_PHONE_CALLS) {
                if (context.checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) permissions.add(permission)
            }
        }
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            arrayOf(
                Manifest.permission.POST_NOTIFICATIONS,
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO
            ).forEach { if (context.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED) permissions.add(it) }
        } else if (android.os.Build.VERSION.SDK_INT >= 23) {
            if (context.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) permissions.add(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
        if (permissions.isEmpty()) return true
        activity.runOnUiThread { activity.requestPermissions(permissions.distinct().toTypedArray(), 708) }
        return false
    }

    @JavascriptInterface
    fun openNotificationAccessSettings() {
        try {
            context.startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"))
        } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun isNotificationAccessEnabled(): Boolean = ShaynNotificationListenerService.instance != null

    @JavascriptInterface
    fun notificationsJson(limit: Int): String =
        ShaynNotificationListenerService.instance?.notificationsJson(limit.coerceIn(1, 100)) ?: "[]"

    @JavascriptInterface
    fun openAppNotificationSettings(packageName: String): Boolean {
        if (packageName.isBlank()) return false
        return try {
            val intent = Intent("android.settings.APP_NOTIFICATION_SETTINGS").apply {
                putExtra("android.provider.extra.APP_PACKAGE", packageName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun deviceAccessStatusJson(): String {
        val result = org.json.JSONObject()
        result.put("deviceControl", enabled())
        result.put("accessibility", ShaynAccessibilityService.instance != null)
        result.put("notifications", ShaynNotificationListenerService.instance != null)
        result.put("contacts", hasContactsPermission())
        result.put("readSms", context.checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED)
        result.put("sendSms", hasSmsPermission())
        result.put("callLog", context.checkSelfPermission(Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED)
        result.put("call", context.checkSelfPermission(Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED)
        result.put("microphone", context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
        result.put("camera", context.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
        result.put("location", context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)
        return result.toString()
    }

    @JavascriptInterface
    fun performDeviceTap(x: Float, y: Float): Boolean =
        ShaynAccessibilityService.instance?.performTap(x, y) ?: false

    @JavascriptInterface
    fun performDeviceSwipeUp(): Boolean =
        ShaynAccessibilityService.instance?.performSwipeUp() ?: false

    @JavascriptInterface
    fun typeDeviceText(value: String): Boolean =
        ShaynAccessibilityService.instance?.typeIntoFirstEditable(value) ?: false

    @JavascriptInterface
    fun clickDeviceText(label: String): Boolean =
        ShaynAccessibilityService.instance?.clickText(label) ?: false

    @JavascriptInterface
    fun clearDeviceText(label: String): Boolean =
        ShaynAccessibilityService.instance?.setText(label, "") ?: false

    fun shutdown() {
        try { nativeRecognizer?.destroy() } catch (_: Exception) {}
        nativeRecognizer = null
        try { nativeTts?.stop(); nativeTts?.shutdown() } catch (_: Exception) {}
        nativeTts = null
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
    fun openDateTimeSettings(): Boolean {
        return try {
            context.startActivity(Intent(Settings.ACTION_DATE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun openWifiSettings(): Boolean {
        return try {
            context.startActivity(Intent(Settings.ACTION_WIFI_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun openBluetoothSettings(): Boolean {
        return try {
            context.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: Exception) { false }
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
