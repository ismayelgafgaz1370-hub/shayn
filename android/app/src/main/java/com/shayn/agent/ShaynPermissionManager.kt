package com.shayn.agent

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.SharedPreferences
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

object ShaynPermissionManager {
    private const val PREFS = "shayn_app_permissions"
    private const val ONCE = "once"
    private const val ALWAYS = "always"
    private const val DENY = "deny"

    private fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun key(packageName: String, action: String) = packageName + "::" + action

    fun grant(context: Context, packageName: String, action: String, always: Boolean) {
        prefs(context).edit().putString(key(packageName, action), if (always) ALWAYS else ONCE).apply()
    }

    fun deny(context: Context, packageName: String, action: String) {
        prefs(context).edit().putString(key(packageName, action), DENY).apply()
    }

    fun revoke(context: Context, packageName: String, action: String) {
        prefs(context).edit().remove(key(packageName, action)).apply()
    }

    fun check(context: Context, packageName: String, action: String): Boolean {
        return when (prefs(context).getString(key(packageName, action), null)) {
            ALWAYS -> true
            ONCE -> {
                revoke(context, packageName, action)
                true
            }
            else -> false
        }
    }

    fun request(context: Context, packageName: String, appLabel: String, actionLabel: String): Boolean {
        if (check(context, packageName, actionLabel)) return true
        if (context !is Activity) return false

        val latch = CountDownLatch(1)
        var allowed = false

        context.runOnUiThread {
            AlertDialog.Builder(context)
                .setTitle("اجازه دسترسی شاین")
                .setMessage("شاین می‌خواهد عملیات «" + actionLabel + "» را در «" + appLabel + "» انجام دهد.")
                .setPositiveButton("همیشه اجازه بده") { _, _ ->
                    grant(context, packageName, actionLabel, true)
                    allowed = true
                    latch.countDown()
                }
                .setNeutralButton("فقط این بار") { _, _ ->
                    grant(context, packageName, actionLabel, false)
                    allowed = true
                    latch.countDown()
                }
                .setNegativeButton("رد کردن") { _, _ ->
                    deny(context, packageName, actionLabel)
                    allowed = false
                    latch.countDown()
                }
                .setOnCancelListener {
                    allowed = false
                    latch.countDown()
                }
                .show()
        }

        latch.await(60, TimeUnit.SECONDS)
        return allowed
    }
}
