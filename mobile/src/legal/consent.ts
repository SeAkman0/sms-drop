/**
 * Kullanım koşulları ve uyarılar metninin tek kaynağı. Onay ekranı, Ayarlar'daki salt okunur
 * görünüm ve repo kökündeki TERMS.md bu metni gösterir; TERMS.md'nin güncel kaldığını
 * src/utils/__tests__/consent.test.ts doğrular.
 *
 * Metin değiştiğinde CONSENT_VERSION ve CONSENT_DATE güncellenmeli: kullanıcı bir sonraki
 * açılışta onay ekranını yeniden görür. `**…**` kalın yazılır.
 */
export const CONSENT_VERSION = '1.0';
export const CONSENT_DATE = '30 Kasım 2026';
export const CONSENT_TITLE = 'SMS Drop — Kullanım Koşulları ve Önemli Uyarılar';

/**
 * Worker'ın dakikalık hız sınırları; worker/wrangler.jsonc → ratelimits ile aynı olmalı
 * (src/utils/__tests__/rateLimits.test.ts doğrular).
 */
export const RATE_LIMITS = {
  IP_LIMITER: 20,
  TOKEN_LIMITER: 10,
} as const;

export type RateLimitRow = {
  /** Sınır */
  name: string;
  /** Neye göre sayılıyor */
  basis: string;
  /** Limit */
  value: string;
};

export type ConsentSection = {
  title: string;
  intro?: string;
  table?: RateLimitRow[];
  items: string[];
};

export const RATE_LIMIT_ROWS: RateLimitRow[] = [
  {
    name: 'IP başına',
    basis:
      'Gönderici telefonun bağlandığı IP adresi. IPv6’da aynı ev interneti veya aynı mobil hat tek adres sayılabilir.',
    value: `Dakikada ${RATE_LIMITS.IP_LIMITER} istek`,
  },
  {
    name: 'Alıcı başına',
    basis: 'Hedef alıcı telefonun bildirim adresi (push token)',
    value: `Dakikada ${RATE_LIMITS.TOKEN_LIMITER} bildirim`,
  },
];

export const CONSENT_SECTIONS: ConsentSection[] = [
  {
    title: '1. SMS Drop ne yapar?',
    items: [
      'SMS Drop, SIM kartının takılı olduğu **Android** telefona gelen SMS’leri kendi diğer telefonuna (iPhone veya Android) iletmen için tasarlanmış, açık kaynaklı bir araçtır.',
      '**SIM kartın iPhone’a takılıysa SMS Drop çalışmaz.** iOS, uygulamaların gelen SMS’leri okumasına izin vermez. Bu yüzden gönderici telefon her zaman Android olmalıdır.',
      'Gönderici telefona gelen her SMS (gönderen, rehberdeki adı ve mesajın tamamı, doğrulama kodları dahil) telefonda AES-256-GCM ile şifrelenir ve yalnızca eşleştirdiğin alıcı telefonda çözülür.',
      'Şifreleme anahtarı eşleştirme sırasında QR kod ile iki telefon arasında aktarılır. Hiçbir sunucuya gönderilmez.',
    ],
  },
  {
    title: '2. Hangi veriler nerede?',
    items: [
      'Geliştirici hiçbir kişisel veri toplamaz: hesap, e-posta, telefon numarası veya mesaj içeriği istenmez ve saklanmaz.',
      'Mesajlar iletilirken Cloudflare (aktarım sunucusu), Expo (bildirim servisi) ve alıcı telefonuna göre Apple (APNs) veya Google (FCM) üzerinden geçer. Bu servisler mesajın içeriğini göremez. Ancak mesajın ne zaman gönderildiğini, boyutunu, alıcı telefonun bildirim adresini (push token) ve gönderici telefonun IP adresini teknik olarak görebilir.',
      'Aktarım sunucusu, kötüye kullanımı önlemek için hız sınırı uygular (bkz. bölüm 3). Bunun için IP adresinin ve push token’ın kendisi değil, yalnızca tek yönlü özeti (hash) kullanılır. Sayaçlar kısa süreli tutulur ve kalıcı olarak kaydedilmez.',
      'Mesaj geçmişi yalnızca alıcı telefonda, şifrelenmiş olarak saklanır.',
      'Bu onayın kaydı da yalnızca senin cihazında tutulur.',
    ],
  },
  {
    title: '3. Hız sınırları',
    intro:
      'Aktarım sunucusu herkesin ücretsiz kullanımına açık olduğu için şu sınırları uygular:',
    table: RATE_LIMIT_ROWS,
    items: [
      'Sınır aşılırsa mesaj kaybolmaz. Gönderici telefonda şifreli olarak kuyruğa alınır ve bir süre sonra otomatik olarak tekrar gönderilir. Bu sırada gönderici telefonda “SMS iletimi gecikiyor” bildirimi görünür.',
      'Sınır uzun süre aşılmaya devam ederse ve mesaj birkaç denemeden sonra da gönderilemezse, o mesaj alıcı telefona **iletilmez**. Gönderici telefonda bir uyarı görünür. SMS’in aslı her zaman gönderici telefonun kendi SMS uygulamasında durur.',
      'Aynı ağı paylaşan birçok kişi (örneğin aynı ev, iş yeri veya mobil hat) IP sınırını birlikte doldurabilir.',
    ],
  },
  {
    title: '4. SMS Drop’un seni koruyamadığı durumlar',
    items: [
      '**Alıcı telefonun kilidi açıkken başkasının eline geçerse:** O kişi mesajlarını ve gelen doğrulama kodlarını görebilir. Alıcı telefonunu kaybedersen gönderici Android’deki uygulamadan eşleşmeyi hemen kaldır.',
      '**Gönderici Android telefonun çalınırsa:** SMS’ler zaten o telefona geldiği için SMS Drop bunu engelleyemez. Hattını operatörüne kapattır.',
      '**QR kodu başkası görürse veya fotoğrafını çekerse:** O kişi sana sahte mesaj gönderebilir. Bu durumda eşleşmeyi sıfırlayıp yeniden eşleştir.',
      '**Telefonlarından birinde kötü amaçlı yazılım varsa:** Şifreleme seni korumaz.',
      '**SIM kartın başkası adına çıkarılırsa (SIM swap):** SMS’ler o kişiye gider. SMS Drop bunu fark edemez.',
      '**İletim garantisi yoktur:** İnternet kesintisi, hız sınırları, sunucu kotasının dolması veya Cloudflare, Expo, Apple ya da Google kaynaklı aksaklıklar nedeniyle mesajlar gecikebilir ya da hiç ulaşmayabilir. Bazı Android sürümleri doğrulama kodu içeren SMS’leri üçüncü taraf uygulamalara gecikmeli iletebilir.',
      'Kritik hesapların için SMS Drop’u tek erişim yöntemin yapma. Mümkünse doğrulama uygulaması veya güvenlik anahtarı gibi daha güçlü yöntemler kullan.',
    ],
  },
  {
    title: '5. Kullanım kuralları',
    items: [
      'SMS Drop’u **yalnızca sana ait veya kullanma yetkin olan** cihazlarda kullanabilirsin.',
      'Başka bir kişinin telefonuna onun bilgisi ve açık izni olmadan kurmak, mesajlarını veya doğrulama kodlarını ele geçirmek **suçtur** (5237 sayılı Türk Ceza Kanunu md. 136, 243–245). Bu tür kullanımın tüm hukuki sorumluluğu kullanıcıya aittir.',
      'Uygulamayı başkalarının hesaplarına yetkisiz erişim sağlamak veya dolandırıcılık amacıyla kullanmak yasaktır.',
      'Aktarım sunucusunu SMS Drop dışında bir amaçla kullanmak veya hız sınırlarını aşmaya çalışmak yasaktır.',
    ],
  },
  {
    title: '6. Sorumluluk',
    items: [
      'SMS Drop açık kaynaklıdır ve “olduğu gibi” sunulur. Kesintisiz veya hatasız çalışacağı garanti edilmez.',
      'Yürürlükteki mevzuatın izin verdiği ölçüde, geliştirici; mesajların gecikmesinden, ulaşmamasından veya bu metinde sayılan durumlardan doğan zararlardan sorumlu değildir.',
      'Hız sınırları ve bu metin değişebilir. Metin güncellenirse uygulama yeni sürümü sana tekrar gösterir ve onayını ister.',
    ],
  },
];

export const CONSENT_CHECKBOXES: string[] = [
  'Yukarıdaki metni okudum ve sistemin nasıl çalıştığını anladım.',
  'SMS Drop’u yalnızca bana ait veya kullanma yetkim olan cihazlarda kullanacağım.',
  'Uygulamanın beni koruyamadığı durumları, hız sınırlarını ve iletim garantisi olmadığını kabul ediyorum.',
];
