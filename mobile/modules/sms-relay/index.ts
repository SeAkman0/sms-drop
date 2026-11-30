import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type RelayStatus = {
  lastAt: number | null;
  /**
   * "ok", "queued", "rate_limited_queued" (hız sınırı, sırada), "not_configured" veya
   * Worker/Expo hata kodu (ör. "rate_limited", "DeviceNotRegistered").
   */
  lastResult: string | null;
};

type SmsRelayNativeModule = {
  configure(workerUrl: string, expoPushToken: string, secretKey: string): void;
  clear(): void;
  isConfigured(): boolean;
  /** İletim uyarıları için: bildirim izni verilmiş ve ayarlardan kapatılmamış mı? */
  areNotificationsEnabled(): boolean;
  getStatus(): RelayStatus;
  simulateIncomingSms(from: string, body: string): Promise<string>;
};

/** Yalnızca Android'de bulunur; iOS'ta ve eski build'lerde null döner. */
const SmsRelay =
  Platform.OS === 'android' ? requireOptionalNativeModule<SmsRelayNativeModule>('SmsRelay') : null;

export default SmsRelay;
