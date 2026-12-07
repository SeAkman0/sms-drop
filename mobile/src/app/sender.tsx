import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import SmsRelay, { type RelayStatus } from '../../modules/sms-relay';
import { Button, Card, Screen, StatusPill, text } from '../components/ui';
import { WORKER_URL } from '../config';
import { colors, radius, spacing } from '../theme';
import { formatListTime } from '../utils/format';
import { clearPairing, getPairing, parsePairing, savePairing, type Pairing } from '../utils/storage';

const TEST_SENDER = 'SMS Drop Test';
const TEST_BODY = 'Doğrulama kodunuz: 123456. Bu bir test mesajıdır.';

// Ekran açıkken arka plandaki iletim durumunun yenilenme aralığı.
const STATUS_POLL_MS = 5000;

/** Eşleşmeyi native SMS iletim servisine aktarır; uygulama kapalıyken o kullanır. */
function configureRelay(pairing: Pairing) {
  if (SmsRelay && WORKER_URL) {
    SmsRelay.configure(
      WORKER_URL,
      pairing.expoPushToken,
      pairing.secretKey,
      pairing.platform === 'android'
    );
  }
}

export default function SenderScreen() {
  const [pairing, setPairing] = useState<Pairing | null | undefined>(undefined);

  useEffect(() => {
    getPairing().then((stored) => {
      // Eski sürümde eşleşmiş cihaz: native tarafa da aktar.
      if (stored && SmsRelay && !SmsRelay.isConfigured()) configureRelay(stored);
      setPairing(stored);
    }, () => setPairing(null));
  }, []);

  const onPaired = async (next: Pairing) => {
    await savePairing(next);
    configureRelay(next);
    setPairing(next);
  };

  if (pairing === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return pairing ? (
    <PairedView onReset={() => setPairing(null)} />
  ) : (
    <ScanView onPaired={onPaired} />
  );
}

function ScanView({ onPaired }: { onPaired: (pairing: Pairing) => Promise<void> }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  const onScanned = async ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    handled.current = true;

    const pairing = parsePairing(data);
    if (!pairing) {
      setError('Bu QR kod bir SMS Drop eşleştirme kodu değil.');
      setTimeout(() => (handled.current = false), 1500);
      return;
    }
    await onPaired(pairing);
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <Screen scroll={false}>
      <StatusPill label="Eşleşmedi" tone="muted" />
      {permission.granted ? (
        <>
          <Text style={text.muted}>Alıcı cihazda görünen QR kodu çerçeveye hizalayın.</Text>
          <View style={styles.cameraFrame}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onScanned}
            />
          </View>
        </>
      ) : (
        <Card>
          <Text style={text.heading}>Kamera izni gerekli</Text>
          <Text style={text.muted}>
            Alıcı cihazdaki eşleştirme QR kodunu taramak için kamera erişimine izin verin.
          </Text>
          <Button title="İzin Ver" onPress={requestPermission} />
        </Card>
      )}
      {error ? <Text style={text.error}>{error}</Text> : null}
    </Screen>
  );
}

type Tone = 'success' | 'warning' | 'danger' | 'muted';

function describeResult(result: string | null): { label: string; tone: Tone } {
  switch (result) {
    case null:
      return { label: 'Henüz mesaj iletilmedi', tone: 'muted' };
    case 'ok':
      return { label: 'İletildi', tone: 'success' };
    case 'queued':
      return { label: 'Ağ bekleniyor, sırada', tone: 'muted' };
    case 'not_configured':
      return { label: 'Eşleşme bilgisi yok', tone: 'danger' };
    case 'rate_limited_queued':
      return { label: 'Hız sınırı aşıldı, sırada bekliyor', tone: 'warning' };
    case 'rate_limited':
      return { label: 'Hız sınırı nedeniyle iletilemedi', tone: 'danger' };
    case 'DeviceNotRegistered':
      return { label: 'Alıcı cihaz kayıtlı değil — yeniden eşleştirin', tone: 'danger' };
    default:
      return { label: `Hata: ${result}`, tone: 'danger' };
  }
}

function PairedView({ onReset }: { onReset: () => void }) {
  const [smsGranted, setSmsGranted] = useState<boolean | null>(null);
  const [contactsGranted, setContactsGranted] = useState<boolean | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean | null>(null);
  const [status, setStatus] = useState<RelayStatus | null>(null);
  const [testing, setTesting] = useState(false);

  const refresh = useCallback(() => {
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS).then(setSmsGranted, () =>
      setSmsGranted(false)
    );
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).then(
      setContactsGranted,
      () => setContactsGranted(false)
    );
    Promise.resolve(SmsRelay?.areNotificationsEnabled() ?? false).then(setNotificationsEnabled);
    Promise.resolve(SmsRelay?.getStatus() ?? null).then(setStatus);
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    // İletim arka planda sürer; ekran açıkken hız sınırı gibi değişiklikler de görünsün.
    const timer = setInterval(() => {
      Promise.resolve(SmsRelay?.getStatus() ?? null).then(setStatus);
    }, STATUS_POLL_MS);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [refresh]);

  const requestSms = async () => {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS);
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
    refresh();
  };

  const requestContacts = async () => {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
    refresh();
  };

  const requestNotifications = async () => {
    // Android 13 öncesinde çalışma zamanı izni yok; kapalıysa yalnızca ayarlardan açılır.
    const result =
      Number(Platform.Version) >= 33
        ? await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
        : PermissionsAndroid.RESULTS.GRANTED;
    if (
      result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ||
      (result === PermissionsAndroid.RESULTS.GRANTED && !SmsRelay?.areNotificationsEnabled())
    ) {
      Linking.openSettings();
    }
    refresh();
  };

  const openBatterySettings = () => {
    Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS').catch(() =>
      Linking.openSettings()
    );
  };

  const sendTest = async () => {
    if (!SmsRelay) return;
    setTesting(true);
    try {
      await SmsRelay.simulateIncomingSms(TEST_SENDER, TEST_BODY);
    } finally {
      setTesting(false);
      refresh();
    }
  };

  const reset = () => {
    Alert.alert('Eşleşmeyi sıfırla', 'Alıcı cihazla eşleşme silinecek ve SMS iletimi duracak.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sıfırla',
        style: 'destructive',
        onPress: async () => {
          await clearPairing();
          SmsRelay?.clear();
          onReset();
        },
      },
    ]);
  };

  const last = describeResult(status?.lastResult ?? null);
  const lastResult = status?.lastResult ?? null;

  return (
    <Screen>
      <Card>
        <StatusPill label="Eşleşti" tone="success" />
        <Text style={text.muted}>
          Bu cihaza gelen her SMS, göndereni ve tüm içeriğiyle AES-256-GCM ile şifrelenip yalnızca
          eşleşmiş alıcıya iletilir. Uygulama kapalıyken de çalışır.
        </Text>
      </Card>

      {lastResult === 'rate_limited_queued' || lastResult === 'rate_limited' ? (
        <RateLimitWarning dropped={lastResult === 'rate_limited'} />
      ) : null}

      {SmsRelay ? (
        <Card>
          <Text style={text.heading}>SMS iletimi</Text>
          <StatusRow
            label="SMS izni"
            value={smsGranted === null ? '…' : smsGranted ? 'Verildi' : 'Verilmedi'}
            tone={smsGranted ? 'success' : 'danger'}
          />
          {smsGranted === false ? (
            <Button title="SMS İzni Ver" onPress={requestSms} />
          ) : null}
          <StatusRow
            label="Rehber izni"
            value={contactsGranted === null ? '…' : contactsGranted ? 'Verildi' : 'Verilmedi'}
            tone={contactsGranted ? 'success' : 'muted'}
          />
          {contactsGranted === false ? (
            <>
              <Text style={text.muted}>
                İsteğe bağlı. Gönderen rehberde kayıtlıysa adı bu telefonda bulunur ve mesajla
                birlikte şifrelenir; sunucuya açık gitmez.
              </Text>
              <Button title="Rehber İzni Ver" variant="secondary" onPress={requestContacts} />
            </>
          ) : null}
          <StatusRow
            label="Bildirim izni"
            value={
              notificationsEnabled === null ? '…' : notificationsEnabled ? 'Verildi' : 'Verilmedi'
            }
            tone={notificationsEnabled ? 'success' : 'warning'}
          />
          {notificationsEnabled === false ? (
            <>
              <Text style={text.muted}>
                Önerilir. Hız sınırı aşıldığında ya da bir mesaj iletilemediğinde, uygulama kapalı
                olsa bile bu telefonda uyarı gösterilir. Bildirimde SMS içeriği yer almaz.
              </Text>
              <Button title="Bildirim İzni Ver" variant="secondary" onPress={requestNotifications} />
            </>
          ) : null}
          <StatusRow
            label="Son iletim"
            value={
              status?.lastAt ? `${last.label} · ${formatListTime(status.lastAt)}` : last.label
            }
            tone={last.tone}
          />
          <Button
            title="Pil Optimizasyonunu Kapat"
            variant="secondary"
            onPress={openBatterySettings}
          />
          <Text style={text.muted}>
            Bazı telefonlar (Xiaomi, Samsung vb.) arka plandaki uygulamaları kapatır. Kesintisiz
            iletim için bu uygulamayı pil optimizasyonundan muaf tutun.
          </Text>
        </Card>
      ) : (
        <Card>
          <Text style={text.error}>
            Bu build’de SMS iletim modülü yok. Yeni bir development build alın.
          </Text>
        </Card>
      )}

      <Button
        title="Test SMS Gönder"
        onPress={sendTest}
        loading={testing}
        disabled={!SmsRelay}
      />

      <View style={styles.spacer} />
      <Button title="Eşleşmeyi Sıfırla" variant="danger" onPress={reset} />
    </Screen>
  );
}

function RateLimitWarning({ dropped }: { dropped: boolean }) {
  return (
    <Card style={[styles.warningCard, dropped && styles.dangerCard]}>
      <Text style={[text.heading, { color: dropped ? colors.danger : colors.warning }]}>
        {dropped ? 'Mesaj iletilemedi' : 'SMS iletimi gecikiyor'}
      </Text>
      <Text style={text.muted}>
        {dropped
          ? 'Sunucunun hız sınırı uzun süre aşıldığı için en az bir mesaj alıcıya ulaşmadı. ' +
            'Kaçan mesajları bu telefonun SMS uygulamasından okuyabilirsiniz.'
          : 'Kısa sürede çok fazla mesaj gönderildiği için sunucunun hız sınırı aşıldı. ' +
            'Mesajlar kaybolmadı; sırada bekliyor ve otomatik olarak yeniden gönderilecek.'}
      </Text>
      <Text style={text.muted}>
        Bu telefona beklenmedik sayıda SMS gelmiyorsa, biri Worker adresini kötüye kullanıyor
        olabilir.
      </Text>
    </Card>
  );
}

function StatusRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: Tone;
}) {
  const color =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
        ? colors.warning
        : tone === 'danger'
          ? colors.danger
          : colors.textMuted;
  return (
    <View style={styles.statusRow}>
      <Text style={text.body}>{label}</Text>
      <Text style={[styles.statusValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  cameraFrame: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  warningCard: { borderColor: colors.warning, borderWidth: 1 },
  dangerCard: { borderColor: colors.danger },
  statusValue: { flexShrink: 1, textAlign: 'right', fontSize: 14, fontWeight: '600' },
  spacer: { flex: 1 },
});
