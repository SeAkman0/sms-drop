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
        RelayStatus.record(applicationContext, "ok")
        Result.success()
      }
      is SendResult.Fail -> {
        RelayStatus.record(applicationContext, result.reason)
        Result.failure()
      }
      is SendResult.Retry -> {
        if (runAttemptCount >= MAX_ATTEMPTS) {
          RelayStatus.record(applicationContext, result.reason)
          Result.failure()
        } else {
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
