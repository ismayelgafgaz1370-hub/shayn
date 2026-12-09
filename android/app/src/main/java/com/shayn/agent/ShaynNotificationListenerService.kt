package com.shayn.agent

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class ShaynNotificationListenerService : NotificationListenerService() {
    companion object {
        @Volatile var instance: ShaynNotificationListenerService? = null
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
    }

    override fun onListenerDisconnected() {
        instance = null
        super.onListenerDisconnected()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val prefs = getSharedPreferences("shayn_device_control", MODE_PRIVATE)
        if (!prefs.getBoolean("enabled", false)) return
    }

    fun notificationsJson(limit: Int = 50): String {
        if (instance == null) return "[]"
        val output = JSONArray()
        try {
            activeNotifications.sortedByDescending { it.postTime }.take(limit.coerceIn(1, 100)).forEach { sbn ->
                val extras = sbn.notification.extras
                val item = JSONObject()
                item.put("package", sbn.packageName)
                item.put("title", extras?.getCharSequence("android.title")?.toString() ?: "")
                item.put("text", extras?.getCharSequence("android.text")?.toString() ?: "")
                item.put("time", sbn.postTime)
                output.put(item)
            }
        } catch (_: Exception) {}
        return output.toString()
    }

    override fun onDestroy() {
        instance = null
        super.onDestroy()
    }
}
