# SMS Drop

Android telefona gelen SMS'leri (doğrulama kodları dahil) **uçtan uca şifreli** olarak diğer telefonuna (iPhone veya Android) aktaran, kişisel kullanım için tasarlanmış bir sistem.

- **Gönderici (Android, SIM takılı):** Gelen her SMS'i göndereni ve tüm içeriğiyle telefonda şifreler ve iletir. Uygulama kapalıyken de çalışır. SIM kart iPhone'daysa SMS Drop çalışmaz: iOS, uygulamaların gelen SMS'leri okumasına izin vermez.
- **Alıcı (iPhone veya Android):** Şifreyi **yalnızca kendi içinde** çözer. Bildirimde gönderen ve mesaj görünür; uygulamada mesajlar SMS uygulaması gibi göndericiye göre sohbetlere ayrılır, doğrulama kodları tek dokunuşla kopyalanır.
- **Sunucu (Cloudflare Worker):** Şifreli paketi Expo'nun push servisine iletir. **Veritabanı yok, log yok, mesajı okuyamaz.** Kötüye kullanıma karşı [hız sınırı](#hız-sınırı-limitleri) vardır: IP başına dakikada 20 istek, alıcı başına dakikada 10 bildirim.

> **Kısaca:** Şifreleme anahtarı yalnızca iki telefonunuzda bulunur ve internetten hiç geçmez. Aradaki bütün sunucular (Cloudflare, Expo, Apple) mesajın yalnızca şifreli hâlini görür.

---

## Android'e kurulum (APK)

SMS Drop, Google Play'de değildir. Android sürümü bu deponun **[Releases](https://github.com/SeAkman0/sms-drop/releases/latest)** sayfasında APK dosyası olarak yayımlanır. APK'yı yalnızca bu sayfadan indirin; başka bir yerden gelen APK değiştirilmiş olabilir. iPhone'a APK kurulmaz.

> Menü ve düğme adları Android sürümüne ve telefon markasına (Samsung, Xiaomi vb.) göre biraz farklı olabilir.

### 1. APK'yı indirin

1. Android telefonda tarayıcıyla [Releases](https://github.com/SeAkman0/sms-drop/releases/latest) sayfasını açın.
2. En son sürümün altındaki **Assets** bölümünden `.apk` uzantılı dosyaya dokunun.
3. Chrome **"Bu dosya türü cihazınıza zarar verebilir"** derse **"Yine de indir"**e dokunun. Bu uyarı yalnızca dosyanın APK olduğu için çıkar; Chrome her APK'da bunu gösterir.
4. *(İsteğe bağlı)* Sürüm notlarında bir **SHA-256** değeri varsa, indirdiğiniz dosyanın özetini bilgisayarda `certutil -hashfile dosya.apk SHA256` (Windows) ya da `shasum -a 256 dosya.apk` (macOS/Linux) ile hesaplayıp karşılaştırın. Değerler aynıysa dosya yolda değişmemiştir.

### 2. Bilinmeyen kaynaktan yüklemeye izin verin

1. İndirme bildirimine ya da **Dosyalar → İndirilenler** içindeki APK'ya dokunun.
2. **"Güvenliğiniz için telefonunuzun bu kaynaktan bilinmeyen uygulamaları yüklemesine izin verilmiyor"** uyarısı çıkarsa **Ayarlar**'a dokunun.
3. **"Bu kaynaktan izin ver"** seçeneğini açın ve geri dönün.
4. **Yükle**'ye dokunun.

Bu izin yalnızca APK'yı açtığınız uygulama (Chrome ya da Dosyalar) için verilir. Kurulumdan sonra aynı ekrandan tekrar kapatabilirsiniz.

### 3. Play Protect uyarısı

#### Neden çıkıyor?

Google Play Protect, Play Store dışından kurulan her uygulamayı tarar. SMS Drop'ta iki sebeple uyarı çıkar:

- **Uygulama Google'ın tanıdığı bir uygulama değildir.** Play Store'da yayımlanmadığı ve az sayıda kişi tarafından kurulduğu için Google'ın elinde bu uygulama hakkında bilgi yoktur. Bu durumda Play Protect **"Bu uygulamayı tanımıyor"** der.
- **SMS okuma izni (`RECEIVE_SMS`) ister.** SMS Drop'un tek işi gelen SMS'leri iletmek olduğu için bu izin şarttır. Ancak banka doğrulama kodlarını çalan zararlı uygulamalar da aynı izni kullanır. Bu yüzden Google, internetten (tarayıcı, mesajlaşma uygulaması, dosya yöneticisi) indirilip SMS izni isteyen uygulamalara karşı daha sert davranır. Bazı ülkelerde ve telefonlarda kurulumu tamamen engelleyebilir.

Uyarı, uygulamada zararlı kod bulunduğu anlamına **gelmez**. Uygulamanın kaynağı bilinmediği ve hassas bir izin istediği için çıkar. Uygulamanın SMS'lerle ne yaptığını [kaynak koddan](#10-android-iletim-hattı) ve [hangi verilerin nerede tutulduğundan](#9-veriler-nerede-tutulur-nerede-tutulmaz) kendiniz doğrulayabilirsiniz.

#### Nasıl geçilir?

Telefonunuzda hangi uyarı çıktıysa ona göre ilerleyin:

**a) "Play Protect bu uygulamayı tanımıyor" / "Güvenli olmayan uygulama engellendi"**

1. **"Diğer ayrıntılar"** (ya da **"Ayrıntılar"**) bağlantısına dokunun.
2. **"Yine de yükle"**ye dokunun.
3. "Uygulama taranmak üzere gönderilsin mi?" sorulursa iki seçenek de kurulumu etkilemez. **Gönder** derseniz APK dosyası Google'a incelenmek üzere gönderilir; dosyada sizin verileriniz bulunmaz.

**b) "Yine de yükle" seçeneği yok, kurulum tamamen engelleniyor**

Play Protect taramasını kurulum süresince kapatın:

1. **Play Store**'u açın → sağ üstteki **profil resminize** dokunun → **Play Protect**.
2. Sağ üstteki **⚙️ (Ayarlar)** simgesine dokunun.
3. **"Uygulamaları Play Protect ile tara"** seçeneğini kapatın.
4. APK'yı yeniden açıp kurun.
5. Kurulum bitince aynı ekrana dönüp taramayı **tekrar açın**. Play Protect bu uygulama için bir uyarı gösterirse **Kaldır**'ı seçmeyin.

Taramayı kapatmak istemiyorsanız APK'yı bilgisayardan USB ile de kurabilirsiniz: telefonda **Geliştirici seçenekleri → USB hata ayıklama**'yı açın ve bilgisayarda `adb install dosya.apk` çalıştırın.

### 4. "Kısıtlanmış ayar" uyarısı (Android 13 ve üzeri)

Bazı telefonlar, internetten indirilen uygulamaların SMS izni almasını ilk seferde engeller. İzin ekranında **"Kısıtlanmış ayar"** ya da **"Güvenliğiniz için bu ayar şu anda kullanılamıyor"** yazar veya izin gri görünür. Çözmek için:

1. **Ayarlar → Uygulamalar → SMS Drop**'u açın.
2. Sağ üstteki **⋮** menüsüne dokunun → **"Kısıtlanmış ayarlara izin ver"** → telefon şifrenizi girin.
3. SMS Drop'a dönüp izni yeniden verin.

> **⋮** menüsü, izni en az bir kez vermeye çalıştıktan sonra görünür.

### 5. İlk açılış

Uygulamayı açın, tanıtımı ve kullanım koşullarını okuyup onaylayın, sonra **Gönderici**'yi seçin. Ardından şu adımları izleyin: kamera ve SMS izinleri → (isteğe bağlı) **Rehber İzni Ver** → **Pil Optimizasyonunu Kapat** → alıcı telefondaki QR'ı okutun.

### Güncelleme

Yeni sürümü aynı şekilde Releases sayfasından indirip kurun. Eski sürüm silinmeden üzerine güncellenir ve eşleşme korunur. **"Uygulama yüklenmedi"** hatası alırsanız telefonda farklı imzalı bir sürüm vardır (bkz. [Sorun giderme](#18-sorun-giderme)).

---

## İçindekiler

0. [Android'e kurulum (APK)](#androide-kurulum-apk)
1. [Sistem nasıl çalışır?](#1-sistem-nasıl-çalışır)
2. [Bileşenler](#2-bileşenler)
3. [Tehdit modeli](#3-tehdit-modeli)
4. [Anahtarlar](#4-anahtarlar)
5. [Eşleştirme](#5-eşleştirme)
6. [Şifreleme](#6-şifreleme)
7. [Şifre çözme](#7-şifre-çözme)
8. [Cihazda saklama](#8-cihazda-saklama)
9. [Veriler nerede tutulur, nerede tutulmaz?](#9-veriler-nerede-tutulur-nerede-tutulmaz)
10. [Android iletim hattı](#10-android-iletim-hattı)
11. [Cloudflare Worker](#11-cloudflare-worker)
12. [Kullanım limitleri](#12-kullanım-limitleri)
13. [Güvenlik SSS](#13-güvenlik-sss)
14. [Bilinen sınırlar](#14-bilinen-sınırlar)
15. [Proje yapısı](#15-proje-yapısı)
16. [Kurulum ve dağıtım](#16-kurulum-ve-dağıtım)
17. [Testler ve kontroller](#17-testler-ve-kontroller)
18. [Sorun giderme](#18-sorun-giderme)
19. [Lisans](#19-lisans)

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
    Note over A: SmsReceiver yakalar (uygulama kapalı olsa bile)<br/>{v, id, gönderen, metin, saat} → AES-256-GCM ile şifreler
    A->>W: POST /relay {expoPushToken, encryptedPayload, iv}
    Note over W: Biçimi doğrular, hiçbir şey kaydetmez
    W->>E: Push isteği (şifreli veri + sabit yedek metin)
    E->>APNs: Push
    APNs->>N: Push (mutable-content: 1)
    Note over N: Anahtarı Keychain'den okur, şifreyi çözer<br/>Başlık = "AKBANK", metin = SMS
    N-->>I: Şifreli kopyayı App Group "inbox"a bırakır
    Note over I: Açılınca inbox'ı okur, çözer,<br/>sohbetlere ekler (cihazda şifreli arşiv)
```

Adım adım:

1. **SMS gelir.** Android'deki `SmsReceiver`, sistemin `SMS_RECEIVED` yayınını alır. Bu alıcı manifest'te kayıtlı olduğu için uygulama kapalıyken bile Android onu uyandırır. Çok parçalı (uzun) SMS'ler gönderene göre birleştirilip tek mesaj yapılır.
2. **Telefonda şifrelenir.** `{v, id, from, body, ts}` JSON'u, eşleştirmede alınan 256 bit anahtarla AES-256-GCM kullanılarak şifrelenir.
3. **Worker'a gönderilir.** Telefondan çıkan tek şey `push token + şifreli veri + IV`'dir. İnternet yoksa şifreli paket kuyruğa alınır ve bağlantı gelince gönderilir.
4. **Worker iletir.** Biçimi doğrular ve paketi Expo Push API'ye aktarır. Hiçbir şey kaydetmez.
5. **Expo → Apple / Google → alıcı telefon.** Bildirim alıcı telefona ulaşır (iPhone'a APNs, Android'e FCM üzerinden).
6. **Alıcı telefon bildirimi çözer.** iPhone'da bildirim ekrana gelmeden önce iOS, bizim **Notification Service Extension**'ımızı çalıştırır. Extension anahtarı Keychain'den okur, şifreyi çözer, başlığı gönderen, metni SMS içeriği yapar. Alıcı Android ise aynı işi `RelayMessagingService` ile yapar (bkz. [Android alıcıda](#android-alıcıda)).
7. **Sohbetlere eklenir.** Extension, şifreli paketin bir kopyasını uygulamayla paylaşılan klasöre (App Group) bırakır. Uygulama açıldığında bu paketleri çözer, göndericiye göre sohbetlere ekler ve paketleri siler.

---

## 2. Bileşenler

| Bileşen | Teknoloji | Görev | Kaynak |
|---|---|---|---|
| Gönderici uygulaması | Expo (React Native) + Kotlin native modül | SMS yakalama, şifreleme, iletim, yeniden deneme | `mobile/modules/sms-relay` |
| Alıcı uygulaması | Expo (React Native) | Eşleştirme QR'ı, sohbetler, şifreli arşiv | `mobile/src` |
| Bildirim eklentisi | Swift, `CryptoKit` | Push'u bildirim gösterilmeden önce çözmek | `mobile/targets/notification-service` |
| Android bildirim çözücü | Kotlin, `javax.crypto` | Alıcı Android'de aynı işi yapmak | `mobile/modules/sms-relay` (`RelayMessagingService.kt`) |
| Röle sunucusu | Cloudflare Worker (TypeScript) | Doğrulayıp Expo Push'a aktarmak | `worker/src/index.ts` |
| Push altyapısı | Expo Push Service + Apple APNs / Google FCM | Alıcı telefona teslim | (dış servis) |

Tek bir Expo uygulaması iki rolü de içerir. İlk açılışta rol seçilir: **Gönderici** yalnızca Android'de seçilebilir (iOS arka planda SMS okumaya izin vermez), **Alıcı** her iki platformda da çalışır ama iPhone için tasarlanmıştır.

---

## 3. Tehdit modeli

### Neye karşı korur?

| Saldırgan | Ne görebilir? | Ne yapamaz? |
|---|---|---|
| Ağı dinleyen biri (Wi-Fi, operatör) | TLS ile korunan trafiğin varlığı | İçeriği, göndereni okuyamaz |
| Cloudflare / Worker | Push token, şifreli veri, IV, istek zamanı | Çözemez, değiştiremez, sahte mesaj üretemez |
| Expo Push Service | Push token, şifreli veri, sabit "Yeni SMS" metni (alıcı Android'de metin de yok) | Çözemez, değiştiremez |
| Apple APNs | Cihaz token'ı, şifreli veri, zaman | Çözemez, değiştiremez |
| Push token'ı ele geçiren biri | — | Alıcı telefona **çözülebilir** bildirim gönderemez; gönderdikleri reddedilir |

### Neye karşı korumaz?

- **Kilidi açık ve ele geçirilmiş bir telefon.** Kilidi açık alıcı telefonda mesajlar okunabilir.
- **QR kodun fotoğrafı.** QR, anahtarın kendisini içerir (bkz. [Eşleştirme](#5-eşleştirme)). Sızdığından şüpheleniliyorsa alıcı telefonda **Anahtarı Yenile** ile eski anahtar geçersiz kılınır.
- **Üst veri (metadata).** Bir bildirimin hangi cihaza, hangi saatte gönderildiği aradaki servislerce görülebilir. Mesaj sayısı ve zamanlaması gizlenmez.
- **Kilit ekranı.** Çözülen bildirim, iOS ayarlarına göre kilit ekranında görünebilir.

---

## 4. Anahtarlar

Sistemde üç ayrı anahtar vardır ve **hiçbiri sunucuya gitmez.**

| Anahtar | Boyut | Nerede üretilir? | Nerede saklanır? | Ne işe yarar? |
|---|---|---|---|---|
| **Eşleşme anahtarı** (`receiver.secretKey`) | 256 bit | iPhone, `expo-crypto` (`SecRandomCopyBytes`) | iPhone: Keychain, App Group erişim grubu, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`.<br/>Android: `expo-secure-store` + native modülün şifreli deposu | SMS'leri şifrelemek / çözmek |
| **Arşiv anahtarı** (`receiver.storageKey`) | 256 bit | iPhone, `expo-crypto` | iPhone Keychain, yalnızca uygulama, `WHEN_UNLOCKED_THIS_DEVICE_ONLY` | `messages.enc` arşivini şifrelemek |
| **Keystore anahtarı** (`sms_relay_config_key`) | 256 bit | Android Keystore (donanım destekli olabilir) | Android Keystore, **dışarı aktarılamaz** | Native modüldeki eşleşme bilgisini şifrelemek |

```mermaid
flowchart LR
    subgraph iPhone
        K1[Eşleşme anahtarı<br/>Keychain · App Group]
        K2[Arşiv anahtarı<br/>Keychain · yalnızca uygulama]
        NSE[Bildirim eklentisi]
        APP[Uygulama]
        ARC[(messages.enc)]
        K1 --> NSE
        K1 --> APP
        K2 --> APP
        APP --> ARC
    end
    subgraph Android
        SS[expo-secure-store<br/>sender.pairing]
        KS[Keystore anahtarı] --> CFG[(sms_relay_config<br/>şifreli)]
        RX[SmsReceiver] --> CFG
    end
    K1 -. QR kod / kamera .-> SS
    K1 -. QR kod / kamera .-> CFG
```

Önemli ayrıntılar:

- Eşleşme anahtarı App Group erişim grubunda tutulur ki **bildirim eklentisi** de okuyabilsin. "İlk kilit açılışından sonra" erişilebilir olması, telefon kilitliyken gelen bildirimlerin de çözülebilmesini sağlar.
- Arşiv anahtarı ise eklentiyle **paylaşılmaz**. Eklenti arşivi okuyamaz, yalnızca inbox'a şifreli paket bırakabilir.
- `THIS_DEVICE_ONLY` sayesinde Keychain kayıtları yedekten başka bir cihaza geri yüklenmez.
- Eski sürümlerde App Group'suz kaydedilmiş bir anahtar varsa, uygulama ilk açılışta onu paylaşılan alana taşır (`src/utils/storage.ts → loadReceiverKey`).

---

## 5. Eşleştirme

Eşleştirme, iki telefonun aynı gizli anahtarı **internet kullanmadan** paylaşmasını sağlar.

1. Alıcı telefonda **Alıcı → Eşleştir** açılır. Uygulama:
   - Eşleşme anahtarını Keychain'den okur, yoksa üretip kaydeder.
   - Bildirim izni ister ve Expo'dan **push token** alır (`ExponentPushToken[…]`).
2. Alıcı telefon ekranda şu JSON'u içeren bir **QR kod** gösterir (hata düzeltme seviyesi `M`):
   ```json
   { "expoPushToken": "ExponentPushToken[...]", "secretKey": "<Base64, 32 byte>", "platform": "ios" | "android" }
   ```
   `platform`, göndericinin push'u nasıl isteyeceğini belirler (bkz. [`POST /relay`](#post-relay)). Bu alan olmayan eski QR'lar `ios` gibi işlenir.
3. Android **Gönderici** ekranında QR'ı **kamerayla** okur ve doğrular:
   - Token `^ExponentPushToken\[[^\]]+\]$` biçiminde olmalı.
   - Anahtar Base64 çözüldüğünde tam 32 byte olmalı.
4. Android iki değeri iki yere yazar:
   - `expo-secure-store` (`sender.pairing`): Arayüzün kullandığı kopya.
   - Native modülün deposu (`SecureConfig`): Uygulama kapalıyken `SmsReceiver`'ın kullandığı kopya. Keystore anahtarıyla AES-256-GCM şifrelenmiş olarak `SharedPreferences`'ta durur.

Anahtar bir telefondan diğerine **yalnızca ışıkla, kamera üzerinden** aktarılır. Hiçbir sunucuya gönderilmez, hiçbir yerde log'lanmaz, panoya da hiç düşmez. (Panodan eşleştirme bilinçli olarak yoktur: panodaki veriyi klavyeler, pano geçmişi ve senkronizasyon özellikleri okuyabilir. Emülatörde test için AVD ayarlarında arka kamerayı bilgisayarın web kamerasına (`Webcam0`) bağlayıp QR'ı ona gösterin.)

> ⚠️ QR kod anahtarın kendisini içerir. Fotoğrafını çektirmeyin, ekran görüntüsünü paylaşmayın.

### Anahtarı yenileme

Alıcı telefonda **Eşleştir → Anahtarı Yenile** yeni bir eşleşme anahtarı üretir ve QR'ı onunla yeniler:

1. Inbox'ta ve Bildirim Merkezi'nde bekleyen şifreli mesajlar önce **eski anahtarla** çözülüp arşive alınır.
2. Eski anahtar Keychain'den silinir (eski sürümden kalan App Group'suz kopya dahil), yerine yenisi yazılır.
3. Eski QR'ı okutmuş her cihaz bundan sonra çözülemeyen paketler gönderir. Bildirim eklentisi bunları "Çözülemeyen mesaj" olarak gösterir, arşive eklenmezler.

Arşiv ayrı bir anahtarla (`receiver.storageKey`) şifrelendiği için daha önce alınmış mesajlar etkilenmez. Yenilemeden sonra meşru göndericide **Eşleşmeyi Sıfırla** deyip yeni QR'ı okutun. Gönderici, alıcının anahtarı değiştirdiğini kendisi fark edemez; Expo push'u kabul ettiği sürece durum "İletildi" görünür.

> Yenileme push token'ı değiştirmez (token cihaza ve kuruluma bağlıdır). Eski QR'a sahip biri hâlâ bildirim tetikleyebilir, ama içerik üretemez ve okuyamaz.

**Yeniden eşleştirme gerektiren durumlar:** Alıcı telefona yeni bir derleme türü kurmak (ör. development build'den TestFlight'a geçmek) push token'ı değiştirir. Android uygulamasını kaldırıp kurmak da eşleşme bilgisini siler. Her iki durumda QR'ı yeniden okutun.

---

## 6. Şifreleme

### Kullanılan algoritma

| Özellik | Değer |
|---|---|
| Algoritma | **AES-256-GCM** (kimlik doğrulamalı şifreleme, AEAD) |
| Anahtar | 256 bit, cihazda güvenli rastgele sayı üreteciyle |
| IV (nonce) | 96 bit (12 byte), **her mesaj için yeni ve rastgele** |
| Doğrulama etiketi (tag) | 128 bit (16 byte) |
| Ek doğrulanan veri (AAD) | Yok |
| Çıktı biçimi | `encryptedPayload = Base64(ciphertext ‖ tag)`, `iv = Base64(iv)` |
| Metin kodlaması | UTF-8 |

**Neden GCM?** GCM hem gizlilik hem bütünlük sağlar. Şifreli veride **tek bir bit** değiştirilse bile çözme başarısız olur. Yani aradaki biri mesajı okuyamaz, değiştiremez ve sahte mesaj üretemez.

**Neden her seferinde yeni IV?** Aynı kodu iki kez gönderseniz bile şifreli halleri tamamen farklı görünür. Dışarıdan bakan biri iki mesajın aynı olduğunu anlayamaz. GCM'de aynı anahtarla aynı IV'nin iki kez kullanılması güvenliği bozar; 96 bitlik rastgele IV'de bunun olasılığı, kişisel kullanımdaki mesaj sayılarında ihmal edilebilir düzeydedir.

### Şifrelenen içerik (payload v2)

```json
{ "v": 2, "id": "3f2c…-uuid", "from": "+905551112233", "name": "Ahmet Yılmaz", "body": "Akşam görüşelim", "ts": 1764000000000 }
```

| Alan | Anlamı |
|---|---|
| `v` | Payload sürümü. Şu an `2`. |
| `id` | Rastgele UUID. Aynı mesajın arşive iki kez eklenmesini önler. |
| `from` | Gönderen (numara ya da "AKBANK" gibi başlık). Sohbet gruplama buna göre yapılır. |
| `name` | **İsteğe bağlı.** Gönderen Android rehberinde kayıtlıysa kişi adı. Kayıtlı değilse, rehber izni yoksa ya da gönderen alfanümerikse alan hiç bulunmaz. |
| `body` | SMS'in tamamı (çok parçalılar birleştirilmiş). |
| `ts` | SMS'in Android'e ulaştığı zaman (ms). |

`name` sonradan eklenen isteğe bağlı bir alan olduğu için sürüm `2` olarak kaldı: eski alıcı sürümleri bu alanı yok sayıp numarayı gösterir, eski Android sürümleri alanı hiç göndermez.

`from`, `name`, `body` ve `ts` **şifreli içeriğin içindedir.** Sunucular göndereni ve rehberdeki kişi adını da göremez.

**Boyut sınırı.** Şifrelenmeden önceki JSON en fazla **2000 byte** olabilir. Hesap şöyle:

```
2000 byte JSON  + 16 byte tag  = 2016 byte  → Base64 ≈ 2688 karakter
+ IV (16 karakter) + push token + JSON çerçevesi ≈ 2,8 KB
→ Worker sınırı (4096 byte) ve APNs sınırı (4 KB) içinde kalır
```

Daha uzun SMS'lerde `body`, UTF-8 karakter sınırlarına dikkat edilerek (harf ortadan bölünmeden) kısaltılır ve sonuna `… [kısaltıldı]` eklenir. JSON hâlâ sığmıyorsa bütçe 200'er byte azaltılarak tekrar denenir (`Relay.kt → RelayPayload.build`).

### Şifreleme adımları

1. Payload JSON'u UTF-8 byte'larına çevrilir.
2. `SecureRandom` ile 12 byte'lık IV üretilir.
3. `AES/GCM/NoPadding` ile 128 bit tag kullanılarak şifrelenir. Çıktı `ciphertext ‖ 16 byte tag` olur.
4. Çıktı ve IV Base64'e (satır sonu olmadan) çevrilir ve Worker'a gönderilir.

**Android, Kotlin** (`modules/sms-relay/.../Relay.kt`):

```kotlin
val iv = ByteArray(12).also { random.nextBytes(it) }          // SecureRandom
val cipher = Cipher.getInstance("AES/GCM/NoPadding")
cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
val ciphertext = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8)) // ciphertext ‖ tag
// encryptedPayload = Base64(ciphertext), iv = Base64(iv)
```

**TypeScript** (`src/utils/crypto.ts`, `@noble/ciphers`). Uygulama içi arşiv ve testler bunu kullanır:

```ts
export function encryptMessage(text: string, secretKey: string): EncryptedMessage {
  const iv = getRandomBytes(12);
  const ciphertext = gcm(decodeKey(secretKey), iv).encrypt(utf8Encode(text)); // ciphertext ‖ tag
  return { encryptedPayload: bytesToBase64(ciphertext), iv: bytesToBase64(iv) };
}
```

> Hermes'in bazı sürümlerinde `TextEncoder`/`TextDecoder` bulunmadığı için UTF-8 dönüşümü `crypto.ts` içinde elle yapılır.

### Platformlar arası uyumluluk

Üç platform (Kotlin `javax.crypto`, Swift `CryptoKit`, TypeScript `@noble/ciphers`) **birebir aynı biçimi** kullanır:

| | Kotlin | Swift | TypeScript |
|---|---|---|---|
| Tag konumu | Şifreli metnin sonunda | `SealedBox(ciphertext:, tag:)` ile ayrı verilir | Şifreli metnin sonunda |
| Base64 | `NO_WRAP` (satır sonu yok) | Standart | Standart (`btoa`/`atob`) |

Bu uyumluluk `src/utils/__tests__/crypto.test.ts` içindeki testlerle doğrulanır.

---

## 7. Şifre çözme

Şifre **yalnızca alıcı telefonda** çözülür. iPhone'da iki yerde:

1. **Bildirim eklentisi** (`targets/notification-service/NotificationService.swift`): Bildirimde gönderen ve metni göstermek için.
2. **Uygulama** (`src/utils/crypto.ts`): Mesajı sohbete eklemek için.

### Bildirim eklentisinde

```mermaid
flowchart TD
    P[Push gelir<br/>mutable-content: 1] --> D{userInfo.body içinde<br/>encryptedPayload + iv var mı?}
    D -- Hayır --> F[Bildirim olduğu gibi gösterilir]
    D -- Evet --> S[Şifreli paket App Group/inbox'a yazılır]
    S --> K{Keychain'den<br/>anahtar okunabildi mi?}
    K -- Hayır --> FB["Yedek metin: 'Yeni SMS / Görüntülemek için dokun'"]
    K -- Evet --> G{AES-GCM tag<br/>doğrulandı mı?}
    G -- Hayır --> FB
    G -- Evet --> OK[Başlık = kişi adı ya da gönderen<br/>Alt başlık = numara, ad varsa<br/>Metin = SMS<br/>threadIdentifier = gönderen anahtarı]
```

1. Expo, push'taki `data` alanını APNs yükünde `userInfo["body"]` altına koyar. Eklenti `encryptedPayload` ve `iv`'yi oradan alır.
2. Şifreli paket (çözülmüş hâli **değil**) App Group'taki `inbox/<UUID>.json` dosyasına yazılır.
3. Anahtar Keychain'den okunur: `kSecAttrAccount = "receiver.secretKey"`, `kSecAttrAccessGroup = "group.com.samieren.smsdrop"`. Değer Base64 çözüldüğünde 32 byte olmalıdır.
4. Son 16 byte tag, geri kalanı şifreli metindir. `AES.GCM.open` tag'i doğrulayamazsa mesaj **reddedilir**.
5. Çıkan JSON `v: 2` ise metin `body` olur. Pakette `name` varsa başlık kişi adı, alt başlık numara (`from`); yoksa başlık `from` olur. Bildirimler, Bildirim Merkezi'nde numaraya göre gruplanır.
6. iOS eklentiye kısa bir süre tanır. Süre dolarsa (`serviceExtensionTimeWillExpire`) o ana kadarki içerik gösterilir.

### Android alıcıda

Android'de bildirim eklentisi yoktur. Onun yerine `modules/sms-relay` içindeki `RelayMessagingService` aynı işi yapar:

1. Eşleştirme QR'ında `platform: "android"` olduğu için gönderici Worker'a `dataOnly: true` gönderir. Push başlıksız gider, FCM onu **data mesajı** olarak teslim eder. Başlıklı push'u Android, uygulama arka plandayken kodumuzu çalıştırmadan kendisi gösterirdi.
2. Data mesajı uygulama kapalıyken de FCM servisini uyandırır. `RelayMessagingService`, expo-notifications'ın servisini genişletir ve manifest'te ondan yüksek öncelikle kayıtlıdır.
3. Anahtar, native modülün Keystore korumalı deposundan (`SecureConfig`, `receiverKey`) okunur. Uygulama, alıcı anahtarını her açılışta ve anahtar yenilendiğinde oraya da yazar (iOS'taki App Group Keychain kopyasının karşılığı).
4. Çözme, başlık/alt satır/metin kuralları ve "Çözülemeyen mesaj" yedeği iOS eklentisiyle aynıdır. Bildirim "Doğrulama Kodları" (`default`) kanalında gösterilir.
5. Bildirimin `data` alanı (şifreli paket) korunur. Bildirime dokununca sohbetin açılması ve mesajın arşive alınması iOS'taki gibi uygulamada yapılır.

```swift
let combined = Data(base64Encoded: encryptedPayload)!          // ciphertext ‖ tag
let box = try AES.GCM.SealedBox(
  nonce: AES.GCM.Nonce(data: Data(base64Encoded: iv)!),
  ciphertext: combined.prefix(combined.count - 16),
  tag: combined.suffix(16)
)
let plaintext = try AES.GCM.open(box, using: key)               // tag doğrulanmazsa hata
```

### Uygulamada

Uygulama mesajları üç yoldan toplar (`src/state/useReceiverSync.ts`):

| Durum | Kaynak |
|---|---|
| Uygulama açıkken bildirim gelirse | Bildirim dinleyicisi (`addNotificationReceivedListener`) |
| Uygulama kapalıyken gelenler | Eklentinin bıraktığı `inbox/*.json` dosyaları + Bildirim Merkezi'nde duran bildirimler |
| Bildirime dokunulursa | Mesaj eklenir ve ilgili sohbet açılır |

Her pakette şu adımlar izlenir:

1. Eşleşme anahtarıyla çözülür. **Bu cihazın anahtarıyla şifrelenmemiş paketler sessizce yok sayılır.**
2. `id`'ye göre tekrar kontrolü yapılır. Aynı mesaj birden fazla yoldan gelse de arşive bir kez girer.
3. Mesaj göndericiye göre sohbete eklenir ve arşiv şifrelenip diske yazılır.
4. İşlenen inbox dosyaları silinir.

**Kişi adı ve profil:** Sohbet listesinde ve sohbet başlığında, sohbetteki **en yeni** mesajın kişi adı gösterilir; ad yoksa numara. Sohbet başlığında ad varsa altında numara da yazar. Başlığa dokununca **kişi profili** açılır: büyük avatar, ad, altında numara, mesaj sayısı, ilk ve son mesaj tarihi; numaralarda **Numarayı Kopyala** ve **Ara**, her durumda **Sohbeti Sil**. Sohbetler numaraya göre gruplandığı için kişinin adı değişse de sohbet bölünmez; adsız eski mesajlar aynı sohbette kalır.

```ts
export function decryptMessage(encryptedPayload: string, iv: string, secretKey: string): string {
  const plaintext = gcm(decodeKey(secretKey), base64ToBytes(iv)).decrypt(base64ToBytes(encryptedPayload));
  return utf8Decode(plaintext); // tag doğrulanmazsa decrypt() hata fırlatır
}
```

**Sohbet gruplama** (`threadKey`): Telefon numaraları boşluk, tire, parantez atılıp **son 10 haneye** göre eşlenir (`+90 532…` ile `0532…` aynı sohbete düşer). "AKBANK", "Turkcell" gibi başlıklar büyük/küçük harf duyarsız eşlenir. Swift tarafında aynı kural bildirim gruplaması için kullanılır.

**Kod tespiti** (`extractOtp`): Mesajda "kod, şifre, OTP, doğrulama, onay, verification, PIN…" gibi bir anahtar kelime varsa, ilk 4–8 haneli sayı doğrulama kodu kabul edilir ve tek dokunuşla kopyalanabilir.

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

## 8. Cihazda saklama

### iPhone: mesaj arşivi (`messages.enc`)

Sohbetler uygulamanın `Documents` klasöründe tek bir şifreli dosyada durur:

```json
{ "encryptedPayload": "<Base64>", "iv": "<Base64>" }
```

- İçerik `{ messages: [...], lastRead: {...} }` JSON'udur ve **arşiv anahtarıyla** AES-256-GCM şifrelenir.
- Her yazmada yeni IV üretilir. Yazmalar sıraya alınır, aynı anda iki yazma olmaz.
- Arşiv anahtarı silinirse ya da dosya başka cihaza taşınırsa arşiv açılamaz; uygulama boş arşivle başlar.

### iPhone: inbox (App Group)

`group.com.samieren.smsdrop` kapsayıcısındaki `inbox/` klasörü, eklentiyle uygulama arasındaki geçici kuyruktur. Yalnızca **şifreli** paket ve alınma zamanı içerir. Uygulama açıldığında işlenip silinir; bozuk dosyalar da silinir.

### Android: eşleşme bilgisi

| Depo | İçerik | Koruma |
|---|---|---|
| `expo-secure-store` → `sender.pairing` | Push token + eşleşme anahtarı | Android Keystore ile şifreli |
| `SharedPreferences: sms_relay_config` | `Base64(iv):Base64(ciphertext)` biçiminde, içinde Worker adresi + push token + anahtar | Keystore'daki `sms_relay_config_key` ile AES-256-GCM |
| `SharedPreferences: sms_relay_status` | Son iletim zamanı ve sonuç kodu | Şifresiz; **içerik ve gönderen yok** |

---

## 9. Veriler nerede tutulur, nerede tutulmaz?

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
- Tek bağlı servis Cloudflare'in **hız sınırlayıcısıdır** (`ratelimits`). Sayaçları lokasyon başına bellekte tutar ve en fazla 60 sn yaşatır. Anahtar olarak ham IP ya da push token değil, **SHA-256 özeti** verilir (bkz. [Hız sınırı](#hız-sınırı)).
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
| **İki telefon** | Kullanım koşulları onayı | Yalnızca kabul edilen metin sürümü ve tarihi (`consent.version`, `consent.acceptedAt`), `expo-secure-store` ile. Sunucuya gönderilmez. |

Mesajları istediğiniz zaman silebilirsiniz:

- **Sohbet silme:** Uzun basın veya sohbet ekranında "Sil".
- **Tüm mesajları silme:** Ayarlar → "Tüm Mesajları Sil".
- **Eşleşmeyi sıfırlama:** Android'de anahtarı siler, bekleyen kuyruğu iptal eder ve iletimi durdurur.

---

## 10. Android iletim hattı

```mermaid
flowchart TD
    R[SMS_RECEIVED yayını] --> M[Parçalar gönderene göre birleştirilir]
    M --> C{Eşleşme var mı?}
    C -- Hayır --> NC[Durum: not_configured]
    C -- Evet --> E[Numara rehberde aranır<br/>Payload üretilir ve şifrelenir]
    E --> B{Yayının ilk 4 sn'si<br/>içinde mi?}
    B -- Hayır --> Q[WorkManager kuyruğu]
    B -- Evet --> S[POST /relay<br/>4 sn bağlantı + 4 sn okuma]
    S -- 2xx --> OK[Durum: ok]
    S -- Ağ hatası / geçici hata --> Q
    S -- Kalıcı hata --> F[Durum: hata kodu]
    Q --> W[İnternet gelince tekrar dene<br/>15 sn'den başlayan üstel bekleme]
    W -- Başarılı --> OK
    W -- 8. denemede de başarısız --> F
```

- **Uygulama kapalıyken çalışma:** `SmsReceiver` manifest'te kayıtlıdır (`priority=999`, yalnızca `BROADCAST_SMS` izinli sistem gönderebilir). Android, uygulama kapalı olsa da bu alıcıyı uyandırır. JS motoru hiç çalışmaz; her şey Kotlin tarafında olur.
- **Rehber araması:** `READ_CONTACTS` izni verilmişse gönderen numarası `ContactsContract.PhoneLookup` ile rehberde aranır. Android'in eşleştirmesi kayıt biçimine ve cihazın ülke ayarına bağlı olduğundan (ör. `+90555…` ile gelen SMS, `0555…` olarak kayıtlı kişiyi bulamayabilir) numara sırayla şu biçimlerde denenir: olduğu gibi, SIM ülkesine göre uluslararası biçim (`+90…`), `0` + son 10 hane, son 10 hane. Kişi bulunursa adı (en fazla 100 karakter) payload'a `name` olarak eklenir. İzin isteğe bağlıdır; verilmezse ya da gönderen "AKBANK" gibi harf içeriyorsa arama yapılmaz. Kişi adı Android'de **hiçbir yere kaydedilmez**, yalnızca o mesajın şifreli paketine girer (`Relay.kt → ContactLookup`).
- **Zaman bütçesi:** Yayın alıcıları kısa süre çalışabildiği için `goAsync()` kullanılır. İlk 4 saniye içinde doğrudan gönderim denenir; süre aşılırsa kalan mesajlar doğrudan kuyruğa yazılır.
- **Geçici hatalar** (yeniden denenir): Ağ hatası, Worker'ın hız sınırı (`429 rate_limited`), ya da 5xx yanıtla gelen `upstream_error`, `internal_error`, `MessageRateExceeded`.
- **Hız sınırı uyarısı:** Worker `429 rate_limited` dönerse durum `rate_limited_queued` olur ve Android'de bir sistem bildirimi çıkar ("SMS iletimi gecikiyor"). Bildirim sabit kimlikle yerinde güncellenir, art arda çıkmaz. Sonraki ilk başarılı iletimde kendiliğinden kalkar. Mesaj 8 denemede de iletilemezse ayrı ve kalıcı bir "SMS iletilemedi" bildirimi çıkar. Bildirimlerde SMS içeriği ve gönderen **yer almaz** (`RelayAlerts.kt`). Bildirim izni isteğe bağlıdır; verilmezse uyarı yalnızca Gönderici ekranında görünür.
- **Kalıcı hatalar** (denenmez): `DeviceNotRegistered`, `invalid_token` vb. Gönderici ekranında durum olarak görünür; `DeviceNotRegistered` genelde alıcı telefonda uygulamanın silindiğini, yeniden eşleştirme gerektiğini gösterir.
- **Kuyruktaki veri:** Yalnızca Worker'a gidecek hazır istek gövdesi, yani **şifreli** paket tutulur. Eşleşme sıfırlanırsa bekleyen işler iptal edilir.
- **Test:** Gönderici ekranındaki **"Test SMS Gönder"** butonu gerçek SMS ile birebir aynı yoldan geçer (gönderen `SMS Drop Test`).

---

## 11. Cloudflare Worker

Kaynak kodu: `worker/src/index.ts`. Adres: `https://sms-drop-relay.smsdrop.workers.dev`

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
  "iv": "<Base64>",
  "dataOnly": true
}
```

`dataOnly` isteğe bağlıdır ve yalnızca alıcı Android olduğunda `true` gönderilir (bkz. [Android alıcıda](#android-alıcıda)).

**Doğrulama sırası:**

1. İstemci IP'si dakikadaki sınırı aştıysa → `429 rate_limited` (gövde hiç okunmaz)
2. `Content-Length` başlığı ya da gerçek gövde 4096 byte'tan büyükse → `413 payload_too_large`
3. Geçerli bir JSON nesnesi değilse → `400 invalid_json`
4. `expoPushToken`, `ExponentPushToken[…]` biçiminde değilse → `400 invalid_token`
5. `encryptedPayload` veya `iv` boş/eksikse ya da `dataOnly` varsa ve boolean değilse → `400 invalid_payload`
6. Bu push token'a giden bildirimler dakikadaki sınırı aştıysa → `429 rate_limited`

### Hız sınırı

Worker herkese açık olduğu için iki sınır uygulanır (`worker/wrangler.jsonc → ratelimits`):

| Sınır | Anahtar | Değer | Neye karşı? |
|---|---|---|---|
| `IP_LIMITER` | İstemci IP'si; IPv6'da ilk 64 bit (`/64`) | Dakikada 20 istek | Tek kaynaktan gelen istek seli. IPv6'da tek bir ev/cihaz koca bir `/64` bloğu kullanır; adres adres sayılsa sınır kolayca aşılırdı. |
| `TOKEN_LIMITER` | Alıcının push token'ı | Dakikada 10 bildirim | Push token'ı ele geçiren birinin çok sayıda IP'den tek bir alıcı telefona bildirim yağdırması |

- Anahtarlar sınırlayıcıya **SHA-256 özeti** olarak verilir; ham IP ya da token Worker'dan başka hiçbir yere geçmez.
- Sınır aşılırsa yanıt `429 {"error":"rate_limited"}` ve `Retry-After: 60` olur. Android bunu geçici hata sayar, mesaj kuyruğa alınıp üstel beklemeyle yeniden denenir. Yani meşru bir SMS patlaması mesaj kaybettirmez, yalnızca geciktirir. Kullanıcı Android'de bildirimle ve Gönderici ekranındaki uyarıyla haberdar edilir (bkz. [Android iletim hattı](#10-android-iletim-hattı)).
- Alıcı telefona ayrıca uyarı **gönderilmez**: Uyarının gideceği yol tam da sınırlanan yoldur ve Worker durumsuz olduğu için "ilk aşımda bir kez haber ver" diyemez. Gecikmeli mesajlar alıcı telefona ulaştığında asıl SMS saatiyle sıralanır.
- Sınırlayıcının kendisi hata verirse istek **geçirilir**. Koruma, mesaj iletiminin önüne geçmemeli.
- Cloudflare'in sayaçları lokasyon başına ve "nihai tutarlı" çalışır; sınır kesin değil yaklaşıktır. Amaç kötüye kullanımı pahalılaştırmaktır.
- Değerleri değiştirmek için `wrangler.jsonc`'deki `limit` alanını düzenleyip yeniden dağıtın. `period` yalnızca `10` ya da `60` olabilir.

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

- `mutableContent: true`, iOS'un bildirimi göstermeden önce eklentimizi çalıştırmasını sağlar.
- `title` ve `body` **sabit, içerik taşımayan** yedek metinlerdir. Yalnızca eklenti herhangi bir nedenle çözemezse görünür.
- `dataOnly: true` geldiğinde yalnızca `to`, `priority: "high"` ve `data` gönderilir. Başlıksız push, alıcı Android'de uygulama kapalıyken de `RelayMessagingService`'i çalıştırır.

**Yanıtlar:**

| Durum | Gövde | Anlamı |
|---|---|---|
| `200` | `{"ok":true,"ticketId":"…"}` | Expo push'u kabul etti |
| `400` | `{"error":"invalid_json" \| "invalid_token" \| "invalid_payload"}` | Hatalı istek |
| `404` / `405` | `{"error":"not_found" \| "method_not_allowed"}` | Yanlış adres veya yöntem |
| `413` | `{"error":"payload_too_large"}` | Gövde 4 KB'tan büyük |
| `429` | `{"error":"rate_limited"}` | IP ya da push token başına hız sınırı aşıldı; `Retry-After: 60` (Android tekrar dener) |
| `502` | `{"error":"DeviceNotRegistered"}` vb. | Expo reddetti (ör. alıcı uygulama silinmiş) |
| `502` | `{"error":"upstream_error"}` | Expo'ya ulaşılamadı (Android tekrar dener) |
| `500` | `{"error":"internal_error"}` | Beklenmeyen hata (Android tekrar dener) |

Tüm yanıtlarda `Cache-Control: no-store` ve CORS başlıkları (`Access-Control-Allow-Origin: *`) bulunur.

### İsteğe bağlı: Expo erişim token'ı

Expo projesinde **"Enhanced Security for Push Notifications"** açılırsa, Expo yalnızca geçerli bir erişim token'ı taşıyan push isteklerini kabul eder. Böylece push token'ınızı bilen biri Expo API'sine doğrudan istek atarak alıcı telefonunuza bildirim gönderemez. Worker bu token'ı bir **secret** olarak destekler; ayarlanmışsa isteğe `Authorization: Bearer …` başlığı eklenir:

```bash
cd worker
npx wrangler secret put EXPO_ACCESS_TOKEN
```

Token kodda ya da `wrangler.jsonc` içinde değil, Cloudflare'in şifreli secret deposunda durur.

---

## 12. Kullanım limitleri

### Cloudflare Workers (ücretsiz plan)

| Limit | Ücretsiz plan | Bu sistemin kullanımı |
|---|---|---|
| Günlük istek | **100.000** | Her SMS = 1 istek. Günde 50 SMS bile sınırın %0,05'i. |
| İstek başına CPU süresi | **10 ms** | Yalnızca JSON okuma ve doğrulama, 1 ms'nin altında. Expo'yu beklerken geçen süre CPU'ya sayılmaz. |
| İstek başına dış istek | 50 | 1 (yalnızca Expo) |
| Bellek | 128 MB | Birkaç KB |

**Limit aşılırsa** o gün Worker hata döner, ücret **kesilmez**. Sayaç her gün UTC 00:00'da sıfırlanır.

### Hız sınırı limitleri

Worker herkese açık olduğu için iki sınır uygulanır. Ayrıntılı işleyiş: [Bölüm 11 → Hız sınırı](#hız-sınırı).

| Sınır | Neye göre sayılır? | Limit | Pencere | Ayar |
|---|---|---|---|---|
| **IP başına** | İsteği atan cihazın IP'si (IPv6'da ilk 64 bit, yani tüm ev/hat tek sayılır) | **20 istek** | 60 sn | `IP_LIMITER` |
| **Alıcı başına** | Hedef alıcı telefonun push token'ı | **10 bildirim** | 60 sn | `TOKEN_LIMITER` |

Bir isteğin geçmesi için **ikisinin de** aşılmamış olması gerekir. Normal kullanımda gönderici telefon tek IP'den tek alıcıya gönderdiği için belirleyici olan **dakikada 10 SMS** sınırıdır.

**Pratikte ne olur?**

| Durum | Sonuç |
|---|---|
| Dakikada 10 veya daha az SMS | Hepsi anında iletilir. Kişisel kullanımda neredeyse her zaman böyledir. |
| Bir dakikada 15 SMS (ör. aynı anda birçok doğrulama kodu) | İlk 10'u anında gider. Kalan 5'i Android'de kuyruğa girer ve 15 sn, 30 sn, 60 sn… aralıklarla yeniden denenir; genelde **1-2 dakika** içinde iletilir. Android'de "SMS iletimi gecikiyor" bildirimi çıkar. |
| Sınır uzun süre dolu kalıyor (ör. biri Worker'ı kötüye kullanıyor) | Mesaj, aralıklar ikiye katlanarak yaklaşık **1 saat** boyunca denenir. Yine gidemezse düşer ve Android'de "SMS iletilemedi" bildirimi çıkar. SMS'in aslı Android'in SMS uygulamasında durur. |

- Sayaçlar Cloudflare lokasyonu başına tutulur ve yaklaşıktır; sınır birkaç istek esneyebilir.
- Reddedilen istekler de sayaca girer. Kuyruktaki mesajların yeniden denemeleri bu yüzden sınırı biraz daha uzun süre dolu tutabilir; artan bekleme aralıkları bunu dengeler.
- Değiştirmek için `worker/wrangler.jsonc` → `ratelimits` içindeki `limit` değerlerini düzenleyip `npm run deploy` ile yeniden dağıtın. `period` yalnızca `10` ya da `60` olabilir.

> ⚠️ Worker içindeki [hız sınırı](#hız-sınırı) Expo'ya giden bildirimleri ve alıcı telefonu korur, ama **günlük 100.000 istek kotasını korumaz**. `429` dönen istek de Worker çalıştığı için kotaya sayılır. Kotayı korumak için isteğin Worker'a hiç ulaşmadan durdurulması gerekir: Worker'ı kendi alan adınıza (Custom Domain) bağlayıp **Security → WAF → Rate limiting rules** altında `/relay` yolu için IP başına bir kural ekleyin (ücretsiz planda 1 kural, 10 sn'lik pencere). WAF'ın engellediği istekler Worker'ı çalıştırmaz. `*.workers.dev` adreslerine WAF kuralı uygulanamaz.

### Expo, Apple ve dağıtım

| Konu | Değer |
|---|---|
| Expo Push ücreti | Ücretsiz |
| Expo hız sınırı | Proje başına saniyede yaklaşık 600 bildirim |
| Bildirim boyutu (APNs) | 4096 byte. Bu yüzden payload 2000 byte ile sınırlı. |
| EAS derleme indirme linki | Ücretsiz planda yaklaşık **14 gün** geçerli. Kurulmuş APK'yı etkilemez. |
| Android APK | Süresiz çalışır. |
| TestFlight derlemesi | Yüklendikten **90 gün** sonra sona erer. |

> Limitler Cloudflare, Expo ve Apple tarafından değiştirilebilir. Güncel değerler için ilgili dokümantasyona bakın.

---

## 13. Güvenlik SSS

**Sunucu (Worker) SMS'lerimi okuyabilir mi?**
Hayır. Worker'a yalnızca şifreli veri ulaşır ve anahtar hiçbir zaman sunucuya gönderilmez. Ayrıca hiçbir şey kaydetmez (bkz. [Bölüm 9](#9-veriler-nerede-tutulur-nerede-tutulmaz)).

**Cloudflare, Expo veya Apple görebilir mi?**
İçeriği ve göndereni göremezler, ikisi de şifreli paketin içindedir. Görebildikleri yalnızca **üst veridir**: bir bildirimin hangi cihaza, hangi saatte gönderildiği. Bildirimin görünen metni sabittir ("Yeni SMS"), gerçek içerik bildirim alıcı telefona ulaştıktan sonra cihazda çözülür.

**Mesajlarım bir veritabanında mı duruyor?**
Hayır. Sistemde hiçbir sunucu tarafı veritabanı yoktur. Mesajlar yalnızca alıcı telefonunuzda, şifreli bir dosyada durur ve istediğiniz an silebilirsiniz.

**Aradaki biri mesajı değiştirebilir veya sahte mesaj gönderebilir mi?**
Anahtarı bilmeyen biri değiştiremez ve sahte mesaj üretemez. AES-GCM'in doğrulama etiketi tutmayan her mesaj **reddedilir**. Push token'ınızı ele geçiren biri alıcı telefonunuza bildirim gönderebilir, ama anahtar olmadan bu bildirim çözülemez ve sohbete eklenmez. Bunu da engellemek için Expo erişim token'ı kullanılabilir (bkz. [Bölüm 11](#11-cloudflare-worker)).

**Rehberimdeki kişi adları sunucuya gider mi?**
Açık hâlde hayır. Ad yalnızca SMS geldiğinde ve yalnızca o gönderen için rehberde aranır, mesajla birlikte **aynı şifreli paketin içine** konur. Rehberin tamamı hiçbir yere gönderilmez ve Android'de ayrıca saklanmaz. Rehber iznini vermezseniz sistem numarayla çalışmaya devam eder.

**Eski bir şifreli paketi tekrar gönderirlerse (replay)?**
Paket gerçek olduğu için çözülür, ama içindeki `id` arşivde zaten varsa **ikinci kez eklenmez**. Mesajı arşivden sildiyseniz, aynı paket yeniden gönderilirse tekrar görünebilir. Sistem mesajların tazeliğini ayrıca doğrulamaz.

**QR kodun fotoğrafı çekilirse ne olur?**
QR kod anahtarı içerdiği için o kişi sahte mesaj üretebilir. Ayrıca şifreli paketleri bir şekilde ele geçirebilirse onları da çözebilir. Böyle bir şüphe varsa alıcı telefonda **Eşleştir → Anahtarı Yenile** ile eski anahtarı geçersiz kılın, ardından Android'de **"Eşleşmeyi Sıfırla"** deyip yeni QR'ı okutun. Yalnızca Android'de sıfırlamak yetmez, çünkü sızan anahtar alıcı telefonda geçerli kalır.

**Telefonum çalınırsa?**
Anahtar ve mesaj arşivi iOS Keychain ile Data Protection'ın koruması altındadır. Telefonun kilidini açamayan biri bunlara erişemez. Anahtar `THIS_DEVICE_ONLY` olarak saklandığı için yedeklerden başka bir cihaza geri yüklenemez.

**Kilit ekranında SMS görünüyor, bu güvenli mi?**
Bildirim telefonda çözüldükten sonra iOS tarafından gösterilir. Kilit ekranında görünmesini istemiyorsanız: **Ayarlar → Bildirimler → Önizlemeleri Göster → "Kilit Açıkken"**. Alıcı Android'de de içerik varsayılan olarak kilit ekranında görünür; gizlemek için Android'in bildirim ayarlarında kilit ekranında "hassas içeriği gizle" seçeneğini açın (menü adı üreticiye göre değişir).

**Uygulamayı silersem ne olur?**
Mesaj arşivi silinir. iOS'ta Keychain kayıtları uygulama silindikten sonra da kalabilir. Yeniden kurduğunuzda aynı anahtar geri gelebilir.

**Kopyaladığım kod güvende mi?**
Panoya kopyalanan her şey gibi diğer uygulamalar tarafından okunabilir. Aynı Apple hesabına bağlı bir Mac'iniz varsa Evrensel Pano ile oraya da geçebilir. Kodu kullandıktan sonra panoda bırakmamaya özen gösterin.

---

## 14. Bilinen sınırlar

- **Kullanım koşulları ve uygulamanın koruyamadığı durumlar:** [TERMS.md](TERMS.md). Uygulama ilk açılışta kısa bir tanıtımın ardından bu metni gösterir ve onay ister. Metnin sürümü (`CONSENT_VERSION`) değişirse onay bir sonraki açılışta yeniden istenir. Onay yalnızca cihazda tutulur.
- **SIM kart iPhone'daysa SMS Drop çalışmaz.** iOS, uygulamaların gelen SMS'leri okumasına izin vermez; gönderici her zaman SIM takılı bir Android telefondur.
- **Android alıcıda bildirim içeriği**, gönderici bu sürümün QR'ıyla eşleştiyse görünür (bkz. [Android alıcıda](#android-alıcıda)). Eski QR'la eşleşmiş göndericide sabit "Yeni SMS" metni görünür; QR'ı yeniden okutmak yeter. Android alıcının push alabilmesi için Firebase (FCM) yapılandırması gerekir. Bu yapılandırma olmadan derlenen uygulama Android'de alıcı olarak QR üretemez (bkz. [Android alıcı için FCM](#android-alıcı-için-fcm-firebase)).
- **Yalnızca yeni SMS'ler** aktarılır. Eşleşmeden önceki mesajlar aktarılmaz.
- Şifrelenmeden önceki içeriği **2000 byte'ı aşan** çok uzun SMS'ler kısaltılır.
- iPhone'da **bildirimler kapalıysa** eklenti çalışmaz. Bu durumda uygulama kapalıyken gelen mesajlar alınamaz.
- Bazı Android üreticileri (Xiaomi, Samsung vb.) arka plandaki uygulamaları agresif kapatır. Uygulamadaki **"Pil Optimizasyonunu Kapat"** ile muaf tutun.
- `RECEIVE_SMS`, Google Play'de kısıtlı bir izindir. Kişisel kullanım ve APK ile kurulum için sorun yoktur, ancak Play Store'da yayınlamak için Google'dan ayrıca onay gerekir. Aynı izin yüzünden **Play Protect** APK kurulumunu engelleyebilir (bkz. [Sorun giderme](#18-sorun-giderme)).
- Worker herkese açıktır. Adresini ve push token'ınızı bilen biri alıcı telefonunuza (çözülemeyen) bildirim gönderebilir ya da günlük istek kotasını doldurmaya çalışabilir. [Hız sınırı](#hız-sınırı) bunu IP başına dakikada 20, alıcı başına dakikada 10 istekle sınırlar. Çok sayıda IP kullanan dağıtık bir saldırıyı ve Workers kotasının tüketilmesini tek başına durduramaz (bkz. [Kullanım limitleri](#12-kullanım-limitleri)).
- `app.json` içindeki `ITSAppUsesNonExemptEncryption: false` beyanı TestFlight'taki şifreleme sorusunu atlar. Uygulama kendi AES şifrelemesini kullandığı için App Store'da yayın öncesinde bu beyan gözden geçirilmelidir.

---

## 15. Proje yapısı

```
sms-drop/
├── worker/                         # Cloudflare Worker (stateless, zero-log)
│   ├── src/index.ts                #   /relay ve /health
│   └── wrangler.jsonc              #   depolama yok, log kapalı
└── mobile/                         # Expo uygulaması (SDK 58, Expo Router)
    ├── app.json                    #   bundle ID, App Group, ikonlar, buildNumber
    ├── app.config.js               #   varsa google-services.json'ı (FCM) derlemeye ekler
    ├── eas.json                    #   EAS derleme profilleri (development / preview / production)
    ├── .env                        #   EXPO_PUBLIC_WORKER_URL
    ├── assets/                     #   uygulama ikonu, splash, Android adaptive ikonları
    ├── src/
    │   ├── app/                    #   ekranlar (Expo Router)
    │   │   ├── _layout.tsx         #     navigasyon + ön planda bildirim gösterimi
    │   │   ├── index.tsx           #     onay kontrolü + rol seçimi
    │   │   ├── onboarding.tsx      #     ilk açılış tanıtımı (5 sayfa, animasyonlu)
    │   │   ├── consent.tsx         #     zorunlu kullanım koşulları onayı
    │   │   ├── terms.tsx           #     koşulların salt okunur görünümü (Ayarlar)
    │   │   ├── sender.tsx          #     Gönderici (Android): QR tarama, durum, test
    │   │   ├── receiver/index.tsx  #     sohbet listesi (alıcı)
    │   │   ├── receiver/[thread].tsx #   sohbet ekranı, kod kopyalama
    │   │   ├── contact/[thread].tsx #    kişi profili (ad, numara, ara/kopyala/sil)
    │   │   ├── pairing.tsx         #     eşleştirme QR'ı
    │   │   └── settings.tsx        #     rol sıfırlama, tüm mesajları silme, koşullar, tanıtım
    │   ├── components/
    │   │   ├── ui.tsx              #   ortak arayüz bileşenleri
    │   │   ├── ConsentDocument.tsx #   koşul metninin görünümü
    │   │   └── OnboardingArt.tsx   #   tanıtım çizimleri ve animasyonları
    │   ├── legal/consent.ts        #   koşul metninin tek kaynağı, CONSENT_VERSION, RATE_LIMITS
    │   ├── config.ts               #   APP_GROUP, WORKER_URL
    │   ├── utils/
    │   │   ├── crypto.ts           #   AES-256-GCM şifreleme/çözme
    │   │   ├── messages.ts         #   payload, sohbet gruplama, kod tespiti
    │   │   ├── storage.ts          #   Keychain/SecureStore anahtarları
    │   │   ├── notifications.ts    #   bildirim izni, push token
    │   │   └── inbox.ts            #   App Group inbox okuyucu
    │   └── state/
    │       ├── messageStore.ts     #   şifreli mesaj arşivi
    │       └── useReceiverSync.ts  #   bildirim/inbox senkronizasyonu
    ├── modules/sms-relay/          # Android native modül (Kotlin)
    │   └── android/
    │       ├── build.gradle
    │       ├── proguard-rules.pro  #   release (R8) için koruma kuralları
    │       └── src/main/java/expo/modules/smsrelay/
    │           ├── SmsReceiver.kt  #     SMS_RECEIVED yakalama
    │           ├── Relay.kt        #     payload, şifreleme, HTTP, durum
    │           ├── RelayAlerts.kt  #     hız sınırı / iletilemedi bildirimleri
    │           ├── RelayWorker.kt  #     WorkManager yeniden deneme
    │           ├── RelayMessagingService.kt # alıcı Android: push'u çözüp bildirimde gösterme
    │           ├── SecureConfig.kt #     Keystore ile şifreli yapılandırma
    │           └── SmsRelayModule.kt #   JS köprüsü
    └── targets/notification-service/  # iOS Notification Service Extension (Swift)
        ├── expo-target.config.js   #   @bacons/apple-targets yapılandırması
        └── NotificationService.swift
```

`ios/` ve `android/` klasörleri **üretilir** (Continuous Native Generation) ve depoda tutulmaz. Native ayarlar `app.json`, config plugin'ler ve `targets/` üzerinden yapılır; bu klasörler elle düzenlenmez.

---

## 16. Kurulum ve dağıtım

Expo Go **kullanılmaz**. Native modüller nedeniyle development build ya da bağımsız derleme gerekir.

### Gereksinimler

| Ne için? | Gerekenler |
|---|---|
| Worker | Node.js, Cloudflare hesabı |
| Android | Node.js, Expo hesabı (EAS) |
| Android'i **alıcı** olarak kullanmak | Ek olarak ücretsiz bir **Firebase** projesi (FCM için, bkz. [Android alıcı için FCM](#android-alıcı-için-fcm-firebase)) |
| iPhone | Mac, Xcode, CocoaPods, **ücretli Apple Developer hesabı** (push bildirimi ve App Group için zorunlu) |

### Worker

```bash
cd worker
npm install
npm run typecheck
npm run deploy        # wrangler deploy
curl https://sms-drop-relay.smsdrop.workers.dev/health
```

### Ortam değişkeni

`mobile/.env`:

```
EXPO_PUBLIC_WORKER_URL=https://sms-drop-relay.smsdrop.workers.dev
```

Aynı değer EAS derlemeleri için `eas.json` içinde de tanımlıdır. Bu adres gizli değildir; yalnızca Gönderici kullanır.

### Android (EAS)

```bash
cd mobile
npm ci
npx eas-cli@latest build --platform android --profile preview       # bağımsız APK
npx eas-cli@latest build --platform android --profile development   # dev client (Metro gerekir)
```

- `preview` profili, kodu içine gömülü ve doğrudan kurulabilen bir **APK** üretir. Günlük kullanım için bu önerilir.
- Derleme bitince EAS sayfasındaki QR kodu ya da APK linkiyle telefona indirip kurun.
- Kurulumdan sonra: **Gönderici** → kamera ve SMS izinleri → (isteğe bağlı) **Rehber İzni Ver** → **Pil Optimizasyonunu Kapat** → alıcı telefondaki QR'ı okutun.
- Aynı EAS imzasıyla derlenen yeni bir APK, eskisinin **üzerine güncelleme** olarak kurulur; eşleşme korunur.

### Android alıcı için FCM (Firebase)

Android telefon yalnızca **gönderici** olarak kullanılacaksa bu adım gerekmez. Android'i **alıcı** olarak kullanmak için gereklidir: Expo push servisi Android'e bildirimi her zaman Google'ın **Firebase Cloud Messaging (FCM)** servisi üzerinden iletir. FCM yapılandırması olmadan derlenen uygulama push token alamaz. Eşleştir ekranında QR yerine *"Bu Android derlemesinde FCM yapılandırması yok (google-services.json)"* hatası görünür.

Koda Firebase SDK'sı eklenmez, Firebase'de veri tutulmaz. Firebase projesi yalnızca FCM kimlik bilgileri için açılır. FCM, iPhone'daki APNs gibi yalnızca şifreli paketi taşır (bkz. [Tehdit modeli](#3-tehdit-modeli)).

**Bir kez yapılacaklar:**

1. **Firebase projesi:** [console.firebase.google.com](https://console.firebase.google.com) → yeni proje (Google Analytics gerekmez) → **Android uygulaması ekle**, paket adı `com.samieren.smsdrop`.
2. **`google-services.json`:** Firebase'in verdiği dosyayı `mobile/google-services.json` olarak kaydedin. `mobile/app.config.js` dosya varsa onu derlemeye otomatik ekler, yoksa sessizce atlar (gönderici derlemesi bozulmaz). Dosya `.gitignore`'dadır, repoya girmez.
3. **FCM V1 sunucu anahtarı:** Firebase → Project settings → **Service accounts** → *Generate new private key* ile JSON anahtarını indirin. Sonra bu anahtarı Expo'ya yükleyin: expo.dev → proje → Credentials → Android → `com.samieren.smsdrop` → **FCM V1 service account key** (alternatif: `npx eas-cli@latest credentials -p android` → Google Service Account → *Push Notifications (FCM V1)*). Bu adım olmadan token alınır ama Expo bildirimi teslim edemez. Gönderici durumunda `InvalidCredentials` görünür.

**EAS bulut derlemesinde:** `google-services.json` git'te olmadığı için EAS'e ayrıca verilmelidir. Dosyayı **file** türünde bir ortam değişkeni olarak yükleyin, `app.config.js` bu değişkeni okur:

```bash
npx eas-cli@latest env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
```

**Yerel derlemede:** `android/` klasörü dosya eklenmeden önce üretildiyse yeniden üretin, ardından derleyin:

```bash
npx expo prebuild --platform android --clean
```

FCM eklendikten sonraki ilk derlemede alıcının push token'ı değişebilir. Bu durumda gönderici telefonda QR'ı yeniden okutun.

### iPhone (Xcode + TestFlight)

**Bir kez yapılacaklar:**

1. **APNs anahtarı:** developer.apple.com → Certificates, IDs & Profiles → Keys → "+" → **Apple Push Notifications service (APNs)**. `.p8` dosyasını indirin (yalnızca bir kez indirilebilir).
2. **Anahtarı Expo'ya yükleyin:** expo.dev → proje → Credentials → iOS → `com.samieren.smsdrop` → Push Key. Bildirimler Expo Push üzerinden gittiği için bu adım olmadan **bildirim gelmez**. (Alternatif: `npx eas-cli@latest credentials -p ios`.)
3. **App Store Connect'te uygulama kaydı:** Apps → "+" → New App, bundle ID `com.samieren.smsdrop`.

**Her sürümde:**

```bash
cd sms-drop/mobile
git pull
npm ci
npx expo prebuild --platform ios --clean
echo "export NODE_BINARY=$(command -v node)" > ios/.xcode.env.local
open ios/*.xcworkspace
```

1. Xcode'da **iki hedef** için de (ana uygulama ve `NotificationService`) Signing & Capabilities → Team'i seçin. **App Groups** altında `group.com.samieren.smsdrop` iki hedefte de işaretli olmalı.
2. Cihaz olarak **Any iOS Device (arm64)** seçin → **Product → Archive**.
3. Organizer → **Distribute App → TestFlight Internal Only** (ya da App Store Connect → Upload).
4. App Store Connect → TestFlight → Internal Testing grubuna kendinizi ekleyin, iPhone'daki TestFlight uygulamasından kurun.

**Notlar:**

- Apple aynı derleme numarasıyla ikinci yüklemeyi kabul etmez. Her yüklemeden önce `app.json` → `ios.buildNumber` değerini bir artırın.
- `prebuild --clean` `ios/` klasörünü sıfırdan üretir. Xcode'da elle yapılan değişiklikler kaybolur; kalıcı ayarlar `app.json` içinde olmalıdır.
- TestFlight derlemeleri 90 gün sonra sona erer; süre dolmadan yeni derleme yükleyin.
- Development build'den TestFlight'a geçince push token değişir; Android'de yeniden eşleştirin.

**Hızlı geliştirme (kabloyla):** iPhone'da **Geliştirici Modu**'nu açın, ardından:

```bash
npx expo run:ios --device
npx expo start
```

---

## 17. Testler ve kontroller

```bash
cd mobile
npm test              # şifreleme + mesaj mantığı (Kotlin/Swift biçim uyumu dahil),
                      # TERMS.md ↔ consent.ts ve RATE_LIMITS ↔ wrangler.jsonc eşleşmesi
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

### SIM olmadan test (Android emülatörü)

```bash
adb emu sms send 5551234 "Doğrulama kodunuz: 482913"
```

Gönderici ekranındaki **"Test SMS Gönder"** butonu da gerçek SMS ile aynı yoldan geçer.

### Uçtan uca kontrol listesi

1. Android'de **Test SMS Gönder** → Gönderici ekranında durum **ok** olmalı.
2. iPhone'da bildirim başlığında **SMS Drop Test**, metinde test mesajı görünmeli.
3. Bildirime dokununca ilgili sohbet açılmalı, kod kopyalanabilmeli.
4. iPhone uygulaması kapalıyken bir test daha gönderin; uygulama açılınca mesaj sohbete eklenmiş olmalı.
5. Rehberde kayıtlı bir kişiden SMS gelince bildirim başlığında ad, alt başlıkta numara görünmeli. Sohbet başlığına dokununca kişi profili açılmalı.

---

## 18. Sorun giderme

| Belirti | Olası sebep | Çözüm |
|---|---|---|
| Android: "Uygulama yüklenmedi" | Telefonda farklı anahtarla imzalanmış eski bir sürüm var (ör. bilgisayarda `expo run:android` ile kurulmuş debug derlemesi) | Eski uygulamayı kaldırıp yeniden kurun, sonra yeniden eşleştirin |
| Android: Play Protect kurulumu engelliyor, "Yine de yükle" yok | SMS okuma izni isteyen, internetten indirilmiş uygulamalar sert engellenebiliyor | Ayarlar'da "Play Protect" arayın → ⚙️ → "Uygulamaları Play Protect ile tara"yı kurulum süresince kapatın; ya da USB ile `adb install` kullanın (bkz. [Play Protect uyarısı](#3-play-protect-uyarısı)) |
| Android: Release APK açılışta çöküyor | R8 kod küçültmenin yansıma ile kullanılan sınıfları silmesi (`NoSuchMethodException: WorkDatabase_Impl.<init>`) | `modules/sms-relay/android/proguard-rules.pro` bu sınıfları korur; yeni bir release kuralı gerekirse oraya eklenir |
| Android alıcı: Eşleştir ekranında "FCM yapılandırması yok (google-services.json)" | Derleme Firebase yapılandırması olmadan alınmış | [Android alıcı için FCM](#android-alıcı-için-fcm-firebase) adımlarını uygulayıp yeniden derleyin |
| Gönderici durumu: `InvalidCredentials` (alıcı Android) | FCM V1 sunucu anahtarı Expo'ya yüklenmemiş | [Android alıcı için FCM](#android-alıcı-için-fcm-firebase) 3. adım |
| Android alıcı: Bildirimde "Yeni SMS / Görüntülemek için dokun" görünüyor | Gönderici, `platform` alanı olmayan eski bir QR'la eşleşmiş ya da Worker eski sürüm | Gönderici telefonda eşleşmeyi sıfırlayıp alıcıdaki güncel QR'ı okutun; Worker'ı yeniden dağıtın |
| Android alıcı: "Çözülemeyen mesaj" görünüyor | Alıcıda anahtar yenilenmiş ve gönderici eski QR'la eşleşmiş ya da alıcı uygulama güncellendikten sonra hiç açılmamış (anahtar henüz native depoya kopyalanmamış) | Alıcı uygulamayı bir kez açın; sürüyorsa göndericide eşleşmeyi sıfırlayıp güncel QR'ı okutun |
| Gönderici durumu: `not_configured` | Eşleşme yok ya da silinmiş | Alıcı telefondaki QR'ı yeniden okutun |
| Gönderici durumu: `DeviceNotRegistered` | Alıcı telefonda uygulama silinmiş ya da push token değişmiş | Alıcı telefonda Eşleştir → QR'ı yeniden okutun |
| Gönderici durumu: `queued` | İnternet yok ya da Expo'ya geçici olarak ulaşılamıyor | Bağlantı gelince otomatik denenir (en fazla 8 kez) |
| iPhone: Bildirim hiç gelmiyor | APNs anahtarı Expo'ya yüklenmemiş, bildirim izni kapalı ya da eşleşme eski token'la yapılmış | [iPhone kurulumu](#iphone-xcode--testflight) 2. adımı kontrol edin, izni açın, yeniden eşleştirin |
| Gönderici: "Hız sınırı aşıldı, sırada bekliyor" / "SMS iletimi gecikiyor" bildirimi | Worker'ın hız sınırı aşıldı; mesajlar kuyrukta | Bir şey yapmanız gerekmez, otomatik iletilir. Telefona olağandışı sayıda SMS gelmiyorsa Worker adresi kötüye kullanılıyor olabilir |
| Gönderici: "Hız sınırı nedeniyle iletilemedi" / "SMS iletilemedi" bildirimi | Sınır yaklaşık 1 saat süren yeniden denemeler boyunca açılmadı, mesaj düştü | Kaçan mesajı Android'in SMS uygulamasından okuyun; sürüyorsa `wrangler.jsonc`'deki limitleri ve WAF kuralını gözden geçirin |
| iPhone: "Yeni SMS / Görüntülemek için dokun" görünüyor | Bildirim eklentisi çalışmadı: derlemede eklenti yok | Güncel derleme kurun |
| iPhone: "Çözülemeyen mesaj" görünüyor | Eklenti çalıştı ama şifreyi çözemedi: alıcıda anahtar yenilenmiş, gönderici eski QR'la eşleşmiş ya da App Group iki hedefte de açık değil | Göndericide eşleşmeyi sıfırlayıp güncel QR'ı okutun; Xcode'da iki hedefte App Groups'u kontrol edin |
| iPhone: Ana ekranda / bildirimde Expo'nun varsayılan ikonu | Kurulu derleme, `assets/icon.png` güncellenmeden önce alınmış ya da `ios/` eski kalmış | `npx expo prebuild --platform ios --clean` ile yeniden üretip derleyin; ikon değişmezse iPhone'u yeniden başlatın |
| Xcode: `node: command not found` | Xcode, Homebrew ile kurulan Node'u bulamıyor | `echo "export NODE_BINARY=$(command -v node)" > ios/.xcode.env.local` |
| TestFlight yüklemesi reddedildi (derleme numarası) | Aynı `buildNumber` daha önce yüklenmiş | `app.json` → `ios.buildNumber` değerini artırıp yeniden prebuild + Archive |

---

## 19. Lisans

Bu depo **açık kaynak değildir**: kaynak kod yalnızca **incelenmek üzere** (source-available) yayımlanmıştır. Kodun açık olmasının tek amacı, herkesin uygulamada zararlı bir yazılım (RAT, casus yazılım, arka kapı) bulunmadığını ve sunucunun hiçbir veri saklamadığını kendisinin doğrulayabilmesidir.

- **Serbest:** Kodu okumak, güvenlik incelemesi yapmak (doğrulama amacıyla geçici olarak derleyip çalıştırmak dahil), güvenlik açığı bildirmek; [Releases](https://github.com/SeAkman0/sms-drop/releases/latest) sayfasındaki resmî APK'yı kişisel kullanım için kurup kullanmak.
- **Yasak:** Yazılı izin olmadan kodu kullanmak, kopyalamak, değiştirmek, başka bir projeye dahil etmek, dağıtmak veya Worker'ı bir hizmet olarak çalıştırmak.

Ayrıntılar için [`LICENSE`](LICENSE) dosyasına bakın. Telif Hakkı (c) 2026 Sami Eren Akman. Tüm hakları saklıdır.
