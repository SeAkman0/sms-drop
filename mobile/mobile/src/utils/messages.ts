export type SmsMessage = {
  id: string;
  from: string;
  body: string;
  /** SMS'in Android'e ulaştığı zaman (ms). */
  ts: number;
};

export type Thread = {
  key: string;
  from: string;
  messages: SmsMessage[];
  last: SmsMessage;
  unread: number;
};

const LEGACY_SENDER = 'Test';

/**
 * Çözülmüş payload'ı mesaja dönüştürür. v2: `{v:2,id,from,body,ts}` JSON'u.
 * v1 (ilk sürümdeki test gönderimleri): düz metin; gönderen "Test" kabul edilir.
 */
export function parsePayload(plaintext: string, fallback: { id: string; ts: number }): SmsMessage {
  try {
    const value = JSON.parse(plaintext) as Partial<SmsMessage> & { v?: unknown };
    if (
      value &&
      value.v === 2 &&
      typeof value.id === 'string' &&
      typeof value.from === 'string' &&
      typeof value.body === 'string' &&
      typeof value.ts === 'number'
    ) {
      return { id: value.id, from: value.from, body: value.body, ts: value.ts };
    }
  } catch {
    // JSON değil: v1 düz metin.
  }
  return { id: fallback.id, from: LEGACY_SENDER, body: plaintext, ts: fallback.ts };
}

/**
 * Aynı göndericiyi tek sohbette toplamak için anahtar üretir.
 * Telefon numaraları son 10 haneye göre (+90 / 0 öneki farkı yok sayılır),
 * alfanümerik başlıklar (AKBANK, Turkcell) büyük/küçük harf duyarsız eşlenir.
 */
export function threadKey(from: string): string {
  const compact = from.trim().replace(/[\s\-().]/g, '');
  if (/^\+?\d+$/.test(compact)) {
    const digits = compact.replace(/\D/g, '');
    return digits.length > 10 ? digits.slice(-10) : digits;
  }
  return compact.toUpperCase() || '?';
}

const OTP_KEYWORDS =
  /(kod|code|şifre|sifre|parola|otp|doğrulama|dogrulama|onay|verification|password|passcode|pin)/i;
const OTP_CANDIDATE = /(^|[^\d])(\d{4,8})(?!\d)/g;

/** Doğrulama kodu içeren mesajlarda kodu döndürür; anahtar kelime yoksa null. */
export function extractOtp(body: string): string | null {
  if (!OTP_KEYWORDS.test(body)) return null;
  for (const match of body.matchAll(OTP_CANDIDATE)) {
    return match[2];
  }
  return null;
}

/** Yeni mesajları ekler; aynı `id` tekrar gelirse yok sayılır. Sonuç zamana göre sıralıdır. */
export function mergeMessages(existing: SmsMessage[], incoming: SmsMessage[]): SmsMessage[] {
  const seen = new Set(existing.map((m) => m.id));
  const added = incoming.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
  if (added.length === 0) return existing;
  return [...existing, ...added].sort((a, b) => a.ts - b.ts);
}

/** Mesajları sohbetlere böler; en son mesajı olan sohbet en üstte. */
export function groupThreads(
  messages: SmsMessage[],
  lastRead: Record<string, number>
): Thread[] {
  const byKey = new Map<string, SmsMessage[]>();
  for (const message of messages) {
    const key = threadKey(message.from);
    const list = byKey.get(key);
    if (list) list.push(message);
    else byKey.set(key, [message]);
  }

  const threads: Thread[] = [];
  for (const [key, list] of byKey) {
    const sorted = [...list].sort((a, b) => a.ts - b.ts);
    const last = sorted[sorted.length - 1];
    const readUntil = lastRead[key] ?? 0;
    threads.push({
      key,
      from: last.from,
      messages: sorted,
      last,
      unread: sorted.filter((m) => m.ts > readUntil).length,
    });
  }
  return threads.sort((a, b) => b.last.ts - a.last.ts);
}
