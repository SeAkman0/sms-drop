import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { ConsentDocument } from '../components/ConsentDocument';
import { Card, Screen, text } from '../components/ui';
import { CONSENT_VERSION } from '../legal/consent';
import { getConsent, type Consent } from '../utils/storage';

function formatAcceptedAt(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Ayarlar → Kullanım koşulları ve uyarılar: kabul edilmiş metnin salt okunur görünümü. */
export default function TermsScreen() {
  const [consent, setConsent] = useState<Consent | null | undefined>(undefined);

  useEffect(() => {
    getConsent().then(setConsent, () => setConsent(null));
  }, []);

  return (
    <Screen>
      {consent === undefined ? null : (
        <Card>
          <Text style={text.muted}>
            {consent
              ? `Sürüm ${consent.version} metnini ${formatAcceptedAt(consent.acceptedAt)} tarihinde kabul ettin.`
              : 'Bu cihazda kayıtlı bir onay bulunamadı.'}
          </Text>
          {consent && consent.version !== CONSENT_VERSION ? (
            <Text style={text.muted}>
              Geçerli sürüm {CONSENT_VERSION}; uygulama bir sonraki açılışta onayını isteyecek.
            </Text>
          ) : null}
          <Text style={text.muted}>Onay kaydı yalnızca bu cihazda tutulur.</Text>
        </Card>
      )}
      <ConsentDocument />
    </Screen>
  );
}
