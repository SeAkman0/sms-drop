import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { APP_GROUP } from '../config';

export type InboxItem = {
  file: File;
  encryptedPayload: string;
  iv: string;
  receivedAt: number;
};

function inboxDirectory(): Directory | null {
  if (Platform.OS !== 'ios') return null;
  const container = Paths.appleSharedContainers[APP_GROUP];
  return container ? new Directory(container, 'inbox') : null;
}

/**
 * Notification Service Extension'ın App Group'a bıraktığı şifreli mesajları okur.
 * Uygulama kapalıyken gelen mesajlar bu sayede kaybolmaz. Dosyalar hâlâ şifrelidir.
 */
export async function readInbox(): Promise<InboxItem[]> {
  const directory = inboxDirectory();
  if (!directory?.exists) return [];

  const items: InboxItem[] = [];
  for (const entry of directory.list()) {
    if (!(entry instanceof File) || !entry.uri.endsWith('.json')) continue;
    try {
      const value = JSON.parse(await entry.text()) as Partial<InboxItem>;
      if (typeof value.encryptedPayload === 'string' && typeof value.iv === 'string') {
        items.push({
          file: entry,
          encryptedPayload: value.encryptedPayload,
          iv: value.iv,
          receivedAt: typeof value.receivedAt === 'number' ? value.receivedAt : Date.now(),
        });
        continue;
      }
    } catch {
      // Okunamayan dosya aşağıda silinir.
    }
    entry.delete();
  }
  return items;
}

export function removeInboxItems(items: InboxItem[]) {
  for (const item of items) {
    try {
      item.file.delete();
    } catch {
      // Zaten silinmiş olabilir.
    }
  }
}
