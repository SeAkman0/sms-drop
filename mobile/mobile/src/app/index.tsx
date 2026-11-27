import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { text } from '../components/ui';
import { colors, radius, spacing } from '../theme';
import { getRole, setRole, type Role } from '../utils/storage';

const senderSupported = Platform.OS === 'android';

export default function RoleSelectScreen() {
  const [role, setRoleState] = useState<Role | null | undefined>(undefined);

  useEffect(() => {
    getRole().then(setRoleState, () => setRoleState(null));
  }, []);

  if (role === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (role) return <Redirect href={`/${role}`} />;

  const choose = async (selected: Role) => {
    await setRole(selected);
    router.replace(`/${selected}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="SMS Drop"
        />
        <Text style={[text.muted, styles.tagline]}>
          Bu cihazın rolünü seçin. Mesajlar uçtan uca şifrelenir; sunucu içeriği göremez.
        </Text>
      </View>

      <RoleCard
        title="Gönderici"
        subtitle="SIM Takılı Cihaz"
        description="Gelen tüm SMS’leri (kodlar dahil) şifreleyip eşleşmiş cihaza iletir."
        disabled={!senderSupported}
        warning={
          senderSupported ? undefined : 'Arka plan SMS dinleme yalnızca Android’de desteklenir'
        }
        onPress={() => choose('sender')}
      />
      <RoleCard
        title="Alıcı"
        subtitle="Bildirimleri Alacak Cihaz"
        description="SMS’leri bildirim olarak alır, göndericiye göre sohbetlerde gösterir; kodları tek dokunuşla kopyalar."
        onPress={() => choose('receiver')}
      />
    </SafeAreaView>
  );
}

function RoleCard({
  title,
  subtitle,
  description,
  disabled = false,
  warning,
  onPress,
}: {
  title: string;
  subtitle: string;
  description: string;
  disabled?: boolean;
  warning?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, disabled && styles.disabled]}>
      <Text style={text.heading}>
        {title} <Text style={styles.subtitle}>({subtitle})</Text>
      </Text>
      <Text style={text.muted}>{description}</Text>
      {warning ? <Text style={styles.warning}>{warning}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
    gap: spacing.md,
    justifyContent: 'center',
  },
  header: { gap: spacing.md, marginBottom: spacing.md, alignItems: 'center' },
  // logo.png 720x495
  logo: { width: '72%', aspectRatio: 720 / 495 },
  tagline: { textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: { borderColor: colors.accent },
  disabled: { opacity: 0.5 },
  subtitle: { color: colors.textMuted, fontWeight: '400' },
  warning: { color: colors.warning, fontSize: 13, marginTop: spacing.xs },
});
