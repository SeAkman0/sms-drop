import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import SmsRelay from '../../modules/sms-relay';
import { APP_GROUP } from '../config';
import { CONSENT_VERSION } from '../legal/consent';
import { generateSecretKey, isValidSecretKey } from './crypto';

export type Role = 'sender' | 'receiver';

/** Kullanım koşullarının kabulü; yalnızca bu cihazda tutulur, hiçbir sunucuya gönderilmez. */
export type Consent = {
  version: string;
  /** ISO 8601 */
  acceptedAt: string;
};

export type Pairing = {
  expoPushToken: string;
  secretKey: string;
  /** Alıcının platformu; eski QR kodlarında yoktur (iOS gibi davranılır). */
  platform?: 'android' | 'ios';
};

const KEYS = {
  role: 'role',
  // iOS Notification Service Extension bu adla okur (targets/notification-service).
  receiverSecretKey: 'receiver.secretKey',
  receiverStorageKey: 'receiver.storageKey',
  senderPairing: 'sender.pairing',
  consentVersion: 'consent.version',
  consentAcceptedAt: 'consent.acceptedAt',
} as const;

// Alıcı anahtarı App Group Keychain'inde tutulur ki bildirim extension'ı da okuyabilsin;
// telefon kilitliyken gelen bildirimler için "ilk kilit açılışından sonra" erişilebilir.
const SHARED_KEY_OPTIONS: SecureStore.SecureStoreOptions =
  Platform.OS === 'ios'
    ? { accessGroup: APP_GROUP, keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }
    : {};

const LOCAL_KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const PUSH_TOKEN_RE = /^ExponentPushToken\[[^\]]+\]$/;

export async function getRole(): Promise<Role | null> {
  const value = await SecureStore.getItemAsync(KEYS.role);
  return value === 'sender' || value === 'receiver' ? value : null;
}

export function setRole(role: Role): Promise<void> {
  return SecureStore.setItemAsync(KEYS.role, role);
}

export function clearRole(): Promise<void> {
  return SecureStore.deleteItemAsync(KEYS.role);
}

export async function getConsent(): Promise<Consent | null> {
  const [version, acceptedAt] = await Promise.all([
    SecureStore.getItemAsync(KEYS.consentVersion),
    SecureStore.getItemAsync(KEYS.consentAcceptedAt),
  ]);
  return version && acceptedAt ? { version, acceptedAt } : null;
}

export async function saveConsent(version: string): Promise<void> {
  // Tarih önce yazılır: sürüm kaydı, onayın tamamlandığının işaretidir.
  await SecureStore.setItemAsync(KEYS.consentAcceptedAt, new Date().toISOString());
  await SecureStore.setItemAsync(KEYS.consentVersion, version);
}

/** Geçerli metin sürümü bu cihazda kabul edilmiş mi? */
export async function hasValidConsent(): Promise<boolean> {
  const consent = await getConsent();
  return consent?.version === CONSENT_VERSION;
}

let receiverKey: Promise<string> | null = null;

/** Alıcının eşleşme anahtarı. Eski sürümde kaydedilmiş anahtar varsa paylaşılan alana taşınır. */
export function getOrCreateReceiverKey(): Promise<string> {
  receiverKey ??= loadReceiverKey().catch((e) => {
    receiverKey = null;
    throw e;
  });
  return receiverKey;
}

async function loadReceiverKey(): Promise<string> {
  const shared = await SecureStore.getItemAsync(KEYS.receiverSecretKey, SHARED_KEY_OPTIONS).catch(
    () => null
  );
  if (shared && isValidSecretKey(shared)) {
    syncNativeReceiverKey(shared);
    return shared;
  }

  const legacy = await SecureStore.getItemAsync(KEYS.receiverSecretKey);
  const key = legacy && isValidSecretKey(legacy) ? legacy : generateSecretKey();
  await writeReceiverKey(key);
  return key;
}

/**
 * Android: uygulama kapalıyken gelen push'u çözen native servis (RelayMessagingService) anahtarı
 * kendi Keystore korumalı alanından okur; iOS'taki App Group Keychain kopyasının karşılığı.
 */
function syncNativeReceiverKey(key: string) {
  try {
    SmsRelay?.setReceiverKey(key);
  } catch {
    // Bildirim içeriği gösterilemez ama mesaj uygulamada yine çözülür.
  }
}

async function writeReceiverKey(key: string): Promise<void> {
  syncNativeReceiverKey(key);
  try {
    await SecureStore.setItemAsync(KEYS.receiverSecretKey, key, SHARED_KEY_OPTIONS);
  } catch {
    // App Group yetkisi olmayan eski build: anahtar yalnızca uygulamada kalır.
    await SecureStore.setItemAsync(KEYS.receiverSecretKey, key);
  }
}

/**
 * Yeni eşleşme anahtarı üretir; eski anahtarla eşleşmiş göndericilerin mesajları artık çözülmez.
 * Eski sürümden kalan App Group'suz kopya da silinir ki eski anahtar hiçbir yerde kalmasın.
 */
export async function rotateReceiverKey(): Promise<string> {
  await receiverKey?.catch(() => {});
  const key = generateSecretKey();
  await SecureStore.deleteItemAsync(KEYS.receiverSecretKey).catch(() => {});
  await writeReceiverKey(key);
  receiverKey = Promise.resolve(key);
  return key;
}

let storageKey: Promise<string> | null = null;

/** Alıcıdaki mesaj arşivini (messages.enc) şifreleyen, cihazdan çıkmayan anahtar. */
export function getStorageKey(): Promise<string> {
  storageKey ??= (async () => {
    const existing = await SecureStore.getItemAsync(KEYS.receiverStorageKey, LOCAL_KEY_OPTIONS);
    if (existing && isValidSecretKey(existing)) return existing;
    const key = generateSecretKey();
    await SecureStore.setItemAsync(KEYS.receiverStorageKey, key, LOCAL_KEY_OPTIONS);
    return key;
  })().catch((e) => {
    storageKey = null;
    throw e;
  });
  return storageKey;
}

export function parsePairing(raw: string): Pairing | null {
  try {
    const value = JSON.parse(raw) as Partial<Pairing>;
    if (
      typeof value.expoPushToken === 'string' &&
      PUSH_TOKEN_RE.test(value.expoPushToken) &&
      isValidSecretKey(value.secretKey)
    ) {
      const platform =
        value.platform === 'android' || value.platform === 'ios' ? value.platform : undefined;
      return { expoPushToken: value.expoPushToken, secretKey: value.secretKey, platform };
    }
  } catch {
    // Geçersiz JSON: eşleşme verisi değil.
  }
  return null;
}

export async function getPairing(): Promise<Pairing | null> {
  const raw = await SecureStore.getItemAsync(KEYS.senderPairing);
  return raw ? parsePairing(raw) : null;
}

export function savePairing(pairing: Pairing): Promise<void> {
  return SecureStore.setItemAsync(KEYS.senderPairing, JSON.stringify(pairing));
}

export function clearPairing(): Promise<void> {
  return SecureStore.deleteItemAsync(KEYS.senderPairing);
}
