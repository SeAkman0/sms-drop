import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, text } from '../../components/ui';
import { deleteThread, useMessageStore } from '../../state/messageStore';
import { useReceiverSync } from '../../state/useReceiverSync';
import { colors, spacing } from '../../theme';
import { formatListTime } from '../../utils/format';
import { avatarInitial, displayName, groupThreads, type Thread } from '../../utils/messages';

export default function ThreadListScreen() {
  useReceiverSync();
  const { loaded, messages, lastRead } = useMessageStore();
  const threads = useMemo(() => groupThreads(messages, lastRead), [messages, lastRead]);

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (threads.length === 0) {
    return (
      <View style={styles.empty}>
        <Card>
          <Text style={text.heading}>Henüz mesaj yok</Text>
          <Text style={text.muted}>
            Gönderici cihaza gelen SMS’ler uçtan uca şifreli olarak burada, göndericiye göre
            sohbetlere ayrılmış şekilde görünecek.
          </Text>
          <Button
            title="Eşleştirme QR Kodunu Göster"
            variant="secondary"
            onPress={() => router.push('/pairing')}
          />
        </Card>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.list}
      contentInsetAdjustmentBehavior="automatic"
      data={threads}
      keyExtractor={(thread) => thread.key}
      renderItem={({ item }) => <ThreadRow thread={item} />}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
    />
  );
}

function ThreadRow({ thread }: { thread: Thread }) {
  const unread = thread.unread > 0;
  const title = displayName(thread);

  const confirmDelete = () => {
    Alert.alert(title, 'Bu sohbetteki tüm mesajlar bu cihazdan silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => deleteThread(thread.key) },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/receiver/[thread]', params: { thread: thread.key } })}
      onLongPress={confirmDelete}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{avatarInitial(title)}</Text>
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={[styles.from, unread && styles.fromUnread]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.time, unread && styles.timeUnread]}>
            {formatListTime(thread.last.ts)}
          </Text>
        </View>
        <View style={styles.rowBottom}>
          <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={2}>
            {thread.last.body}
          </Text>
          {unread ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{thread.unread}</Text>
            </View>
          ) : null}
        </View>
      </View>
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
  empty: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  list: { flex: 1, backgroundColor: colors.background },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 4,
  },
  pressed: { backgroundColor: colors.surface },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.accent, fontSize: 18, fontWeight: '700' },
  rowBody: { flex: 1, gap: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowBottom: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  from: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '500' },
  fromUnread: { fontWeight: '700' },
  time: { color: colors.textMuted, fontSize: 13 },
  timeUnread: { color: colors.accent },
  preview: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 19 },
  previewUnread: { color: colors.text },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  badgeText: { color: colors.background, fontSize: 12, fontWeight: '700' },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: spacing.md + 44 + spacing.md,
  },
});
