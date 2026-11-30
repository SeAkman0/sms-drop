import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { decryptMessage, encryptMessage } from '../utils/crypto';
import { mergeMessages, parsePayload, threadKey, type SmsMessage } from '../utils/messages';
import { getStorageKey } from '../utils/storage';

export type EncryptedItem = {
  encryptedPayload: string;
  iv: string;
  /** v1 (düz metin) payload'larda kimlik ve zaman bu değerlerden alınır. */
  fallbackId: string;
  fallbackTs: number;
};

type State = {
  loaded: boolean;
  messages: SmsMessage[];
  /** threadKey → o sohbette okunmuş son mesajın zamanı */
  lastRead: Record<string, number>;
};

type Archive = Pick<State, 'messages' | 'lastRead'>;

let state: State = { loaded: false, messages: [], lastRead: {} };
const listeners = new Set<() => void>();

function setState(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

// Mesaj arşivi diskte yalnızca şifreli tutulur (cihazdan çıkmayan ayrı bir anahtarla).
const archiveFile = () => new File(Paths.document, 'messages.enc');

let loading: Promise<void> | null = null;

export function loadMessages(): Promise<void> {
  loading ??= (async () => {
    try {
      const file = archiveFile();
      if (file.exists) {
        const { encryptedPayload, iv } = JSON.parse(await file.text());
        const archive = JSON.parse(
          decryptMessage(encryptedPayload, iv, await getStorageKey())
        ) as Partial<Archive>;
        setState({
          loaded: true,
          messages: archive.messages ?? [],
          lastRead: archive.lastRead ?? {},
        });
        return;
      }
    } catch {
      // Arşiv okunamadı (ör. anahtar silinmiş): boş başlanır.
    }
    setState({ ...state, loaded: true });
  })();
  return loading;
}

let writing: Promise<void> = Promise.resolve();

function persist(): Promise<void> {
  writing = writing
    .then(async () => {
      const archive: Archive = { messages: state.messages, lastRead: state.lastRead };
      const encrypted = encryptMessage(JSON.stringify(archive), await getStorageKey());
      await archiveFile().write(JSON.stringify(encrypted));
    })
    .catch(() => {
      // Yazılamazsa bir sonraki değişiklikte yeniden denenir.
    });
  return writing;
}

/** Şifreli payload'ları çözüp arşive ekler; aynı mesaj ikinci kez eklenmez. Eklenenleri döndürür. */
export async function ingest(items: EncryptedItem[], secretKey: string): Promise<SmsMessage[]> {
  await loadMessages();
  const decoded: SmsMessage[] = [];
  for (const item of items) {
    try {
      const plaintext = decryptMessage(item.encryptedPayload, item.iv, secretKey);
      decoded.push(parsePayload(plaintext, { id: item.fallbackId, ts: item.fallbackTs }));
    } catch {
      // Bu cihazın anahtarıyla şifrelenmemiş: yok sayılır.
    }
  }

  const merged = mergeMessages(state.messages, decoded);
  if (merged !== state.messages) {
    setState({ ...state, messages: merged });
    await persist();
  }
  return decoded;
}

export function markThreadRead(key: string) {
  const latest = state.messages
    .filter((m) => threadKey(m.from) === key)
    .reduce((max, m) => Math.max(max, m.ts), 0);
  if (latest <= (state.lastRead[key] ?? 0)) return;
  setState({ ...state, lastRead: { ...state.lastRead, [key]: latest } });
  persist();
}

export function deleteThread(key: string) {
  const { [key]: _removed, ...lastRead } = state.lastRead;
  setState({
    ...state,
    messages: state.messages.filter((m) => threadKey(m.from) !== key),
    lastRead,
  });
  persist();
}

export function deleteAllMessages() {
  setState({ ...state, messages: [], lastRead: {} });
  persist();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMessageStore(): State {
  return useSyncExternalStore(subscribe, () => state);
}
