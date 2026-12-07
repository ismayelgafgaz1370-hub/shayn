package com.shayn.agent

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

class ShaynWakeVoiceService : Service() {
    private var recognizer: SpeechRecognizer? = null
    private var waitingForCommand = false
    private var restartPending = false

    override fun onCreate() {
        super.onCreate()
        createChannel()
        val openIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val pending = PendingIntent.getActivity(this, 1001, openIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("شاین")
            .setContentText("بیدارباش صوتی فعال است")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setContentIntent(pending)
            .build()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(1001, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(1001, notification)
        }
        startRecognizer()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val channel = NotificationChannel(CHANNEL_ID, "بیدارباش صوتی شاین", NotificationManager.IMPORTANCE_LOW)
            channel.description = "شنیدن عبارت بیدارباش برای باز کردن شاین"
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
        }
    }

    private fun startRecognizer() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) return
        recognizer?.destroy()
        recognizer = SpeechRecognizer.createSpeechRecognizer(this)
        recognizer?.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: android.os.Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onPartialResults(partialResults: android.os.Bundle?) {}
            override fun onEvent(eventType: Int, params: android.os.Bundle?) {}
            override fun onResults(results: android.os.Bundle?) {
                restartPending = false
                val values = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
                val text = values.firstOrNull().orEmpty().trim()
                handleSpeech(text)
            }
            override fun onError(error: Int) {
                restartPending = false
                restartRecognizerSoon()
            }
        })
        listen()
    }

    private fun listen() {
        if (recognizer == null || restartPending) return
        restartPending = true
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "fa-IR")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
        }
        try {
            recognizer?.startListening(intent)
        } catch (_: Exception) {
            restartPending = false
            restartRecognizerSoon()
        }
    }

    private fun restartRecognizerSoon() {
        if (!isWakeEnabled()) return
        android.os.Handler(mainLooper).postDelayed({
            restartPending = false
            listen()
        }, 700)
    }

    private fun handleSpeech(raw: String) {
        val text = normalize(raw)
        val wake = text.contains("شاین") || text.contains("شاین بیدار")
        if (!waitingForCommand) {
            if (wake) {
                waitingForCommand = true
                wakeScreenAndOpen()
            }
            restartPending = false
            listen()
            return
        }

        if (text.isNotBlank() && !wake) {
            waitingForCommand = false
            val intent = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                putExtra("shayn_wake", true)
                putExtra("shayn_wake_command", raw)
            }
            try { startActivity(intent) } catch (_: Exception) {}
        } else {
            restartPending = false
            listen()
        }
    }

    private fun wakeScreenAndOpen() {
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        val lock = pm.newWakeLock(
            PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
            "shayn:wake"
        )
        lock.acquire(5000L)
        lock.release()

        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            putExtra("shayn_wake", true)
        }
        try { startActivity(intent) } catch (_: Exception) {}
    }

    private fun isWakeEnabled(): Boolean =
        getSharedPreferences("shayn_device_control", MODE_PRIVATE).getBoolean("wake_on_voice", false)

    private fun normalize(value: String): String =
        value.lowercase(Locale("fa", "IR"))
            .replace('ي', 'ی')
            .replace('ك', 'ک')
            .replace(Regex("\\s+"), " ")
            .trim()

    override fun onDestroy() {
        recognizer?.destroy()
        recognizer = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL_ID = "shayn_wake_voice"
    }
}
