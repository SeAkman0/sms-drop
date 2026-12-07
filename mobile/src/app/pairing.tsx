import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, Card, Screen, text } from '../components/ui';
import { syncPending } from '../state/useReceiverSync';
import { colors, radius, spacing } from '../theme';
import { PushSetupError, registerForPushToken } from '../utils/notifications';
import { getOrCreateReceiverKey, rotateReceiverKey } from '../utils/storage';

type Setup =
  | { state: 'loading' }
  | { state: 'ready'; secretKey: string; expoPushToken: string }
  | { state: 'error'; message: string };

async function loadSetup(): Promise<Setup> {
  try {
    const secretKey = await getOrCreateReceiverKey();
    const expoPushToken = await registerForPushToken();
    return { state: 'ready', secretKey, expoPushToken };
  } catch (e) {
    const message =
      e instanceof PushSetupError ? e.message : 'Push token alınamadı. Bağlantınızı kontrol edin.';
    return { state: 'error', message };
  }
}

export default function PairingScreen() {
  const [setup, setSetup] = useState<Setup>({ state: 'loading' });
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    loadSetup().then(setSetup);
  }, []);

  const retry = useCallback(() => {
    setSetup({ state: 'loading' });
    loadSetup().then(setSetup);
  }, []);

  const rotate = async () => {
    setRotating(true);
    try {
      // Eski anahtarla şifrelenmiş, henüz arşive alınmamış mesajlar kaybolmasın.
      await syncPending().catch(() => {});
      const secretKey = await rotateReceiverKey();
      setSetup((current) => (current.state === 'ready' ? { ...current, secretKey } : current));
    } catch {
      Alert.alert('Anahtar yenilenemedi', 'Lütfen tekrar deneyin.');
    } finally {
      setRotating(false);
    }
  };

  const confirmRotate = () => {
    Alert.alert(
      'Anahtarı yenile',
      'Yeni bir şifreleme anahtarı oluşturulacak. Bu QR kodu daha önce okutmuş tüm cihazların ' +
        'mesajları artık çözülemez. Gönderici telefonda eşleşmeyi sıfırlayıp yeni QR kodu ' +
        'okutmanız gerekir. Alınmış mesajlar korunur.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Yenile', style: 'destructive', onPress: rotate },
      ]
    );
  };

  return (
    <Screen>
      <Card>
        <Text style={text.heading}>Gönderici cihazla eşleştir</Text>
        {setup.state === 'loading' ? (
          <View style={styles.qrPlaceholder}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : setup.state === 'ready' ? (
          <>
            <Text style={text.muted}>
              Android cihazda Gönderici ekranından bu QR kodu tarayın. QR kod şifreleme anahtarını
              içerir; kimseyle paylaşmayın.
            </Text>
            <View style={styles.qrWrapper}>
              <QRCode
                value={JSON.stringify({
                  expoPushToken: setup.expoPushToken,
                  secretKey: setup.secretKey,
                  platform: Platform.OS,
                })}
                size={240}
                backgroundColor="#FFFFFF"
                color="#000000"
                ecl="M"
              />
            </View>
          </>
        ) : (
          <>
            <Text style={text.error}>{setup.message}</Text>
            <Button title="Tekrar Dene" variant="secondary" onPress={retry} />
          </>
        )}
      </Card>
      {setup.state === 'ready' ? (
        <Card>
          <Text style={text.heading}>Anahtarı yenile</Text>
          <Text style={text.muted}>
            QR kodun başkası tarafından görüldüğünden şüpheleniyorsanız anahtarı yenileyin. Eski
            anahtarla yapılan tüm eşleşmeler geçersiz olur.
          </Text>
          <Button
            title="Anahtarı Yenile"
            variant="danger"
            onPress={confirmRotate}
            loading={rotating}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  qrWrapper: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  qrPlaceholder: { height: 272, alignItems: 'center', justifyContent: 'center' },
});
