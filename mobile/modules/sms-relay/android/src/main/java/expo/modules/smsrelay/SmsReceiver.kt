package expo.modules.smsrelay

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.provider.Telephony
import kotlin.concurrent.thread

class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent)?.filterNotNull() ?: return
    if (parts.isEmpty()) return

    // Çok parçalı (uzun) SMS'ler aynı yayında gelir; gönderene göre birleştirilir.
    val messages = parts
      .groupBy { it.displayOriginatingAddress ?: it.originatingAddress ?: "Bilinmeyen" }
      .map { (from, segments) ->
        IncomingSms(
          from = from,
          body = segments.joinToString("") { it.displayMessageBody ?: it.messageBody ?: "" },
          timestamp = segments.first().timestampMillis.takeIf { it > 0 } ?: System.currentTimeMillis()
        )
      }

    val appContext = context.applicationContext
    val pending = goAsync()
    thread(name = "sms-relay") {
      val startedAt = SystemClock.elapsedRealtime()
      try {
        for (sms in messages) {
          // goAsync süresi sınırlı; uzun sürerse kalan mesajlar WorkManager'a devredilir.
          val allowDirect = SystemClock.elapsedRealtime() - startedAt < DIRECT_SEND_BUDGET_MS
          SmsRelay.relay(appContext, sms, allowDirect)
        }
      } catch (e: Exception) {
        RelayStatus.record(appContext, "error")
      } finally {
        pending.finish()
      }
    }
  }

  private companion object {
    const val DIRECT_SEND_BUDGET_MS = 4000L
  }
}
