import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { readInbox, removeInboxItems } from '../utils/inbox';
import { threadKey } from '../utils/messages';
import { extractRelayData } from '../utils/notifications';
import { getOrCreateReceiverKey } from '../utils/storage';
import { ingest, loadMessages, type EncryptedItem } from './messageStore';

function fromNotification(notification: Notifications.Notification): EncryptedItem | null {
  const data = extractRelayData(notification);
  if (!data) return null;
  return {
    ...data,
    fallbackId: notification.request.identifier,
    fallbackTs: notification.date,
  };
}

/** Uygulama kapalıyken gelenler: extension'ın inbox'ı + Bildirim Merkezi'nde duranlar. */
export async function syncPending() {
  const key = await getOrCreateReceiverKey();

  const inbox = await readInbox();
  if (inbox.length > 0) {
    await ingest(
      inbox.map((item) => ({
        encryptedPayload: item.encryptedPayload,
        iv: item.iv,
        fallbackId: item.file.uri,
        fallbackTs: item.receivedAt,
      })),
      key
    );
    removeInboxItems(inbox);
  }

  const presented = await Notifications.getPresentedNotificationsAsync();
  const items = presented.map(fromNotification).filter((item) => item !== null);
  if (items.length > 0) await ingest(items, key);
}

// Soğuk açılışta aynı dokunuş hem getLastNotificationResponse hem listener ile gelebilir.
const openedNotifications = new Set<string>();

async function openFromNotification(notification: Notifications.Notification) {
  const id = notification.request.identifier;
  if (openedNotifications.has(id)) return;
  openedNotifications.add(id);

  const item = fromNotification(notification);
  if (!item) return;
  const [message] = await ingest([item], await getOrCreateReceiverKey());
  if (message) {
    router.push({ pathname: '/receiver/[thread]', params: { thread: threadKey(message.from) } });
  }
}

/** Alıcı ekranı açıkken gelen mesajları arşive alır; bildirime dokunulursa sohbeti açar. */
export function useReceiverSync() {
  useEffect(() => {
    loadMessages();
    syncPending().catch(() => {});

    const initial = Notifications.getLastNotificationResponse();
    if (initial) {
      Notifications.clearLastNotificationResponse();
      openFromNotification(initial.notification).catch(() => {});
    }

    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'active') syncPending().catch(() => {});
    });
    const received = Notifications.addNotificationReceivedListener(async (notification) => {
      const item = fromNotification(notification);
      if (item) await ingest([item], await getOrCreateReceiverKey()).catch(() => {});
    });
    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      Notifications.clearLastNotificationResponse();
      openFromNotification(event.notification).catch(() => {});
    });

    return () => {
      appState.remove();
      received.remove();
      response.remove();
    };
  }, []);
}
