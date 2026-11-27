package expo.modules.smsrelay

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class RelayConfig(
  val workerUrl: String,
  val expoPushToken: String,
  val secretKey: ByteArray
)

/**
 * Eşleşme bilgisini (push token + AES anahtarı) Android Keystore'daki bir anahtarla şifreleyerek
 * saklar. BroadcastReceiver, JS çalışmadan bu bilgiye buradan ulaşır.
 */
internal object SecureConfig {
  private const val PREFS = "sms_relay_config"
  private const val ENTRY = "config"
  private const val KEY_ALIAS = "sms_relay_config_key"
  private const val ANDROID_KEYSTORE = "AndroidKeyStore"

  fun save(context: Context, config: RelayConfig) {
    val json = JSONObject()
      .put("workerUrl", config.workerUrl)
      .put("expoPushToken", config.expoPushToken)
      .put("secretKey", Base64.encodeToString(config.secretKey, Base64.NO_WRAP))
      .toString()

    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, keystoreKey())
    val ciphertext = cipher.doFinal(json.toByteArray(Charsets.UTF_8))
    val stored = encode(cipher.iv) + ":" + encode(ciphertext)

    prefs(context).edit().putString(ENTRY, stored).apply()
  }

  fun load(context: Context): RelayConfig? {
    val stored = prefs(context).getString(ENTRY, null) ?: return null
    return try {
      val (iv, ciphertext) = stored.split(":", limit = 2).map { decode(it) }
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, keystoreKey(), GCMParameterSpec(128, iv))
      val json = JSONObject(String(cipher.doFinal(ciphertext), Charsets.UTF_8))
      RelayConfig(
        workerUrl = json.getString("workerUrl"),
        expoPushToken = json.getString("expoPushToken"),
        secretKey = decode(json.getString("secretKey"))
      )
    } catch (e: Exception) {
      null
    }
  }

  fun clear(context: Context) {
    prefs(context).edit().remove(ENTRY).apply()
  }

  private fun prefs(context: Context) =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun keystoreKey(): SecretKey {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
    (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
    generator.init(
      KeyGenParameterSpec.Builder(
        KEY_ALIAS,
        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
      )
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .build()
    )
    return generator.generateKey()
  }

  private fun encode(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)

  private fun decode(text: String): ByteArray = Base64.decode(text, Base64.NO_WRAP)
}
