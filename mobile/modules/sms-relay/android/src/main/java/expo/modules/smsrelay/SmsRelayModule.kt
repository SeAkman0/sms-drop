package expo.modules.smsrelay

import android.content.Context
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class SmsRelayModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SmsRelay")

    Function("configure") { workerUrl: String, expoPushToken: String, secretKey: String, dataOnly: Boolean ->
      SecureConfig.save(context, RelayConfig(workerUrl, expoPushToken, decodeKey(secretKey), dataOnly))
    }

    Function("setReceiverKey") { secretKey: String ->
      SecureConfig.saveReceiverKey(context, decodeKey(secretKey))
    }

    Function("clearReceiverKey") {
      SecureConfig.clearReceiverKey(context)
    }

    Function("clear") {
      SecureConfig.clear(context)
      RelayStatus.clear(context)
      RelayAlerts.clear(context)
      SmsRelay.cancelPending(context)
    }

    Function("areNotificationsEnabled") {
      RelayAlerts.enabled(context)
    }

    Function("isConfigured") {
      SecureConfig.load(context) != null
    }

    Function("getStatus") {
      RelayStatus.read(context)
    }

    AsyncFunction("simulateIncomingSms") Coroutine { from: String, body: String ->
      withContext(Dispatchers.IO) {
        SmsRelay.relay(context, IncomingSms(from, body, System.currentTimeMillis()), allowDirect = true)
      }
    }
  }

  private fun decodeKey(secretKey: String): ByteArray {
    val key = runCatching { Base64.decode(secretKey, Base64.NO_WRAP) }.getOrNull()
    if (key == null || key.size != 32) {
      throw CodedException("ERR_INVALID_KEY", "Anahtar 32 byte olmalı", null)
    }
    return key
  }
}
