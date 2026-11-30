import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen, text } from '../../components/ui';
import { deleteThread, useMessageStore } from '../../state/messageStore';
import { colors, spacing } from '../../theme';
import { formatClock, formatDayLabel } from '../../utils/format';
import {
  avatarInitial,
  displayName,
  isPhoneNumber,
  latestName,
  threadKey,
} from '../../utils/messages';

/** Sohbet başlığına dokununca açılan kişi profili: ad, altında numara ve kısa bilgiler. */
export default function ContactScreen() {
  const { thread: key } = useLocalSearchParams<{ thread: string }>();
  const { messages } = useMessageStore();
  const [copied, setCopied] = useState(false);

  const threadMessages = useMemo(
    () => messages.filter((m) => threadKey(m.from) === key),
    [messages, key]
  );

  if (threadMessages.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={text.muted}>Bu sohbette mesaj yok.</Text>
      </View>
    );
  }

  const first = threadMessages[0];
  const last = threadMessages[threadMessages.length - 1];
  const name = latestName(threadMessages);
  const from = last.from;
  const title = displayName({ name, from });
  const phone = isPhoneNumber(from);

  const copyNumber = async () => {
    await Clipboard.setStringAsync(from);
    setCopied(true);
  };

  const call = () => {
    Linking.openURL(`tel:${from.replace(/[^\d+]/g, '')}`).catch(() => {});
  };

  const confirmDelete = () => {
    Alert.alert(title, 'Bu sohbetteki tüm mesajlar bu cihazdan silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          deleteThread(key);
          router.dismissTo('/receiver');
        },
      },
    ]);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{avatarInitial(title)}</Text>
        </View>
        <Text style={styles.name} selectable>
          {title}
        </Text>
        {name ? (
          <Text style={styles.number} selectable>
            {from}
          </Text>
        ) : (
          <Text style={text.muted}>{phone ? 'Rehberde kayıtlı değil' : 'Gönderen kimliği'}</Text>
        )}
      </View>

      <Card>
        <InfoRow label="Mesaj sayısı" value={String(threadMessages.length)} />
        <InfoRow label="İlk mesaj" value={formatDayLabel(first.ts)} />
        <InfoRow
          label="Son mesaj"
          value={`${formatDayLabel(last.ts)} · ${formatClock(last.ts)}`}
        />
      </Card>

      {phone ? (
        <>
          <Button
            title={copied ? 'Numara kopyalandı ✓' : 'Numarayı Kopyala'}
            variant="secondary"
            onPress={copyNumber}
          />
          <Button title="Ara" variant="secondary" onPress={call} />
        </>
      ) : null}

      <View style={styles.spacer} />
      <Button title="Sohbeti Sil" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={text.muted}>{label}</Text>
      <Text style={text.body}>{value}</Text>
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
  header: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { color: colors.accent, fontSize: 36, fontWeight: '700' },
  name: { color: colors.text, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  number: { color: colors.textMuted, fontSize: 16, fontVariant: ['tabular-nums'] },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  spacer: { height: spacing.md },
});
