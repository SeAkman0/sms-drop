import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ConsentDocument } from '../components/ConsentDocument';
import { Button, text } from '../components/ui';
import { CONSENT_CHECKBOXES, CONSENT_VERSION } from '../legal/consent';
import { colors, radius, spacing } from '../theme';
import { saveConsent } from '../utils/storage';

// Metnin sonu bu kadar yaklaşınca "sona kadar kaydırıldı" sayılır.
const END_SLOP = 24;

/** Zorunlu onay: geri dönülemez, atlanamaz; kabul edilince rol seçimine geçilir. */
export default function ConsentScreen() {
  const [reachedEnd, setReachedEnd] = useState(false);
  const [checked, setChecked] = useState(() => CONSENT_CHECKBOXES.map(() => false));
  const [saving, setSaving] = useState(false);
  const textEndY = useRef<number | null>(null);
  const viewportHeight = useRef(0);
  const scrollY = useRef(0);

  // Android geri tuşu onay ekranını atlatmasın.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
    }, [])
  );

  const updateReachedEnd = () => {
    if (textEndY.current === null || viewportHeight.current === 0) return;
    if (scrollY.current + viewportHeight.current >= textEndY.current - END_SLOP) {
      setReachedEnd(true);
    }
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = event.nativeEvent.contentOffset.y;
    updateReachedEnd();
  };

  const onViewportLayout = (event: LayoutChangeEvent) => {
    viewportHeight.current = event.nativeEvent.layout.height;
    updateReachedEnd();
  };

  const onTextEndLayout = (event: LayoutChangeEvent) => {
    textEndY.current = event.nativeEvent.layout.y;
    updateReachedEnd();
  };

  const toggle = (index: number) =>
    setChecked((current) => current.map((value, i) => (i === index ? !value : value)));

  const allChecked = checked.every(Boolean);

  const accept = async () => {
    setSaving(true);
    try {
      await saveConsent(CONSENT_VERSION);
      router.replace('/');
    } catch {
      setSaving(false);
      Alert.alert('Onay kaydedilemedi', 'Lütfen tekrar deneyin.');
    }
  };

  const decline = () => {
    Alert.alert('Onay gerekli', 'Bu koşulları kabul etmeden SMS Drop kullanılamaz.');
  };

  const hint = !reachedEnd
    ? 'Devam etmek için metni sonuna kadar oku.'
    : !allChecked
      ? 'Devam etmek için üç kutuyu da işaretle.'
      : null;

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        onLayout={onViewportLayout}
        onScroll={onScroll}
        scrollEventThrottle={100}>
        <ConsentDocument />
        <View onLayout={onTextEndLayout} />

        <View style={styles.checkboxes}>
          <Text style={text.heading} accessibilityRole="header">
            Onay
          </Text>
          {!reachedEnd ? (
            <Text style={text.muted}>Kutular, metni sonuna kadar kaydırdığında açılır.</Text>
          ) : null}
          {CONSENT_CHECKBOXES.map((label, i) => (
            <Checkbox
              key={label}
              label={label}
              checked={checked[i]}
              disabled={!reachedEnd}
              onToggle={() => toggle(i)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {hint ? <Text style={[text.muted, styles.hint]}>{hint}</Text> : null}
        <Button
          title="Kabul ediyorum ve devam et"
          onPress={accept}
          disabled={!reachedEnd || !allChecked}
          loading={saving}
        />
        <Button title="Kabul etmiyorum" variant="secondary" onPress={decline} />
      </View>
    </SafeAreaView>
  );
}

function Checkbox({
  label,
  checked,
  disabled,
  onToggle,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onToggle}
      style={({ pressed }) => [styles.checkRow, pressed && styles.pressed, disabled && styles.disabled]}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? (
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke={colors.background}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        ) : null}
      </View>
      <Text style={[text.body, styles.checkLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg },
  checkboxes: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md - 4,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  pressed: { backgroundColor: colors.surface },
  disabled: { opacity: 0.4 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -1,
  },
  boxChecked: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkLabel: { flex: 1 },
  footer: {
    padding: spacing.md,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  hint: { textAlign: 'center' },
});
