package expo.modules.smsrelay

import android.content.Context
import android.os.Build
import android.os.Bundle
import android.os.Parcel
import android.os.Parcelable
import androidx.annotation.RequiresApi
import expo.modules.notifications.notifications.interfaces.INotificationContent
import expo.modules.notifications.notifications.interfaces.NotificationTrigger
import expo.modules.notifications.notifications.model.NotificationContent
import expo.modules.notifications.notifications.model.NotificationRequest
import expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject
import expo.modules.notifications.service.delegates.FirebaseMessagingDelegate as ExpoMessagingDelegate
import expo.modules.notifications.service.interfaces.FirebaseMessagingDelegate as MessagingDelegate

/**
 * Android alıcıda iOS Notification Service Extension'ın karşılığı: gelen push'u cihazda çözer,
 * bildirimde gönderen (rehberdeki ad + numara) ve SMS metni görünür.
 *
 * expo-notifications'ın servisi manifest'te -1 öncelikle kayıtlı; bu servis daha yüksek öncelikle
 * onun yerine geçer. Şifreli payload taşımayan push'lar Expo'nun akışından olduğu gibi geçer.
 */
class RelayMessagingService : ExpoFirebaseMessagingService() {
  override val firebaseMessagingDelegate: MessagingDelegate by lazy { RelayMessagingDelegate(this) }
}

internal class RelayMessagingDelegate(context: Context) : ExpoMessagingDelegate(context) {
  override fun createNotificationRequest(
    identifier: String,
    content: INotificationContent,
    notificationTrigger: FirebaseNotificationTrigger
  ): NotificationRequest {
    // Expo, push'taki `data` alanını content.body olarak verir; JS tarafı da oradan okur.
    val data = content.body
    val encryptedPayload = data?.optString("encryptedPayload").orEmpty()
    val iv = data?.optString("iv").orEmpty()
    if (encryptedPayload.isEmpty() || iv.isEmpty()) {
      return super.createNotificationRequest(identifier, content, notificationTrigger)
    }

    val message = SecureConfig.loadReceiverKey(context)
      ?.let { RelayCrypto.decrypt(encryptedPayload, iv, it) }
      ?.let { parseMessage(it) }

    val builder = NotificationContent.Builder()
      // `data` korunur: bildirime dokununca sohbeti açma ve arşive alma JS'te aynen çalışır.
      .setBody(data)
      .setPriority(content.priority)
      .setColor(content.color)
      .setAutoDismiss(content.isAutoDismiss)
    if (message != null) {
      // Kayıtlı kişide başlık ad, alt satır numara; değilse başlık numara/gönderen kimliği.
      builder
        .setTitle(message.name ?: message.from)
        .setSubtitle(if (message.name != null) message.from else null)
        .setText(message.body)
    } else {
      // Çoğunlukla anahtar yenilendikten sonra eski eşleşmeyle gönderilmiş mesajdır.
      builder
        .setTitle("Çözülemeyen mesaj")
        .setText("Gönderici eski anahtarı kullanıyor olabilir. Yeniden eşleştirin.")
    }

    return NotificationRequest(identifier, builder.build(), RelayNotificationTrigger(notificationTrigger))
  }

  private class RelayMessage(val from: String, val name: String?, val body: String)

  /** Gönderici payload'ı (Relay.kt → RelayPayload); v1: ilk sürümdeki düz metin test gönderimleri. */
  private fun parseMessage(plaintext: String): RelayMessage {
    try {
      val json = JSONObject(plaintext)
      if (json.optInt("v") == 2 && json.has("from") && json.has("body")) {
        return RelayMessage(
          from = json.getString("from"),
          name = json.optString("name").takeIf { it.isNotEmpty() },
          body = json.getString("body")
        )
      }
    } catch (e: Exception) {
      // JSON değil: v1.
    }
    return RelayMessage(from = "Test", name = null, body = plaintext)
  }
}

/**
 * Başlıksız (data-only) push'ta kanal bilgisi gelmez; Expo bu durumda düşük öncelikli yedek kanalı
 * kullanır. Bildirim, uygulamanın açtığı "default" kanalında (Doğrulama Kodları) gösterilir.
 */
internal class RelayNotificationTrigger(private val trigger: FirebaseNotificationTrigger) : NotificationTrigger {
  @RequiresApi(Build.VERSION_CODES.O)
  override fun getNotificationChannel(): String? = trigger.getNotificationChannel() ?: CHANNEL_ID

  override fun toBundle(): Bundle = trigger.toBundle()

  override fun describeContents(): Int = 0

  override fun writeToParcel(dest: Parcel, flags: Int) {
    dest.writeParcelable(trigger, flags)
  }

  companion object {
    // src/utils/notifications.ts → setNotificationChannelAsync('default', …) ile aynı olmalı.
    private const val CHANNEL_ID = "default"

    @JvmField
    val CREATOR = object : Parcelable.Creator<RelayNotificationTrigger> {
      override fun createFromParcel(parcel: Parcel) = RelayNotificationTrigger(
        parcel.readParcelable(FirebaseNotificationTrigger::class.java.classLoader)
          ?: throw IllegalArgumentException("FirebaseNotificationTrigger okunamadı")
      )

      override fun newArray(size: Int) = arrayOfNulls<RelayNotificationTrigger>(size)
    }
  }
}
