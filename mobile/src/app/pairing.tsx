import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, Card, Screen, text } from '../components/ui';
import { colors, radius, spacing } from '../theme';
import { PushSetupError, registerForPushToken } from '../utils/notifications';
import { getOrCreateReceiverKey } from '../utils/storage';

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

  useEffect(() => {
    loadSetup().then(setSetup);
  }, []);

  const retry = useCallback(() => {
    setSetup({ state: 'loading' });
    loadSetup().then(setSetup);
  }, []);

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
