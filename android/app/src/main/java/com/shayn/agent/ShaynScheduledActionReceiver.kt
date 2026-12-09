package com.shayn.agent

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.telephony.SmsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.net.Uri
import android.os.Build

class ShaynScheduledActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(CHANNEL, "یادآورهای شاین", NotificationManager.IMPORTANCE_HIGH))
        }
        when (intent.action) {
            ACTION_SMS -> {
                val phone = intent.getStringExtra("phone").orEmpty()
                val message = intent.getStringExtra("message").orEmpty()
                if (phone.isNotBlank() && message.isNotBlank() &&
                    context.checkSelfPermission(android.Manifest.permission.SEND_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    try {
                        val sms = if (Build.VERSION.SDK_INT >= 31) context.getSystemService(SmsManager::class.java) else @Suppress("DEPRECATION") SmsManager.getDefault()
                        sms.sendTextMessage(phone, null, message, null, null)
                        notify(context, manager, 8001, "پیام شاین ارسال شد", "پیام زمان‌بندی‌شده به $phone ارسال شد", null)
                    } catch (_: Exception) {
                        notify(context, manager, 8002, "ارسال پیام ناموفق بود", "ارسال پیامک انجام نشد؛ مجوز و آنتن‌دهی را بررسی کن", null)
                    }
                } else notify(context, manager, 8003, "پیام ارسال نشد", "مجوز پیامک در دسترس نیست", null)
            }
            ACTION_CALL -> {
                val phone = intent.getStringExtra("phone").orEmpty()
                val name = intent.getStringExtra("contactName").orEmpty()
                val dial = PendingIntent.getActivity(context, 8004,
                    Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone))),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                notify(context, manager, 8004, "زمان تماس با $name رسیده", "برای تماس با $phone لمس کن", dial)
            }
        }
    }

    private fun notify(context: Context, manager: NotificationManager, id: Int, title: String, body: String, action: PendingIntent?) {
        val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CHANNEL) else Notification.Builder(context)
        builder.setSmallIcon(android.R.drawable.sym_action_call).setContentTitle(title).setContentText(body).setAutoCancel(true)
        if (action != null) builder.setContentIntent(action)
        manager.notify(id, builder.build())
    }

    companion object {
        const val ACTION_SMS = "com.shayn.agent.SCHEDULED_SMS"
        const val ACTION_CALL = "com.shayn.agent.SCHEDULED_CALL"
        private const val CHANNEL = "shayn_scheduled_actions"
    }
}
