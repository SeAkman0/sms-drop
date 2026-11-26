# SMS Drop

Android telefona gelen SMS'leri (doğrulama kodları dahil) **uçtan uca şifreli** olarak iPhone'a aktaran, kişisel kullanım için tasarlanmış bir sistem.

- **Gönderici (Android, SIM takılı):** Gelen her SMS'i göndereni ve tüm içeriğiyle telefonda şifreler ve iletir. Uygulama kapalıyken de çalışır.
- **Alıcı (iPhone):** Şifreyi **yalnızca kendi içinde** çözer. Bildirimde gönderen ve mesaj görünür; uygulamada mesajlar SMS uygulaması gibi göndericiye göre sohbetlere ayrılır.
- **Sunucu (Cloudflare Worker):** Şifreli paketi Expo'nun push servisine iletir. **Veritabanı yok, log yok, mesajı okuyamaz.**

> **Kısaca:** Şifreleme anahtarı yalnızca iki telefonunuzda bulunur ve internetten hiç geçmez. Aradaki bütün sunucular (Cloudflare, Expo, Apple) mesajın yalnızca şifreli hâlini görür.

---

## İçindekiler

1. [Sistem nasıl çalışır?](#1-sistem-nasıl-çalışır)
2. [Eşleştirme](#2-eşleştirme)
3. [Şifreleme](#3-şifreleme)
4. [Şifre çözme](#4-şifre-çözme)
5. [Veriler nerede tutulur, nerede tutulmaz?](#5-veriler-nerede-tutulur-nerede-tutulmaz)
6. [Cloudflare Worker](#6-cloudflare-worker)
7. [Kullanım limitleri](#7-kullanım-limitleri)
8. [Güvenlik SSS](#8-güvenlik-sss)
9. [Bilinen sınırlar](#9-bilinen-sınırlar)
10. [Proje yapısı](#10-proje-yapısı)
11. [Kurulum ve geliştirme](#11-kurulum-ve-geliştirme)

---

## 1. Sistem nasıl çalışır?

```mermaid
sequenceDiagram
    autonumber
    participant SMS as Operatör (SMS)
    participant A as Android<br/>(Gönderici)
    participant W as Cloudflare Worker
    participant E as Expo Push
    participant APNs as Apple (APNs)
    participant N as iPhone<br/>Bildirim Extension'ı
    participant I as iPhone<br/>Uygulama

    SMS->>A: "Doğrulama kodunuz: 482913"
    Note over A: SmsReceiver yakalar (uygulama kapalı olsa bile)<br/>{gönderen, metin, saat} → AES-256-GCM ile şifreler
    A->>W: POST /relay {expoPushToken, encryptedPayload, iv}
    Note over W: Doğrular, hiçbir şey kaydetmez
    W->>E: Push isteği (şifreli veri)
    E->>APNs: Push
    APNs->>N: Push (şifreli veri)
    Note over N: Anahtarı Keychain'den okur, şifreyi çözer<br/>Başlık = "AKBANK", metin = SMS
    N-->>I: Şifreli kopyayı App Group "inbox"a bırakır
    Note over I: Açılınca inbox'ı okur, çözer,<br/>sohbetlere ekler (cihazda şifreli arşiv)
```

Adım adım:

1. **SMS gelir.** Android'deki `SmsReceiver`, sistemin `SMS_RECEIVED` yayınını alır. Bu alıcı manifest'te kayıtlı olduğu için uygulama kapalıyken bile Android onu uyandırır. Çok parçalı (uzun) SMS'ler tek mesajda birleştirilir.
2. **Telefonda şifrelenir.** `{v, id, from, body, ts}` JSON'u, eşleştirmede alınan 256 bit anahtarla AES-256-GCM kullanılarak şifrelenir.
3. **Worker'a gönderilir.** Telefondan çıkan tek şey `push token + şifreli veri + IV`'dir. İnternet yoksa şifreli paket kuyruğa alınır ve bağlantı gelince gönderilir.
4. **Worker iletir.** Biçimi doğrular ve paketi Expo Push API'ye aktarır. Hiçbir şey kaydetmez.
5. **Expo → Apple → iPhone.** Bildirim iPhone'a ulaşır.
6. **iPhone bildirimi çözer.** Bildirim ekrana gelmeden önce iOS, bizim **Notification Service Extension**'ımızı çalıştırır. Extension anahtarı Keychain'den okur, şifreyi çözer, başlığı gönderen, metni SMS içeriği yapar.
7. **Sohbetlere eklenir.** Extension, şifreli paketin bir kopyasını uygulamayla paylaşılan klasöre (App Group) bırakır. Uygulama açıldığında bu paketleri çözer, göndericiye göre sohbetlere ekler ve paketleri siler.

---

## 2. Eşleştirme

Eşleştirme, iki telefonun aynı gizli anahtarı **internet kullanmadan** paylaşmasını sağlar.

1. iPhone ilk açılışta işletim sisteminin güvenli rastgele sayı üretecini (`expo-crypto` → `SecRandomCopyBytes`) kullanarak **32 byte (256 bit)** bir anahtar üretir ve **iOS Keychain**'e kaydeder.
2. iPhone, ekranda şu JSON'u içeren bir **QR kod** gösterir:
   ```json
   { "expoPushToken": "ExponentPushToken[...]", "secretKey": "<Base64, 32 byte>" }
   ```
3. Android QR'ı **kamerayla** okur ve iki değeri kendi güvenli deposuna yazar:
   - `expo-secure-store` (Android Keystore ile korunur)
   - Native SMS modülünün kendi deposu (Android Keystore'daki ayrı bir AES anahtarıyla şifrelenmiş)

Anahtar bir telefondan diğerine **yalnızca ışıkla, kamera üzerinden** aktarılır. Hiçbir sunucuya gönderilmez, hiçbir yerde log'lanmaz.

> ⚠️ QR kod anahtarın kendisini içerir. Fotoğrafını çektirmeyin, ekran görüntüsünü paylaşmayın.

---

## 3. Şifreleme

### Kullanılan algoritma

| Özellik | Değer |
|---|---|
| Algoritma | **AES-256-GCM** (kimlik doğrulamalı şifreleme, AEAD) |
| Anahtar | 256 bit, cihazda rastgele üretilir |
| IV (nonce) | 96 bit (12 byte), **her mesaj için yeni ve rastgele** |
| Doğrulama etiketi (tag) | 128 bit (16 byte) |
| Çıktı biçimi | `encryptedPayload = Base64(ciphertext ‖ tag)`, `iv = Base64(iv)` |

**Neden GCM?** GCM hem gizlilik hem bütünlük sağlar. Şifreli veride **tek bir bit** değiştirilse bile çözme başarısız olur. Yani aradaki biri mesajı okuyamaz, değiştiremez ve sahte mesaj üretemez.

**Neden her seferinde yeni IV?** Aynı kodu iki kez gönderseniz bile şifreli halleri tamamen farklı görünür. Dışarıdan bakan biri iki mesajın aynı olduğunu anlayamaz.

### Şifrelenen içerik (payload v2)

```json
{ "v": 2, "id": "3f2c…-uuid", "from": "AKBANK", "body": "Doğrulama kodunuz: 482913", "ts": 1764000000000 }
```

- `from` (gönderen), `body` (mesajın tamamı) ve `ts` (saat) **şifrelenmiş içeriğin içindedir.** Sunucular göndereni de göremez.
- `id`, aynı mesajın iki kez eklenmesini önler.
- Şifrelenmeden önceki JSON en fazla **2000 byte** olabilir (Apple'ın 4 KB'lık push sınırı yüzünden). Daha uzun SMS'lerin sonu `… [kısaltıldı]` ibaresiyle kısaltılır.

### Şifreleme adımları

1. Payload JSON'u UTF-8 byte'larına çevrilir.
2. Güvenli rastgele sayı üreteciyle 12 byte'lık IV üretilir.
3. `AES-256-GCM(anahtar, IV)` ile şifrelenir. Çıktı `ciphertext ‖ 16 byte tag` olur.
4. Çıktı ve IV Base64'e çevrilir ve Worker'a gönderilir.

**Android, Kotlin** (`mobile/mobile/modules/sms-relay/.../Relay.kt`):

```kotlin
val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
val cipher = Cipher.getInstance("AES/GCM/NoPadding")
cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
val ciphertext = cipher.doFinal(payloadJson.toByteArray(Charsets.UTF_8)) // ciphertext ‖ tag
// encryptedPayload = Base64(ciphertext), iv = Base64(iv)
```

**TypeScript** (`mobile/mobile/src/utils/crypto.ts`, `@noble/ciphers`):

```ts
export function encryptMessage(text: string, secretKey: string): EncryptedMessage {
  const iv = getRandomBytes(12);
  const ciphertext = gcm(decodeKey(secretKey), iv).encrypt(utf8Encode(text)); // ciphertext ‖ tag
  return { encryptedPayload: bytesToBase64(ciphertext), iv: bytesToBase64(iv) };
}
```

Üç platform (Kotlin `javax.crypto`, Swift `CryptoKit`, TypeScript `@noble/ciphers`) **birebir aynı biçimi** kullanır. Bu uyumluluk bir unit test ile doğrulanır (bkz. `crypto.test.ts`).

---

## 4. Şifre çözme

Şifre **yalnızca iPhone'da** çözülür, iki yerde:

1. **Bildirim extension'ı** (`targets/notification-service/NotificationService.swift`): Bildirimde gönderen ve metni göstermek için.
2. **Uygulama** (`src/utils/crypto.ts`): Mesajı sohbete eklemek için.

### Şifre çözme adımları

1. `encryptedPayload` ve `iv` Base64'ten byte'a çevrilir.
2. Son 16 byte doğrulama etiketi (tag), geri kalanı şifreli metindir.
3. Keychain'deki anahtarla `AES-256-GCM` çözülür. **Tag tutmazsa** (veri değiştirilmiş ya da başka bir anahtarla şifrelenmişse) işlem hata verir ve mesaj **reddedilir**.
4. Çıkan JSON okunur: `from`, `body`, `ts`.

**iOS, Swift** (`NotificationService.swift`):

```swift
let combined = Data(base64Encoded: encryptedPayload)!          // ciphertext ‖ tag
let box = try AES.GCM.SealedBox(
  nonce: AES.GCM.Nonce(data: Data(base64Encoded: iv)!),
  ciphertext: combined.prefix(combined.count - 16),
  tag: combined.suffix(16)
)
let plaintext = try AES.GCM.open(box, using: key)               // tag doğrulanmazsa hata
```

**TypeScript:**

```ts
export function decryptMessage(encryptedPayload: string, iv: string, secretKey: string): string {
  const plaintext = gcm(decodeKey(secretKey), base64ToBytes(iv)).decrypt(base64ToBytes(encryptedPayload));
  return utf8Decode(plaintext); // tag doğrulanmazsa decrypt() hata fırlatır
}
```

### Elle doğrulama (Node.js)

Elinizde anahtar ve şifreli paket varsa, uygulamadan bağımsız olarak çözebilirsiniz:

```js
const crypto = require('crypto');
function decrypt(encryptedPayloadB64, ivB64, keyB64) {
  const data = Buffer.from(encryptedPayloadB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyB64, 'base64'), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]).toString('utf8');
}
```

Anahtar olmadan bu işlem mümkün değildir. AES-256'ya bilinen pratik bir saldırı yoktur.

---

## 5. Veriler nerede tutulur, nerede tutulmaz?

### Sunucularda: **hiçbir şey**

| Yer | Mesaj içeriği | Gönderen | Anahtar | Not |
|---|---|---|---|---|
| **Cloudflare Worker** | ❌ Saklanmaz | ❌ Saklanmaz | ❌ Hiç görmez | Veritabanı yok, log yok. İstek bellekte işlenir ve atılır. |
| **Expo Push** | ❌ Yalnızca şifreli | ❌ Yalnızca şifreli | ❌ Hiç görmez | Teslim edilene kadar geçici olarak tutar. |
| **Apple APNs** | ❌ Yalnızca şifreli | ❌ Yalnızca şifreli | ❌ Hiç görmez | Telefon kapalıysa teslim edilene kadar geçici olarak tutar. |

**Worker'ın hiçbir şey saklamadığını koddan doğrulayabilirsiniz:**

- `worker/wrangler.jsonc` dosyasında **hiçbir depolama servisi bağlı değil** (KV, D1, R2, Durable Objects, Queues yok).
- Aynı dosyada Cloudflare'in log servisleri **kapalı**: `"observability": { "enabled": false }` ve `"logpush": false`.
- `worker/src/index.ts` dosyasında **tek bir `console.*` çağrısı bile yok**. Hata durumunda bile istek verisi hiçbir yere yazılmaz, yalnızca genel bir hata kodu döner.
- Modül düzeyinde durum (global değişken, önbellek, sayaç) **yok**. Her istek bağımsız işlenir.
- Expo'nun hata mesajı token'ı içerdiği için istemciye **yalnızca hata kodu** (ör. `DeviceNotRegistered`) döndürülür.

Cloudflare'in kendi panelinde yalnızca **toplam istek sayısı, durum kodları ve işlem süresi** gibi istatistikler görünür. Bu istatistikler istek içeriğini içermez.

### Telefonlarda

| Cihaz | Ne saklanır | Nerede / nasıl korunur |
|---|---|---|
| **iPhone** | Eşleşme anahtarı | iOS Keychain (App Group). Erişim: `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, yani **yedeklerle başka cihaza taşınmaz**. |
| **iPhone** | Mesaj arşivi (`messages.enc`) | AES-256-GCM ile şifreli dosya. Anahtarı ayrı ve yalnızca bu cihazda (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). iCloud yedeğine dosya girse bile başka cihazda **açılamaz**. |
| **iPhone** | Inbox (App Group) | Yalnızca **şifreli** paketler. Uygulama açıldığında işlenip **silinir**. |
| **Android** | Push token + anahtar | `expo-secure-store` ve Android Keystore ile şifrelenmiş SharedPreferences. |
| **Android** | Gönderilemeyen mesaj kuyruğu | WorkManager. **Yalnızca şifreli** paket tutulur. Gönderilince ya da 8 denemeden sonra silinir. |
| **Android** | Son iletim durumu | Yalnızca zaman ve sonuç (`ok` / hata kodu). **İçerik ve gönderen yok.** |

Mesajı istediğiniz zaman silebilirsiniz:

- **Sohbet silme:** Uzun basın veya sohbet ekranında "Sil".
- **Tüm mesajları silme:** Ayarlar → "Tüm Mesajları Sil".
- **Eşleşmeyi sıfırlama:** Android'de anahtarı siler ve iletimi durdurur.

---

## 6. Cloudflare Worker

Kaynak kodu: `worker/src/index.ts`. Adres: `https://sms-drop-relay.smsdrop.workers.dev`

### Ne yapar?

Worker yalnızca bir **posta kutusu** görevi görür: Şifreli zarfı alır, adresin geçerli olduğunu kontrol eder ve Expo'ya teslim eder. Zarfın içini açamaz, çünkü anahtar yoktur.

### Endpoint'ler

| Yöntem | Yol | Açıklama |
|---|---|---|
| `POST` | `/relay` | Şifreli mesajı iletir |
| `GET` | `/health` | Sağlık kontrolü → `{"status":"ok"}` |
| `OPTIONS` | `*` | CORS ön isteği → `204` |

### `POST /relay`

**İstek:**

```json
{
  "expoPushToken": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
  "encryptedPayload": "<Base64>",
  "iv": "<Base64>"
}
```

**Doğrulama sırası:**

1. Gövde 4096 byte'tan büyükse → `413 payload_too_large`
2. Geçerli bir JSON nesnesi değilse → `400 invalid_json`
3. `expoPushToken`, `ExponentPushToken[…]` biçiminde değilse → `400 invalid_token`
4. `encryptedPayload` veya `iv` boş/eksikse → `400 invalid_payload`

**Expo'ya iletilen push:**

```json
{
  "to": "<expoPushToken>",
  "sound": "default",
  "priority": "high",
  "mutableContent": true,
  "title": "Yeni SMS",
  "body": "Görüntülemek için dokun",
  "data": { "encryptedPayload": "...", "iv": "..." }
}
```

- `mutableContent: true`, iOS'un bildirimi göstermeden önce extension'ımızı çalıştırmasını sağlar.
- `title` ve `body` **sabit, içerik taşımayan** yedek metinlerdir. Yalnızca extension herhangi bir nedenle çözemezse görünür.

**Yanıtlar:**

| Durum | Gövde | Anlamı |
|---|---|---|
| `200` | `{"ok":true,"ticketId":"…"}` | Expo push'u kabul etti |
| `400` | `{"error":"invalid_json" \| "invalid_token" \| "invalid_payload"}` | Hatalı istek |
| `404` / `405` | `{"error":"not_found" \| "method_not_allowed"}` | Yanlış adres veya yöntem |
| `413` | `{"error":"payload_too_large"}` | Gövde 4 KB'tan büyük |
| `502` | `{"error":"DeviceNotRegistered"}` vb. | Expo reddetti (ör. alıcı uygulama silinmiş) |
| `502` | `{"error":"upstream_error"}` | Expo'ya ulaşılamadı (Android tekrar dener) |
| `500` | `{"error":"internal_error"}` | Beklenmeyen hata (Android tekrar dener) |

Tüm yanıtlarda `Cache-Control: no-store` ve CORS başlıkları (`Access-Control-Allow-Origin: *`) bulunur.

### Android tarafında yeniden deneme

- SMS geldiğinde önce **hemen** gönderilir (bağlantı ve okuma zaman aşımı 4'er saniye).
- Ağ hatası, `upstream_error` veya `internal_error` olursa paket **WorkManager** kuyruğuna alınır. Kuyruk internet bağlantısı bekler ve 15 saniyeden başlayıp üstel artan aralıklarla en fazla **8 kez** dener.
- `DeviceNotRegistered` gibi kalıcı hatalarda tekrar denenmez. Durum ekranında "yeniden eşleştirin" uyarısı görünür.

---

## 7. Kullanım limitleri

### Cloudflare Workers (ücretsiz plan)

| Limit | Ücretsiz plan | Bu sistemin kullanımı |
|---|---|---|
| Günlük istek | **100.000** | Her SMS = 1 istek. Günde 50 SMS bile sınırın %0,05'i. |
| İstek başına CPU süresi | **10 ms** | Yalnızca JSON okuma ve doğrulama, 1 ms'nin altında. Expo'yu beklerken geçen süre CPU'ya sayılmaz. |
| İstek başına dış istek | 50 | 1 (yalnızca Expo) |
| Bellek | 128 MB | Birkaç KB |

**Limit aşılırsa** o gün Worker hata döner, ücret **kesilmez**. Sayaç her gün UTC 00:00'da sıfırlanır. Kişisel kullanımda bu sınıra ulaşmak pratikte mümkün değildir.

### Expo Push ve Apple

| Limit | Değer |
|---|---|
| Expo Push ücreti | Ücretsiz |
| Expo hız sınırı | Proje başına saniyede yaklaşık 600 bildirim |
| Bildirim boyutu (APNs) | 4096 byte. Bu yüzden payload 2000 byte ile sınırlı. |

> Limitler Cloudflare ve Expo tarafından değiştirilebilir. Güncel değerler için "Cloudflare Workers limits" ve "Expo push notifications" dokümantasyonuna bakın.

---

## 8. Güvenlik SSS

**Sunucu (Worker) SMS'lerimi okuyabilir mi?**
Hayır. Worker'a yalnızca şifreli veri ulaşır ve anahtar hiçbir zaman sunucuya gönderilmez. Worker'ın kodu anahtar olmadan şifreyi çözemez. Ayrıca hiçbir şey kaydetmez (bkz. [Bölüm 5](#5-veriler-nerede-tutulur-nerede-tutulmaz)).

**Cloudflare, Expo veya Apple görebilir mi?**
İçeriği ve göndereni göremezler, ikisi de şifreli paketin içindedir. Görebildikleri yalnızca **üst veridir**: bir bildirimin hangi cihaza, hangi saatte gönderildiği. Bildirimin görünen metni sabittir ("Yeni SMS"), gerçek içerik bildirim iPhone'a ulaştıktan sonra cihazda çözülür.

**Mesajlarım bir veritabanında mı duruyor?**
Hayır. Sistemde hiçbir sunucu tarafı veritabanı yoktur. Mesajlar yalnızca iPhone'unuzda, şifreli bir dosyada durur ve istediğiniz an silebilirsiniz.

**Aradaki biri mesajı değiştirebilir veya sahte mesaj gönderebilir mi?**
Anahtarı bilmeyen biri değiştiremez ve sahte mesaj üretemez. AES-GCM'in doğrulama etiketi tutmayan her mesaj **reddedilir**. Push token'ınızı ele geçiren biri iPhone'unuza bildirim gönderebilir, ama anahtar olmadan bu bildirim çözülemez ve sohbete eklenmez.

**QR kodun fotoğrafı çekilirse ne olur?**
QR kod anahtarı içerdiği için o kişi sahte mesaj üretebilir. Ayrıca şifreli paketleri bir şekilde ele geçirebilirse onları da çözebilir. Böyle bir şüphe varsa Android'de **"Eşleşmeyi Sıfırla"**yı kullanın ve yeniden eşleştirin.

**Telefonum çalınırsa?**
Anahtar ve mesaj arşivi iOS Keychain ile Data Protection'ın koruması altındadır. Telefonun kilidini açamayan biri bunlara erişemez. Anahtar `THIS_DEVICE_ONLY` olarak saklandığı için yedeklerden başka bir cihaza geri yüklenemez.

**Kilit ekranında SMS görünüyor, bu güvenli mi?**
Bildirim telefonda çözüldükten sonra iOS tarafından gösterilir. Kilit ekranında görünmesini istemiyorsanız: **Ayarlar → Bildirimler → Önizlemeleri Göster → "Kilit Açıkken"**.

**Uygulamayı silersem ne olur?**
Mesaj arşivi silinir. iOS'ta Keychain kayıtları uygulama silindikten sonra da kalabilir. Yeniden kurduğunuzda aynı anahtar geri gelebilir.

**Kopyaladığım kod güvende mi?**
Panoya kopyalanan her şey gibi diğer uygulamalar tarafından okunabilir. Aynı Apple hesabına bağlı bir Mac'iniz varsa Evrensel Pano ile oraya da geçebilir. Kodu kullandıktan sonra panoda bırakmamaya özen gösterin.

---

## 9. Bilinen sınırlar

- **Yalnızca yeni SMS'ler** aktarılır. Eşleşmeden önceki mesajlar aktarılmaz.
- Şifrelenmeden önceki içeriği **2000 byte'ı aşan** çok uzun SMS'ler kısaltılır.
- iPhone'da **bildirimler kapalıysa** extension çalışmaz. Bu durumda uygulama kapalıyken gelen mesajlar alınamaz.
- Bazı Android üreticileri (Xiaomi, Samsung vb.) arka plandaki uygulamaları agresif kapatır. Uygulamadaki **"Pil Optimizasyonunu Kapat"** ile muaf tutun.
- `RECEIVE_SMS`, Google Play'de kısıtlı bir izindir. Kişisel kullanım ve APK ile kurulum için sorun yoktur, ancak Play Store'da yayınlamak için Google'dan ayrıca onay gerekir.
- Worker herkese açıktır. Adresini ve push token'ınızı bilen biri iPhone'unuza (çözülemeyen) bildirim gönderebilir ya da günlük istek kotasını doldurmaya çalışabilir.

---

## 10. Proje yapısı

```
sms-drop/
├── worker/                         # Cloudflare Worker (stateless, zero-log)
│   ├── src/index.ts                #   /relay ve /health
│   └── wrangler.jsonc              #   depolama yok, log kapalı
└── mobile/mobile/                  # Expo uygulaması (SDK 58, Expo Router)
    ├── src/
    │   ├── app/                    #   ekranlar
    │   │   ├── index.tsx           #     rol seçimi
    │   │   ├── sender.tsx          #     Gönderici (Android)
    │   │   ├── receiver/index.tsx  #     sohbet listesi (iPhone)
    │   │   ├── receiver/[thread].tsx #   sohbet ekranı
    │   │   ├── pairing.tsx         #     eşleştirme QR'ı
    │   │   └── settings.tsx
    │   ├── utils/
    │   │   ├── crypto.ts           #   AES-256-GCM şifreleme/çözme
    │   │   ├── messages.ts         #   payload, sohbet gruplama, kod tespiti
    │   │   ├── storage.ts          #   Keychain/SecureStore anahtarları
    │   │   └── inbox.ts            #   App Group inbox okuyucu
    │   └── state/
    │       ├── messageStore.ts     #   şifreli mesaj arşivi
    │       └── useReceiverSync.ts  #   bildirim/inbox senkronizasyonu
    ├── modules/sms-relay/          # Android native modül (Kotlin)
    │   └── android/src/main/java/expo/modules/smsrelay/
    │       ├── SmsReceiver.kt      #   SMS_RECEIVED yakalama
    │       ├── Relay.kt            #   payload, şifreleme, HTTP, durum
    │       ├── RelayWorker.kt      #   WorkManager yeniden deneme
    │       └── SecureConfig.kt     #   Keystore ile şifreli yapılandırma
    └── targets/notification-service/  # iOS Notification Service Extension (Swift)
        └── NotificationService.swift
```

---

## 11. Kurulum ve geliştirme

### Worker

```bash
cd worker
npm install
npm run typecheck
npm run deploy        # wrangler deploy
curl https://sms-drop-relay.smsdrop.workers.dev/health
```

### Mobil uygulama

Expo Go **kullanılmaz**. Native modüller nedeniyle development build gerekir.

```bash
cd mobile/mobile
npm install
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
npx expo start
```

`.env` dosyası:

```
EXPO_PUBLIC_WORKER_URL=https://sms-drop-relay.smsdrop.workers.dev
```

### Testler ve kontroller

```bash
cd mobile/mobile
npm test              # şifreleme + mesaj mantığı (Kotlin/Swift biçim uyumu dahil)
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

### SIM olmadan test (Android emülatörü)

```bash
adb emu sms send 5551234 "Doğrulama kodunuz: 482913"
```

Gönderici ekranındaki **"Test SMS Gönder"** butonu da gerçek SMS ile aynı yoldan geçer.
