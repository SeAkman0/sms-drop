package expo.modules.smsrelay

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters

/** Anında gönderilemeyen (ağ yok vb.) şifreli mesajları, ağ geldiğinde yeniden dener. */
class RelayWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    val body = inputData.getString(KEY_BODY) ?: return Result.failure()
    // Eşleşme sıfırlandıysa bekleyen mesaj gönderilmez.
    val config = SecureConfig.load(applicationContext) ?: return Result.failure()

    return when (val result = RelayClient.send(config.workerUrl, body)) {
      is SendResult.Ok -> {
        RelayAlerts.resolved(applicationContext)
        RelayStatus.record(applicationContext, "ok")
        Result.success()
      }
      is SendResult.Fail -> {
        RelayStatus.record(applicationContext, result.reason)
        Result.failure()
      }
      is SendResult.Retry -> {
        val rateLimited = result.reason == RelayClient.RATE_LIMITED
        if (runAttemptCount >= MAX_ATTEMPTS) {
          if (rateLimited) RelayAlerts.dropped(applicationContext)
          RelayStatus.record(applicationContext, result.reason)
          Result.failure()
        } else {
          if (rateLimited) {
            RelayAlerts.rateLimited(applicationContext)
            RelayStatus.record(applicationContext, RelayClient.RATE_LIMITED_QUEUED)
          }
          Result.retry()
        }
      }
    }
  }

  companion object {
    const val KEY_BODY = "body"
    private const val MAX_ATTEMPTS = 8
  }
}
