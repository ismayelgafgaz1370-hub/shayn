package com.shayn.agent

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.util.Log
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import com.k2fsa.sherpa.onnx.GenerationConfig
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Shayn's dedicated offline Persian neural TTS.
 * Uses Sherpa-ONNX + Persian VITS (Piper-compatible) bundled in the APK.
 * It never calls Android TextToSpeech and never sends text to the network.
 */
object VitsTtsManager {
    private const val MODEL_DIR = "vits-piper-fa_IR-amir-medium"
    private const val MODEL = "$MODEL_DIR/fa_IR-amir-medium.onnx"
    private const val TOKENS = "$MODEL_DIR/tokens.txt"
    private const val DATA_DIR = "$MODEL_DIR/espeak-ng-data"

    private val lock = Any()
    private val executor: ExecutorService = Executors.newSingleThreadExecutor()
    private var tts: OfflineTts? = null
    private var audioTrack: AudioTrack? = null
    private var initialized = false
    private var initializationFailed = false

    private fun ensureInitialized(context: Context): Boolean {
        synchronized(lock) {
            if (initialized && tts != null) return true
            if (initializationFailed) return false
            return try {
                val vits = OfflineTtsVitsModelConfig(
                    model = MODEL,
                    tokens = TOKENS,
                    dataDir = DATA_DIR
                )
                val modelConfig = OfflineTtsModelConfig(
                    vits = vits,
                    numThreads = 2,
                    debug = false,
                    provider = "cpu"
                )
                val config = OfflineTtsConfig(
                    model = modelConfig,
                    maxNumSentences = 1,
                    silenceScale = 0.2f
                )
                tts = OfflineTts(assetManager = context.applicationContext.assets, config = config)
                initialized = true
                true
            } catch (error: Throwable) {
                initializationFailed = true
                Log.e("ShaynVits", "Persian VITS initialization failed", error)
                false
            }
        }
    }

    fun isReady(context: Context): Boolean = ensureInitialized(context)

    fun speak(context: Context, text: String): Boolean {
        val value = text.trim()
        if (value.isEmpty()) return true
        if (!ensureInitialized(context)) return false

        executor.execute {
            try {
                val engine = synchronized(lock) { tts } ?: return@execute
                val audio = engine.generateWithConfig(
                    value,
                    GenerationConfig(sid = 0, speed = 0.92f)
                )
                play(audio.samples, audio.sampleRate)
            } catch (error: Throwable) {
                Log.e("ShaynVits", "Persian VITS synthesis failed", error)
            }
        }
        return true
    }

    private fun play(samples: FloatArray, sampleRate: Int) {
        if (samples.isEmpty() || sampleRate <= 0) return
        stop()
        val pcm = ShortArray(samples.size)
        for (i in samples.indices) {
            val value = (samples[i].coerceIn(-1f, 1f) * Short.MAX_VALUE).toInt()
            pcm[i] = value.toShort()
        }

        val minBuffer = AudioTrack.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        if (minBuffer <= 0) return

        val track = AudioTrack(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build(),
            AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build(),
            maxOf(minBuffer, pcm.size * 2),
            AudioTrack.MODE_STATIC,
            AudioTrack.WRITE_NON_BLOCKING
        )

        synchronized(lock) { audioTrack = track }
        try {
            track.write(pcm, 0, pcm.size, AudioTrack.WRITE_BLOCKING)
            track.play()
            while (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
                Thread.sleep(25)
            }
        } catch (error: Throwable) {
            Log.e("ShaynVits", "VITS audio playback failed", error)
        } finally {
            try { track.stop() } catch (_: Throwable) {}
            try { track.release() } catch (_: Throwable) {}
            synchronized(lock) {
                if (audioTrack === track) audioTrack = null
            }
        }
    }

    fun stop(): Boolean {
        synchronized(lock) {
            return try {
                audioTrack?.let {
                    try { it.pause() } catch (_: Throwable) {}
                    try { it.flush() } catch (_: Throwable) {}
                }
                true
            } catch (_: Throwable) {
                false
            }
        }
    }
}
