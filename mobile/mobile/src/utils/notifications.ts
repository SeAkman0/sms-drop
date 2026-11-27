import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export type RelayData = {
  encryptedPayload: string;
  iv: string;
};

export class PushSetupError extends Error {}

export function extractRelayData(notification: Notifications.Notification): RelayData | null {
  const data = notification.request.content.data;
  if (typeof data?.encryptedPayload === 'string' && typeof data?.iv === 'string') {
    return { encryptedPayload: data.encryptedPayload, iv: data.iv };
  }
  return null;
}

export async function registerForPushToken(): Promise<string> {
  if (!Device.isDevice) {
    throw new PushSetupError('Push bildirimleri yalnızca fiziksel cihazda çalışır.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Doğrulama Kodları',
      importance: AndroidImportance.MAX,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== 'granted') {
    throw new PushSetupError('Bildirim izni verilmedi. Ayarlardan izin verip tekrar deneyin.');
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    throw new PushSetupError(
      'EAS projectId bulunamadı. Projede "npx eas-cli@latest init" çalıştırın.'
    );
  }

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}
