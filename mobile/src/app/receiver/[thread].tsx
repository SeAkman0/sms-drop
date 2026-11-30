import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { text } from '../../components/ui';
import { deleteThread, markThreadRead, useMessageStore } from '../../state/messageStore';
import { colors, radius, spacing } from '../../theme';
import { formatClock, formatDayLabel, isSameDay } from '../../utils/format';
import { extractOtp, latestName, threadKey, type SmsMessage } from '../../utils/messages';

type Row = { type: 'day'; key: string; ts: number } | { type: 'message'; key: string; message: SmsMessage };

export default function ThreadScreen() {
  const { thread: key } = useLocalSearchParams<{ thread: string }>();
  const { messages } = useMessageStore();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadMessages = useMemo(
    () => messages.filter((m) => threadKey(m.from) === key),
    [messages, key]
  );
  const last = threadMessages[threadMessages.length - 1];
  const name = useMemo(() => latestName(threadMessages), [threadMessages]);

  useEffect(() => {
    if (last) markThreadRead(key);
  }, [key, last]);

  // Liste ters çevrili (en yeni altta); gün ayracı o günün mesajlarının üstünde durur.
  const rows = useMemo(() => {
    const result: Row[] = [];
    threadMessages.forEach((message, index) => {
      const previous = threadMessages[index - 1];
      if (!previous || !isSameDay(previous.ts, message.ts)) {
        result.push({ type: 'day', key: `day-${message.id}`, ts: message.ts });
      }
      result.push({ type: 'message', key: message.id, message });
    });
    return result.reverse();
  }, [threadMessages]);

  const copy = async (id: string, value: string) => {
    await Clipboard.setStringAsync(value);
    setCopiedId(id);
  };

  const confirmDelete = () => {
    Alert.alert('Sohbeti sil', 'Bu sohbetteki tüm mesajlar bu cihazdan silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          deleteThread(key);
          router.back();
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: name ?? last?.from ?? '',
          headerTitle: () =>
            last ? <HeaderTitle thread={key} name={name} from={last.from} /> : null,
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={confirmDelete} hitSlop={8}>
              <Text style={styles.headerAction}>Sil</Text>
            </Pressable>
          ),
        }}
      />
      {rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={text.muted}>Bu sohbette mesaj yok.</Text>
        </View>
      ) : (
        <FlatList
          inverted
          style={styles.list}
          contentContainerStyle={styles.content}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item }) =>
            item.type === 'day' ? (
              <Text style={styles.day}>{formatDayLabel(item.ts)}</Text>
            ) : (
              <Bubble
                message={item.message}
                copied={copiedId === item.message.id}
                copiedCode={copiedId === `otp-${item.message.id}`}
                onCopy={copy}
              />
            )
          }
        />
      )}
    </>
  );
}

/** Kayıtlı kişide üstte ad, altında numara; dokununca kişi profili açılır. */
function HeaderTitle({ thread, name, from }: { thread: string; name?: string; from: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name ? `${name}, ${from}. Kişi bilgisi` : `${from}. Kişi bilgisi`}
      onPress={() => router.push({ pathname: '/contact/[thread]', params: { thread } })}
      hitSlop={8}
      style={({ pressed }) => [styles.headerTitle, pressed && styles.headerTitlePressed]}>
      <Text style={styles.headerName} numberOfLines={1}>
        {name ?? from}
      </Text>
      {name ? (
        <Text style={styles.headerNumber} numberOfLines={1}>
          {from}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Bubble({
  message,
  copied,
  copiedCode,
  onCopy,
}: {
  message: SmsMessage;
  copied: boolean;
  copiedCode: boolean;
  onCopy: (id: string, value: string) => void;
}) {
  const otp = extractOtp(message.body);

  return (
    <View style={styles.bubbleRow}>
      <Pressable
        onLongPress={() => onCopy(message.id, message.body)}
        delayLongPress={300}
        style={({ pressed }) => [styles.bubble, pressed && styles.bubblePressed]}>
        <Text style={styles.body} selectable>
          {message.body}
        </Text>
        <Text style={styles.meta}>{copied ? 'Mesaj kopyalandı ✓' : formatClock(message.ts)}</Text>
      </Pressable>
      {otp ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onCopy(`otp-${message.id}`, otp)}
          style={({ pressed }) => [styles.otp, pressed && styles.otpPressed]}>
          <Text style={styles.otpText}>
            {copiedCode ? `${otp} kopyalandı ✓` : `Kodu kopyala · ${otp}`}
          </Text>
        </Pressable>
      ) : null}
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
  list: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  headerAction: { color: colors.danger, fontSize: 16, padding: 4 },
  headerTitle: { alignItems: 'center', maxWidth: 220 },
  headerTitlePressed: { opacity: 0.6 },
  headerName: { color: colors.text, fontSize: 17, fontWeight: '600' },
  headerNumber: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  day: {
    alignSelf: 'center',
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginVertical: spacing.sm,
  },
  bubbleRow: { alignItems: 'flex-start', gap: spacing.xs },
  bubble: {
    maxWidth: '85%',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    borderBottomLeftRadius: 4,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + 2,
    gap: spacing.xs,
  },
  bubblePressed: { borderColor: colors.accent },
  body: { color: colors.text, fontSize: 16, lineHeight: 22 },
  meta: { color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end' },
  otp: {
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  otpPressed: { backgroundColor: colors.surface },
  otpText: { color: colors.accent, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
