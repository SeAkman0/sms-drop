import { decryptMessage, encryptMessage, generateSecretKey, isValidSecretKey } from '../crypto';

// expo-crypto native modül gerektirir; testte Node'un CSPRNG'si kullanılır.
jest.mock('expo-crypto', () => {
  const { randomBytes } = jest.requireActual<typeof import('crypto')>('crypto');
  return {
    getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)),
  };
});

const decodeLength = (b64: string) => Buffer.from(b64, 'base64').length;

describe('generateSecretKey', () => {
  it('32 byte (256-bit) Base64 anahtar üretir', () => {
    const key = generateSecretKey();
    expect(decodeLength(key)).toBe(32);
    expect(isValidSecretKey(key)).toBe(true);
  });

  it('her çağrıda farklı anahtar üretir', () => {
    expect(generateSecretKey()).not.toBe(generateSecretKey());
  });
});

describe('encryptMessage / decryptMessage', () => {
  const key = generateSecretKey();

  it('şifreleyip aynı metni geri çözer', () => {
    const { encryptedPayload, iv } = encryptMessage('123456', key);
    expect(decryptMessage(encryptedPayload, iv, key)).toBe('123456');
  });

  it('Türkçe karakter ve emoji içeren metni korur', () => {
    const text = 'Doğrulama kodunuz: 482913 — şçğıöü ĞÜŞİÖÇ 🔐';
    const { encryptedPayload, iv } = encryptMessage(text, key);
    expect(decryptMessage(encryptedPayload, iv, key)).toBe(text);
  });

  it('12 byte IV kullanır ve her şifrelemede IV değişir', () => {
    const a = encryptMessage('123456', key);
    const b = encryptMessage('123456', key);
    expect(decodeLength(a.iv)).toBe(12);
    expect(a.iv).not.toBe(b.iv);
    expect(a.encryptedPayload).not.toBe(b.encryptedPayload);
  });

  it('şifreli veri düz metni içermez', () => {
    const { encryptedPayload } = encryptMessage('123456', key);
    expect(Buffer.from(encryptedPayload, 'base64').toString('latin1')).not.toContain('123456');
  });

  it('yanlış anahtarla çözme başarısız olur', () => {
    const { encryptedPayload, iv } = encryptMessage('123456', key);
    expect(() => decryptMessage(encryptedPayload, iv, generateSecretKey())).toThrow();
  });

  it('değiştirilmiş şifreli veri reddedilir (GCM kimlik doğrulama)', () => {
    const { encryptedPayload, iv } = encryptMessage('123456', key);
    const bytes = Buffer.from(encryptedPayload, 'base64');
    bytes[0] ^= 0x01;
    expect(() => decryptMessage(bytes.toString('base64'), iv, key)).toThrow();
  });

  it('Android (javax.crypto) / iOS (CryptoKit) biçimindeki veriyi çözer: ciphertext||tag', () => {
    const { createCipheriv, randomBytes } = jest.requireActual<typeof import('crypto')>('crypto');
    const iv = randomBytes(12);
    const plaintext = JSON.stringify({
      v: 2,
      id: 'x',
      from: 'AKBANK',
      body: 'Doğrulama kodunuz: 482913',
      ts: 1,
    });
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'base64'), iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const nativeFormat = Buffer.concat([ciphertext, cipher.getAuthTag()]).toString('base64');

    expect(decryptMessage(nativeFormat, iv.toString('base64'), key)).toBe(plaintext);
  });

  it('geçersiz uzunluktaki anahtarı reddeder', () => {
    const shortKey = Buffer.alloc(16).toString('base64');
    expect(isValidSecretKey(shortKey)).toBe(false);
    expect(() => encryptMessage('123456', shortKey)).toThrow();
  });
});
