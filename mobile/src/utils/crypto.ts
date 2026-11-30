import { gcm } from '@noble/ciphers/aes.js';
import { getRandomBytes } from 'expo-crypto';

const KEY_BYTES = 32; // AES-256
const IV_BYTES = 12; // GCM için önerilen nonce uzunluğu

export type EncryptedMessage = {
  encryptedPayload: string;
  iv: string;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Hermes'in bazı sürümlerinde TextDecoder bulunmadığından UTF-8 dönüşümü elle yapılır.
function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (const char of text) {
    const cp = char.codePointAt(0)!;
    if (cp < 0x80) {
      out.push(cp);
    } else if (cp < 0x800) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

function utf8Decode(bytes: Uint8Array): string {
  let text = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    let cp: number;
    if (b < 0x80) {
      cp = b;
      i += 1;
    } else if (b >> 5 === 0x06) {
      cp = ((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f);
      i += 2;
    } else if (b >> 4 === 0x0e) {
      cp = ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f);
      i += 3;
    } else {
      cp =
        ((b & 0x07) << 18) |
        ((bytes[i + 1] & 0x3f) << 12) |
        ((bytes[i + 2] & 0x3f) << 6) |
        (bytes[i + 3] & 0x3f);
      i += 4;
    }
    text += String.fromCodePoint(cp);
  }
  return text;
}

function decodeKey(secretKey: string): Uint8Array {
  const key = base64ToBytes(secretKey);
  if (key.length !== KEY_BYTES) {
    throw new Error('Geçersiz anahtar uzunluğu');
  }
  return key;
}

export function isValidSecretKey(secretKey: unknown): secretKey is string {
  if (typeof secretKey !== 'string') return false;
  try {
    return base64ToBytes(secretKey).length === KEY_BYTES;
  } catch {
    return false;
  }
}

export function generateSecretKey(): string {
  return bytesToBase64(getRandomBytes(KEY_BYTES));
}

export function encryptMessage(text: string, secretKey: string): EncryptedMessage {
  const iv = getRandomBytes(IV_BYTES);
  const ciphertext = gcm(decodeKey(secretKey), iv).encrypt(utf8Encode(text));
  return { encryptedPayload: bytesToBase64(ciphertext), iv: bytesToBase64(iv) };
}

export function decryptMessage(encryptedPayload: string, iv: string, secretKey: string): string {
  const plaintext = gcm(decodeKey(secretKey), base64ToBytes(iv)).decrypt(
    base64ToBytes(encryptedPayload)
  );
  return utf8Decode(plaintext);
}
