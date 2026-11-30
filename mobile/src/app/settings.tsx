import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';

import { Button, Card, Screen, text } from '../components/ui';
import { deleteAllMessages } from '../state/messageStore';
import { clearRole, getRole, type Role } from '../utils/storage';

export default function SettingsScreen() {
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    getRole().then(setRole, () => {});
  }, []);

  const resetRole = () => {
    Alert.alert(
      'Rolü sıfırla',
      'Rol seçim ekranına döneceksiniz. Eşleşme bilgileri, anahtarlar ve mesajlar korunur.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sıfırla',
          style: 'destructive',
          onPress: async () => {
            await clearRole();
            router.dismissAll();
            router.replace('/');
          },
        },
      ]
    );
  };

  // Ayarlar modal; tanıtım tam ekran açılsın diye önce modal kapatılır.
  const replayOnboarding = () => {
    router.back();
    router.push({ pathname: '/onboarding', params: { replay: '1' } });
  };

  const deleteMessages = () => {
    Alert.alert('Tüm mesajları sil', 'Bu cihazdaki bütün sohbetler kalıcı olarak silinecek.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: deleteAllMessages },
    ]);
  };

  return (
    <Screen>
      {role === 'receiver' ? (
        <Card>
          <Text style={text.heading}>Mesajlar</Text>
          <Text style={text.muted}>
            Mesajlar yalnızca bu cihazda, şifreli olarak saklanır. Sunucuda kopyası yoktur.
          </Text>
          <Button title="Tüm Mesajları Sil" variant="danger" onPress={deleteMessages} />
        </Card>
      ) : null}
      <Card>
        <Text style={text.heading}>Hakkında</Text>
        <Button
          title="Kullanım koşulları ve uyarılar"
          variant="secondary"
          onPress={() => router.push('/terms')}
        />
        <Button title="Tanıtımı tekrar izle" variant="secondary" onPress={replayOnboarding} />
      </Card>
      <Card>
        <Text style={text.heading}>Cihaz rolü</Text>
        <Text style={text.muted}>
          Bu cihazın Gönderici veya Alıcı rolünü değiştirmek için rolü sıfırlayın.
        </Text>
        <Button title="Rolü Sıfırla" variant="danger" onPress={resetRole} />
      </Card>
    </Screen>
  );
}
