package com.shayn.agent

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Bundle
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityEvent
import kotlinx.coroutines.*
import java.util.Locale

class ShaynAccessibilityService: AccessibilityService() {
    companion object { @Volatile var instance: ShaynAccessibilityService? = null }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private fun controlEnabled(): Boolean = getSharedPreferences("shayn_device_control", MODE_PRIVATE).getBoolean("enabled", false)

    override fun onServiceConnected() { super.onServiceConnected(); instance = this }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}

    override fun onInterrupt() {}

    fun findText(text: String): AccessibilityNodeInfo? {
        if (!controlEnabled()) return null
        return rootInActiveWindow?.findAccessibilityNodeInfosByText(text)?.firstOrNull()
    }

    fun clickText(text: String): Boolean { if (!controlEnabled()) return false; 
        val node = findText(text) ?: return false
        return clickNode(node)
    }

    fun clickNode(node: AccessibilityNodeInfo?): Boolean { if (!controlEnabled()) return false; 
        if (node == null) return false
        if (node.isClickable) return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        var parent = node.parent
        while (parent != null) {
            if (parent.isClickable) return parent.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            parent = parent.parent
        }
        return false
    }

    fun setText(text: String, value: String): Boolean { if (!controlEnabled()) return false; 
        val node = findText(text) ?: return false
        return setNodeText(node, value)
    }

    fun setNodeText(node: AccessibilityNodeInfo?, value: String): Boolean { if (!controlEnabled()) return false; 
        if (node == null) return false
        val args = Bundle()
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value)
        return node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun clickAny(labels: List<String>): Boolean { if (!controlEnabled()) return false; 
        for (label in labels) if (clickText(label)) return true
        return false
    }

    fun typeIntoFirstEditable(value: String): Boolean { if (!controlEnabled()) return false; 
        val root = rootInActiveWindow ?: return false
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        while (queue.isNotEmpty()) {
            val node = queue.removeFirst()
            if (node.isEditable || node.className?.toString()?.contains("EditText", true) == true) {
                if (setNodeText(node, value)) return true
            }
            for (i in 0 until node.childCount) node.getChild(i)?.let { queue.add(it) }
        }
        return false
    }

    fun performSwipeUp(): Boolean { if (!controlEnabled()) return false; 
        val path = Path().apply { moveTo(540f, 1600f); lineTo(540f, 500f) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 450))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    fun performTap(x: Float, y: Float): Boolean { if (!controlEnabled()) return false; 
        val path = Path().apply { moveTo(x, y); lineTo(x, y) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 100))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    fun requestSnappRide(origin: String, destination: String): Boolean { if (!controlEnabled()) return false; 
        val app = packageManager.getLaunchIntentForPackage("cab.snapp") ?: return false
        app.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(app)
        scope.launch {
            if (!controlEnabled()) return@launch
            delay(1800)
            if (!controlEnabled()) return@launch
            typeIntoFirstEditable(origin)
            delay(600)
            if (!controlEnabled()) return@launch
            typeIntoFirstEditable(destination)
            delay(600)
            if (!controlEnabled()) return@launch
            clickAny(listOf("ادامه", "تأیید", "ثبت", "انتخاب مقصد", "مقصد"))
        }
        return true
    }

    fun sendTelegramMessage(contact: String, message: String): Boolean {
        if (!controlEnabled()) return false
        scope.launch {
            try {
                delay(1800)
                if (!controlEnabled()) return@launch
                clickAny(listOf("Search", "جستجو", "Search chats", "جستجوی گفتگوها"))
                delay(500)
                if (!controlEnabled()) return@launch
                typeIntoFirstEditable(contact)
                delay(1200)
                if (!controlEnabled()) return@launch
                clickAny(listOf(contact, "نمایش همه نتایج", "Show all results"))
                delay(1000)
                if (!controlEnabled()) return@launch
                typeIntoFirstEditable(message)
                delay(500)
                if (!controlEnabled()) return@launch
                clickAny(listOf("Send", "ارسال", "فرستادن"))
            } catch (_: Exception) {}
        }
        return true
    }

    override fun onDestroy() { scope.cancel(); instance = null; super.onDestroy() }
}
