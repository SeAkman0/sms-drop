package expo.modules.smsrelay

import android.content.Context
import android.util.Base64
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom
import java.util.UUID
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

internal class IncomingSms(val from: String, val body: String, val timestamp: Long)

internal object RelayPayload {
  // APNs push'u en fazla 4 KB olabilir; şifreleme + Base64 sonrası güvenli sınır.
  private const val MAX_JSON_BYTES = 2000
  private const val TRUNCATION_SUFFIX = "… [kısaltıldı]"

  fun build(sms: IncomingSms): String {
    val id = UUID.randomUUID().toString()
    var budget = MAX_JSON_BYTES
    while (true) {
      val json = JSONObject()
        .put("v", 2)
        .put("id", id)
        .put("from", sms.from)
        .put("body", truncateUtf8(sms.body, budget))
        .put("ts", sms.timestamp)
        .toString()
      if (json.toByteArray(Charsets.UTF_8).size <= MAX_JSON_BYTES || budget <= 0) return json
      budget -= 200
    }
  }

  private fun truncateUtf8(text: String, maxBytes: Int): String {
    if (text.toByteArray(Charsets.UTF_8).size <= maxBytes) return text
    val limit = maxBytes - TRUNCATION_SUFFIX.toByteArray(Charsets.UTF_8).size
    val out = StringBuilder()
    var used = 0
    var i = 0
    while (i < text.length) {
      val codePoint = text.codePointAt(i)
      val char = String(Character.toChars(codePoint))
      val size = char.toByteArray(Charsets.UTF_8).size
      if (used + size > limit) break
      out.append(char)
      used += size
      i += Character.charCount(codePoint)
    }
    return out.append(TRUNCATION_SUFFIX).toString()
  }
}

/** AES-256-GCM; çıktı `ciphertext||tag` — JS tarafındaki @noble/ciphers ile aynı biçim. */
internal object RelayCrypto {
  private val random = SecureRandom()

  fun encrypt(plaintext: String, key: ByteArray): Pair<String, String> {
    val iv = ByteArray(12).also { random.nextBytes(it) }
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
    val ciphertext = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))
    return Base64.encodeToString(ciphertext, Base64.NO_WRAP) to
      Base64.encodeToString(iv, Base64.NO_WRAP)
  }
}

internal sealed class SendResult {
  object Ok : SendResult()
  class Retry(val reason: String) : SendResult()
  class Fail(val reason: String) : SendResult()
}

internal object RelayClient {
  private val RETRYABLE_ERRORS = setOf("upstream_error", "internal_error", "MessageRateExceeded")

  fun send(workerUrl: String, body: String): SendResult {
    var connection: HttpURLConnection? = null
    return try {
      connection = (URL("${workerUrl.trimEnd('/')}/relay").openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 4000
        readTimeout = 4000
        doOutput = true
        setRequestProperty("Content-Type", "application/json")
      }
      connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }

      val code = connection.responseCode
      if (code in 200..299) return SendResult.Ok

      val error = connection.errorStream?.bufferedReader()?.use { it.readText() }
        ?.let { runCatching { JSONObject(it).optString("error") }.getOrNull() }
        ?.takeIf { it.isNotEmpty() }
        ?: "HTTP $code"
      if (code >= 500 && error in RETRYABLE_ERRORS) SendResult.Retry(error) else SendResult.Fail(error)
    } catch (e: IOException) {
      SendResult.Retry("network")
    } finally {
      connection?.disconnect()
    }
  }
}

/** Son iletimin zamanı ve sonucu; mesaj içeriği veya gönderen saklanmaz. */
internal object RelayStatus {
  private const val PREFS = "sms_relay_status"

  fun record(context: Context, result: String) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putLong("lastAt", System.currentTimeMillis())
      .putString("lastResult", result)
      .apply()
  }

  fun read(context: Context): Map<String, Any?> {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return mapOf(
      "lastAt" to prefs.getLong("lastAt", 0L).takeIf { it > 0 }?.toDouble(),
      "lastResult" to prefs.getString("lastResult", null)
    )
  }

  fun clear(context: Context) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
  }
}

internal object SmsRelay {
  const val WORK_TAG = "sms-relay"

  /**
   * SMS'i şifreleyip Worker'a iletir. [allowDirect] true ise önce hemen gönderilir; geçici bir
   * hatada (ağ yok vb.) WorkManager kuyruğuna alınır. Kuyruğa yalnızca şifreli veri yazılır.
   */
  fun relay(context: Context, sms: IncomingSms, allowDirect: Boolean): String {
    val config = SecureConfig.load(context) ?: return "not_configured"

    val (encryptedPayload, iv) = RelayCrypto.encrypt(RelayPayload.build(sms), config.secretKey)
    val requestBody = JSONObject()
      .put("expoPushToken", config.expoPushToken)
      .put("encryptedPayload", encryptedPayload)
      .put("iv", iv)
      .toString()

    if (!allowDirect) {
      enqueue(context, requestBody)
      return record(context, "queued")
    }

    return when (val result = RelayClient.send(config.workerUrl, requestBody)) {
      is SendResult.Ok -> record(context, "ok")
      is SendResult.Fail -> record(context, result.reason)
      is SendResult.Retry -> {
        enqueue(context, requestBody)
        record(context, "queued")
      }
    }
  }

  fun cancelPending(context: Context) {
    WorkManager.getInstance(context).cancelAllWorkByTag(WORK_TAG)
  }

  private fun enqueue(context: Context, requestBody: String) {
    val request = OneTimeWorkRequestBuilder<RelayWorker>()
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
      .setInputData(workDataOf(RelayWorker.KEY_BODY to requestBody))
      .addTag(WORK_TAG)
      .build()
    WorkManager.getInstance(context).enqueue(request)
  }

  private fun record(context: Context, result: String): String {
    RelayStatus.record(context, result)
    return result
  }
}
