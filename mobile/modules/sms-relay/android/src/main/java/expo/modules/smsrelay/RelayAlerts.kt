package expo.modules.smsrelay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build

/**
 * İletim sorunlarını sistem bildirimiyle haber verir; gönderici telefon çoğunlukla kenarda,
 * uygulama kapalı durur. Bildirime SMS içeriği veya gönderen yazılmaz.
 */
internal object RelayAlerts {
  private const val CHANNEL_ID = "relay_alerts"
  // Sabit kimlik: her yeni sınır aşımında aynı bildirim güncellenir, art arda bildirim çıkmaz.
  private const val ID_RATE_LIMITED = 1001
  private const val ID_DROPPED = 1002

  fun rateLimited(context: Context) = post(
    context,
    ID_RATE_LIMITED,
    "SMS iletimi gecikiyor",
    "Sunucunun hız sınırı aşıldı. Bekleyen mesajlar otomatik olarak yeniden gönderilecek."
  )

  fun dropped(context: Context) = post(
    context,
    ID_DROPPED,
    "SMS iletilemedi",
    "Hız sınırı uzun süre aşıldığı için bir mesaj alıcıya iletilemedi. " +
      "Mesajı bu telefonun SMS uygulamasından okuyabilirsiniz."
  )

  /** Bir mesaj başarıyla iletildi: gecikme uyarısı artık geçerli değil. */
  fun resolved(context: Context) {
    manager(context)?.cancel(ID_RATE_LIMITED)
  }

  fun clear(context: Context) {
    manager(context)?.apply {
      cancel(ID_RATE_LIMITED)
      cancel(ID_DROPPED)
    }
  }

  /** Android 13+ için bildirim izni ve kullanıcının ayarlardan kapatıp kapatmadığı. */
  fun enabled(context: Context): Boolean = manager(context)?.areNotificationsEnabled() == true

  private fun manager(context: Context): NotificationManager? =
    context.getSystemService(NotificationManager::class.java)

  private fun post(context: Context, id: Int, title: String, text: String) {
    val manager = manager(context) ?: return
    if (!manager.areNotificationsEnabled()) return

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "İletim uyarıları", NotificationManager.IMPORTANCE_DEFAULT)
      )
      Notification.Builder(context, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context)
    }

    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val contentIntent = launch?.let {
      PendingIntent.getActivity(
        context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      )
    }

    val notification = builder
      .setSmallIcon(android.R.drawable.stat_sys_warning)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setOnlyAlertOnce(true)
      .setAutoCancel(true)
      .setContentIntent(contentIntent)
      .build()

    try {
      manager.notify(id, notification)
    } catch (e: SecurityException) {
      // İzin tam bu sırada geri alındı: uyarı gösterilmez, iletim etkilenmez.
    }
  }
}
