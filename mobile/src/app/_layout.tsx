import * as Notifications from 'expo-notifications';
import { Link, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../theme';

// Uygulama açıkken gelen bildirimler de banner olarak gösterilsin.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function SettingsLink() {
  return (
    <Link href="/settings" style={styles.headerLink}>
      <Text>Ayarlar</Text>
    </Link>
  );
}

function ReceiverHeaderLinks() {
  return (
    <View style={styles.headerLinks}>
      <Link href="/pairing" style={styles.headerLink}>
        <Text>Eşleştir</Text>
      </Link>
      <SettingsLink />
    </View>
  );
}

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen
          name="consent"
          options={{
            title: 'Kullanım Koşulları',
            headerBackVisible: false,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="terms"
          options={{ title: 'Kullanım Koşulları', presentation: 'modal' }}
        />
        <Stack.Screen
          name="sender"
          options={{ title: 'Gönderici', headerRight: SettingsLink, headerBackVisible: false }}
        />
        <Stack.Screen
          name="receiver/index"
          options={{ title: 'Mesajlar', headerRight: ReceiverHeaderLinks, headerBackVisible: false }}
        />
        <Stack.Screen name="receiver/[thread]" options={{ title: '', headerBackTitle: 'Mesajlar' }} />
        <Stack.Screen name="contact/[thread]" options={{ title: 'Kişi', presentation: 'modal' }} />
        <Stack.Screen name="pairing" options={{ title: 'Eşleştirme', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Ayarlar', presentation: 'modal' }} />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  headerLinks: { flexDirection: 'row', gap: spacing.md },
  headerLink: { color: colors.accent, fontSize: 16, padding: 4 },
});
