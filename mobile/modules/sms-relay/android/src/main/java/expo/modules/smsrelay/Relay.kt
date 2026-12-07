package expo.modules.smsrelay

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.telephony.PhoneNumberUtils
import android.telephony.TelephonyManager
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
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

internal class IncomingSms(val from: String, val body: String, val timestamp: Long)

/** Gönderen numarası rehberde kayıtlıysa kişi adını bulur; izin yoksa veya bulunamazsa null. */
internal object ContactLookup {
  private const val MAX_NAME_LENGTH = 100
  private const val NATIONAL_DIGITS = 10

  fun displayName(context: Context, number: String): String? {
    if (context.checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
      return null
    }
    // "AKBANK" gibi alfanümerik gönderenler rehberde aranmaz.
    if (number.any { it.isLetter() } || number.none { it.isDigit() }) return null

    return candidates(context, number).firstNotNullOfOrNull { query(context, it) }
  }

  /**
   * PhoneLookup eşleşmesi kayıt biçimine ve cihazın ülke ayarına bağlı: "+90555…" ile gelen SMS,
   * "0555…" olarak kayıtlı kişiyi bulamayabilir (ya da tersi). Bu yüzden numara birkaç biçimde
   * denenir; son 10 hane kuralı sohbet gruplamasıyla (threadKey) aynıdır.
   */
  private fun candidates(context: Context, number: String): List<String> {
    val digits = number.filter { it.isDigit() }
    val list = mutableListOf(number)
    countryIso(context)?.let { iso ->
      PhoneNumberUtils.formatNumberToE164(number, iso)?.let { list.add(it) }
    }
    if (digits.length >= NATIONAL_DIGITS) {
      val national = digits.takeLast(NATIONAL_DIGITS)
      list.add("0$national")
      list.add(national)
    }
    return list.distinct()
  }

  private fun countryIso(context: Context): String? {
    val telephony = context.getSystemService(TelephonyManager::class.java)
    return listOfNotNull(telephony?.simCountryIso, telephony?.networkCountryIso)
      .firstOrNull { it.isNotBlank() }
      ?.uppercase(Locale.ROOT)
  }

  private fun query(context: Context, number: String): String? {
    val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
    return try {
      context.contentResolver
        .query(uri, arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME), null, null, null)
        ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }
        ?.trim()
        ?.takeIf { it.isNotEmpty() }
        ?.take(MAX_NAME_LENGTH)
    } catch (e: Exception) {
      null
    }
  }
}

internal object RelayPayload {
  // APNs push'u en fazla 4 KB olabilir; şifreleme + Base64 sonrası güvenli sınır.
  private const val MAX_JSON_BYTES = 2000
  private const val TRUNCATION_SUFFIX = "… [kısaltıldı]"

  fun build(sms: IncomingSms, name: String?): String {
    val id = UUID.randomUUID().toString()
    var budget = MAX_JSON_BYTES
    while (true) {
      val json = JSONObject()
        .put("v", 2)
        .put("id", id)
        .put("from", sms.from)
        .apply { if (name != null) put("name", name) }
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

  /** Anahtar yanlışsa veya veri bozuksa null. */
  fun decrypt(encryptedPayload: String, iv: String, key: ByteArray): String? = try {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(
      Cipher.DECRYPT_MODE,
      SecretKeySpec(key, "AES"),
      GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP))
    )
    String(cipher.doFinal(Base64.decode(encryptedPayload, Base64.NO_WRAP)), Charsets.UTF_8)
  } catch (e: Exception) {
    null
  }
}

internal sealed class SendResult {
  object Ok : SendResult()
  class Retry(val reason: String) : SendResult()
  class Fail(val reason: String) : SendResult()
}

internal object RelayClient {
  /** Worker'ın 429 yanıtındaki hata kodu. */
  const val RATE_LIMITED = "rate_limited"
  /** Hız sınırına takılıp kuyrukta bekleyen mesajın durumu; ağ beklemesinden ("queued") ayrı. */
  const val RATE_LIMITED_QUEUED = "rate_limited_queued"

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
      // 429: Worker'ın hız sınırı; mesaj kaybolmasın, kuyruktan geri çekilerek denensin.
      if (code == 429 || (code >= 500 && error in RETRYABLE_ERRORS)) {
        SendResult.Retry(error)
      } else {
        SendResult.Fail(error)
      }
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

    val name = ContactLookup.displayName(context, sms.from)
    val (encryptedPayload, iv) = RelayCrypto.encrypt(RelayPayload.build(sms, name), config.secretKey)
    val requestBody = JSONObject()
      .put("expoPushToken", config.expoPushToken)
      .put("encryptedPayload", encryptedPayload)
      .put("iv", iv)
      .apply { if (config.dataOnly) put("dataOnly", true) }
      .toString()

    if (!allowDirect) {
      enqueue(context, requestBody)
      return record(context, "queued")
    }

    return when (val result = RelayClient.send(config.workerUrl, requestBody)) {
      is SendResult.Ok -> {
        RelayAlerts.resolved(context)
        record(context, "ok")
      }
      is SendResult.Fail -> record(context, result.reason)
      is SendResult.Retry -> {
        enqueue(context, requestBody)
        if (result.reason == RelayClient.RATE_LIMITED) {
          RelayAlerts.rateLimited(context)
          record(context, RelayClient.RATE_LIMITED_QUEUED)
        } else {
          record(context, "queued")
        }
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
