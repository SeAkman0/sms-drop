import CryptoKit
import Foundation
import Security
import UserNotifications

// src/config.ts (APP_GROUP) ve src/utils/storage.ts (receiver.secretKey) ile aynı olmalı.
private let appGroup = "group.com.samieren.smsdrop"
private let secretKeyAccount = "receiver.secretKey"

/// Gelen push'u iPhone üzerinde çözer: bildirimde gönderen (rehberdeki ad + numara) ve SMS metni görünür.
/// Şifreli payload ayrıca App Group "inbox" klasörüne bırakılır; uygulama kapalıyken
/// gelen mesajlar uygulama açıldığında oradan arşive alınır.
class NotificationService: UNNotificationServiceExtension {
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var bestAttemptContent: UNMutableNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    bestAttemptContent = content

    // Expo, push'taki `data` alanını userInfo["body"] altına koyar.
    guard
      let data = content.userInfo["body"] as? [String: Any],
      let encryptedPayload = data["encryptedPayload"] as? String,
      let iv = data["iv"] as? String
    else {
      contentHandler(content)
      return
    }

    saveToInbox(encryptedPayload: encryptedPayload, iv: iv)

    if let key = loadSecretKey(), let message = decrypt(encryptedPayload, iv: iv, key: key) {
      // Kayıtlı kişide başlık ad, alt başlık numara; değilse başlık numara/gönderen kimliği.
      content.title = message.name ?? message.from
      content.subtitle = message.name != nil ? message.from : ""
      content.body = message.body
      content.threadIdentifier = threadKey(message.from)
    } else {
      // Çoğunlukla anahtar yenilendikten sonra eski eşleşmeyle gönderilmiş mesajdır.
      content.title = "Çözülemeyen mesaj"
      content.body = "Gönderici eski anahtarı kullanıyor olabilir. Yeniden eşleştirin."
    }
    contentHandler(content)
  }

  override func serviceExtensionTimeWillExpire() {
    if let contentHandler, let bestAttemptContent {
      contentHandler(bestAttemptContent)
    }
  }
}

private struct RelayMessage {
  let from: String
  /// Android rehberindeki kişi adı; kayıtlı değilse nil.
  let name: String?
  let body: String
}

/// expo-secure-store'un yazdığı anahtarı okur (account = UTF-8 Data, değer = Base64 metin).
private func loadSecretKey() -> SymmetricKey? {
  let query: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrAccount as String: Data(secretKeyAccount.utf8),
    kSecAttrAccessGroup as String: appGroup,
    kSecReturnData as String: true,
    kSecMatchLimit as String: kSecMatchLimitOne,
  ]
  var item: CFTypeRef?
  guard
    SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
    let data = item as? Data,
    let base64 = String(data: data, encoding: .utf8),
    let raw = Data(base64Encoded: base64),
    raw.count == 32
  else {
    return nil
  }
  return SymmetricKey(data: raw)
}

/// AES-256-GCM; payload biçimi `ciphertext||tag` (Android javax.crypto ve @noble/ciphers ile aynı).
private func decrypt(_ encryptedPayload: String, iv: String, key: SymmetricKey) -> RelayMessage? {
  guard
    let combined = Data(base64Encoded: encryptedPayload),
    let ivData = Data(base64Encoded: iv),
    combined.count > 16,
    let nonce = try? AES.GCM.Nonce(data: ivData),
    let box = try? AES.GCM.SealedBox(
      nonce: nonce,
      ciphertext: combined.prefix(combined.count - 16),
      tag: combined.suffix(16)
    ),
    let plaintext = try? AES.GCM.open(box, using: key)
  else {
    return nil
  }

  if
    let json = try? JSONSerialization.jsonObject(with: plaintext) as? [String: Any],
    json["v"] as? Int == 2,
    let from = json["from"] as? String,
    let body = json["body"] as? String
  {
    let name = (json["name"] as? String).flatMap { $0.isEmpty ? nil : $0 }
    return RelayMessage(from: from, name: name, body: body)
  }
  // v1: ilk sürümdeki düz metin test gönderimleri.
  return String(data: plaintext, encoding: .utf8).map { RelayMessage(from: "Test", name: nil, body: $0) }
}

/// src/utils/messages.ts → threadKey ile aynı kural: Bildirim Merkezi'nde aynı gönderici gruplanır.
private func threadKey(_ from: String) -> String {
  let compact = from
    .trimmingCharacters(in: .whitespacesAndNewlines)
    .components(separatedBy: CharacterSet(charactersIn: " \t-()."))
    .joined()
  if compact.range(of: "^\\+?[0-9]+$", options: .regularExpression) != nil {
    let digits = compact.filter { $0.isASCII && $0.isNumber }
    return digits.count > 10 ? String(digits.suffix(10)) : String(digits)
  }
  return compact.isEmpty ? "?" : compact.uppercased()
}

/// Şifreli payload'ı (çözülmüş hâlini değil) uygulamanın okuması için App Group'a yazar.
private func saveToInbox(encryptedPayload: String, iv: String) {
  guard
    let container = FileManager.default.containerURL(
      forSecurityApplicationGroupIdentifier: appGroup)
  else {
    return
  }
  let directory = container.appendingPathComponent("inbox", isDirectory: true)
  try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)

  let entry: [String: Any] = [
    "encryptedPayload": encryptedPayload,
    "iv": iv,
    "receivedAt": Date().timeIntervalSince1970 * 1000,
  ]
  guard let data = try? JSONSerialization.data(withJSONObject: entry) else { return }
  try? data.write(
    to: directory.appendingPathComponent("\(UUID().uuidString).json"),
    options: .atomic
  )
}
