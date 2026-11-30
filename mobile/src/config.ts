/** iOS App Group: uygulama ile Notification Service Extension arasında Keychain + dosya paylaşımı. */
export const APP_GROUP = 'group.com.samieren.smsdrop';

export const WORKER_URL = process.env.EXPO_PUBLIC_WORKER_URL?.replace(/\/+$/, '') ?? null;
