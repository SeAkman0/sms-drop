import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentType } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  EncryptArt,
  ForwardArt,
  PairingArt,
  RouteArt,
  UnlockArt,
  useReduceMotion,
} from '../components/OnboardingArt';
import { Button, text } from '../components/ui';
import { colors, spacing } from '../theme';

type Page = {
  title: string;
  body: string;
  note?: string;
  Art: ComponentType<{ running: boolean }>;
};

const PAGES: Page[] = [
  {
    title: 'SMS’lerin diğer telefonunda',
    body: 'SIM kartın takılı olduğu Android telefona gelen SMS’ler, doğrulama kodları dahil, anında diğer telefonuna (iPhone veya Android) bildirim olarak gelir.',
    note: 'SIM kartın iPhone’daysa çalışmaz; iOS SMS okumaya izin vermez.',
    Art: ForwardArt,
  },
  {
    title: 'Tek seferlik eşleştirme',
    body: 'Alıcı telefondaki QR kodu gönderici Android ile taratırsın. Şifreleme anahtarı yalnızca bu iki telefonda bulunur, internete hiç çıkmaz.',
    Art: PairingArt,
  },
  {
    title: 'Telefonda şifrelenir',
    body: 'Her SMS daha Android’den çıkmadan AES-256 ile şifrelenir.',
    Art: EncryptArt,
  },
  {
    title: 'Yolda kimse okuyamaz',
    body: 'Aradaki sunucular mesajı yalnızca kilitli hâliyle görür. Veritabanı yok, kayıt (log) yok.',
    Art: RouteArt,
  },
  {
    title: 'Sadece alıcı telefonunda açılır',
    body: 'Şifre yalnızca alıcı telefonunda çözülür. Mesajlar göndericiye göre sohbetlere ayrılır, kodlar tek dokunuşla kopyalanır.',
    Art: UnlockArt,
  },
];

/**
 * İlk açılıştaki tanıtım; ardından onay ekranı gelir. Ayarlar'dan `replay=1` ile açılırsa
 * bitince yalnızca geri döner. "Atla" tanıtımı atlar, onayı değil.
 */
export default function OnboardingScreen() {
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const isLast = page === PAGES.length - 1;

  const finish = () => {
    if (replay) router.back();
    else router.replace('/consent');
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    setPage(Math.min(PAGES.length - 1, Math.max(0, next)));
  };

  const next = () => {
    if (isLast) {
      finish();
      return;
    }
    scroller.current?.scrollTo({ x: (page + 1) * width, animated: !reduceMotion });
    setPage(page + 1);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        {!isLast ? (
          <Pressable accessibilityRole="button" onPress={finish} hitSlop={12}>
            <Text style={styles.skip}>Atla</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={styles.pager}>
        {PAGES.map(({ title, body, note, Art }, i) => (
          <View key={title} style={[styles.page, { width }]}>
            <View
              style={styles.art}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants">
              <Art running={i === page && !reduceMotion} />
            </View>
            <View style={styles.copy}>
              <Text style={[text.title, styles.center]} accessibilityRole="header">
                {title}
              </Text>
              <Text style={[styles.body, styles.center]}>{body}</Text>
              {note ? <Text style={[styles.note, styles.center]}>{note}</Text> : null}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View
          style={styles.dots}
          accessible
          accessibilityLabel={`Sayfa ${page + 1} / ${PAGES.length}`}>
          {PAGES.map((p, i) => (
            <View key={p.title} style={[styles.dot, i === page && styles.dotActive]} />
          ))}
        </View>
        <Button title={isLast ? 'Devam' : 'İleri'} onPress={next} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    height: 44,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  skip: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  pager: { flex: 1 },
  page: { flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'center', gap: spacing.xl },
  art: { height: 260, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: spacing.sm },
  center: { textAlign: 'center' },
  body: { color: colors.textMuted, fontSize: 16, lineHeight: 23 },
  note: { color: colors.textMuted, fontSize: 13, lineHeight: 18, opacity: 0.7 },
  footer: { padding: spacing.md, gap: spacing.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.accent },
});
