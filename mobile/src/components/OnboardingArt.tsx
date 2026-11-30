import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, radius, spacing } from '../theme';

/** Sistem ayarlarındaki "animasyonları azalt" tercihi; açıksa çizimler statik gösterilir. */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion, () => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);
  return reduceMotion;
}

/**
 * 0 → 1 arası tekrar eden zaman çizelgesi. Çalışmıyorsa (sayfa görünmüyor ya da animasyonlar
 * azaltılmış) `still` değerinde durur; her çizim bu değerle anlamlı bir statik kare verir.
 */
function useLoop(running: boolean, duration: number, still: number): Animated.Value {
  const [value] = useState(() => new Animated.Value(still));
  useEffect(() => {
    if (!running) {
      value.setValue(still);
      return;
    }
    value.setValue(0);
    const loop = Animated.loop(
      Animated.timing(value, {
        toValue: 1,
        duration,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [running, duration, still, value]);
  return value;
}

const at = (t: Animated.Value, inputRange: number[], outputRange: number[]) =>
  t.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

type ArtProps = { running: boolean };

// --- Simgeler ---------------------------------------------------------------------------

function Phone({ kind, scale = 1 }: { kind: 'android' | 'iphone'; scale?: number }) {
  return (
    <Svg width={60 * scale} height={110 * scale} viewBox="0 0 60 110">
      <Rect
        x={2}
        y={2}
        width={56}
        height={106}
        rx={kind === 'iphone' ? 12 : 8}
        fill={colors.surface}
        stroke={colors.textMuted}
        strokeWidth={2}
      />
      <Rect x={6} y={13} width={48} height={84} rx={3} fill={colors.surfaceMuted} />
      {kind === 'iphone' ? (
        <Rect x={22} y={6} width={16} height={4} rx={2} fill={colors.textMuted} />
      ) : (
        <>
          <Circle cx={30} cy={8} r={2.2} fill={colors.textMuted} />
          <Rect x={24} y={101} width={12} height={2} rx={1} fill={colors.textMuted} />
        </>
      )}
    </Svg>
  );
}

function SimCard() {
  return (
    <Svg width={22} height={28} viewBox="0 0 22 28">
      <Path d="M2 2h12l6 6v18H2z" fill={colors.warning} />
      <Rect x={6} y={12} width={10} height={9} rx={1.5} fill={colors.background} opacity={0.6} />
    </Svg>
  );
}

function KeyIcon({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={8} cy={12} r={4.5} fill="none" stroke={colors.warning} strokeWidth={2.4} />
      <Path
        d="M12.5 12H21M18 12v3M21 12v2.5"
        stroke={colors.warning}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Kilit: gövde sabit, halka `lift` kadar yukarıda (0 = kapalı). */
function Lock({ lift, size = 1 }: { lift: Animated.AnimatedInterpolation<number> | number; size?: number }) {
  return (
    <View style={{ width: 44 * size, height: 58 * size }}>
      <Animated.View style={[styles.shackle, { transform: [{ translateY: lift }] }]}>
        <Svg width={44 * size} height={30 * size} viewBox="0 0 44 30">
          <Path
            d="M11 30V17a11 11 0 0 1 22 0v13"
            stroke={colors.accent}
            strokeWidth={5}
            fill="none"
          />
        </Svg>
      </Animated.View>
      <Svg
        width={44 * size}
        height={32 * size}
        viewBox="0 0 44 32"
        style={{ position: 'absolute', top: 26 * size }}>
        <Rect x={2} y={0} width={40} height={32} rx={7} fill={colors.accent} />
        <Circle cx={22} cy={13} r={4} fill={colors.background} />
        <Rect x={20} y={14} width={4} height={10} rx={2} fill={colors.background} />
      </Svg>
    </View>
  );
}

function Caption({ children }: { children: string }) {
  return <Text style={styles.caption}>{children}</Text>;
}

// --- 1. SMS'lerin diğer telefonunda -------------------------------------------------------

const TRACK = 96;
const BUBBLE = 34;

export function ForwardArt({ running }: ArtProps) {
  const t = useLoop(running, 2000, 0.5);
  // Alıcı simgesi her mesajda değişir: iki mesajlık (4 sn) döngü.
  const swap = useLoop(running, 4000, 0);

  return (
    <View style={styles.row}>
      <View style={styles.device}>
        <View>
          <Phone kind="android" />
          <View style={styles.simBadge}>
            <SimCard />
          </View>
        </View>
        <Caption>Android + SIM</Caption>
      </View>

      <View style={styles.track}>
        <Animated.View
          style={[
            styles.bubble,
            {
              opacity: at(t, [0, 0.15, 0.85, 1], [0, 1, 1, 0]),
              transform: [{ translateX: at(t, [0, 1], [0, TRACK - BUBBLE]) }],
            },
          ]}>
          <Text style={styles.bubbleText}>SMS</Text>
        </Animated.View>
      </View>

      <View style={styles.device}>
        <View>
          <Animated.View style={{ opacity: at(swap, [0, 0.45, 0.5, 0.95, 1], [1, 1, 0, 0, 1]) }}>
            <Phone kind="iphone" />
          </Animated.View>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { opacity: at(swap, [0, 0.45, 0.5, 0.95, 1], [0, 0, 1, 1, 0]) },
            ]}>
            <Phone kind="android" />
          </Animated.View>
        </View>
        <Caption>iPhone / Android</Caption>
      </View>
    </View>
  );
}

// --- 2. Tek seferlik eşleştirme -----------------------------------------------------------

const QR = 120;

/** Okunabilir bir kod değil, yalnızca QR görünümü. */
function QrPattern() {
  const finder = (x: number, y: number) => (
    <>
      <Rect x={x} y={y} width={28} height={28} rx={3} fill={colors.text} />
      <Rect x={x + 5} y={y + 5} width={18} height={18} rx={2} fill={colors.surface} />
      <Rect x={x + 9} y={y + 9} width={10} height={10} rx={1} fill={colors.text} />
    </>
  );
  const modules = [
    [44, 10], [56, 10], [44, 22], [68, 22], [56, 34], [10, 46], [34, 46], [58, 46],
    [82, 46], [94, 58], [46, 58], [22, 58], [70, 70], [46, 82], [58, 94], [82, 82],
    [94, 94], [70, 94], [46, 106], [82, 106], [106, 70], [34, 70],
  ];
  return (
    <Svg width={QR} height={QR} viewBox="0 0 120 120">
      <Rect x={0} y={0} width={120} height={120} rx={10} fill={colors.surface} />
      {finder(6, 6)}
      {finder(86, 6)}
      {finder(6, 86)}
      {modules.map(([x, y]) => (
        <Rect key={`${x}-${y}`} x={x} y={y} width={9} height={9} rx={1.5} fill={colors.text} />
      ))}
    </Svg>
  );
}

export function PairingArt({ running }: ArtProps) {
  const t = useLoop(running, 2000, 0.75);
  return (
    <View style={styles.column}>
      <View style={styles.qrFrame}>
        <QrPattern />
        <Animated.View
          style={[
            styles.scanLine,
            { transform: [{ translateY: at(t, [0, 0.45, 0.9, 1], [6, QR - 8, 6, 6]) }] },
          ]}
        />
      </View>
      <View style={styles.row}>
        <Phone kind="iphone" scale={0.55} />
        <Animated.View
          style={{
            opacity: at(t, [0, 0.45, 0.6, 0.9, 1], [0, 0, 1, 1, 0]),
            transform: [{ scale: at(t, [0, 0.45, 0.6, 1], [0.6, 0.6, 1, 1]) }],
          }}>
          <KeyIcon />
        </Animated.View>
        <Phone kind="android" scale={0.55} />
      </View>
    </View>
  );
}

// --- 3. Telefonda şifrelenir ---------------------------------------------------------------

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

export function EncryptArt({ running }: ArtProps) {
  const t = useLoop(running, 2000, 0.75);
  const plain = at(t, [0, 0.35, 0.5, 0.9, 1], [1, 1, 0, 0, 1]);
  const cipher = at(t, [0, 0.35, 0.5, 0.9, 1], [0, 0, 1, 1, 0]);

  return (
    <View style={styles.column}>
      <View style={styles.codeBox}>
        <Animated.Text style={[styles.code, { opacity: plain }]}>Kodunuz: 482913</Animated.Text>
        <Animated.Text style={[styles.code, styles.codeCipher, { opacity: cipher }]}>
          {'x9#Q&v@2!kZ%7'}
        </Animated.Text>
      </View>
      <Lock lift={at(t, [0, 0.4, 0.55, 0.9, 1], [-9, -9, 0, 0, -9])} />
    </View>
  );
}

// --- 4. Yolda kimse okuyamaz ---------------------------------------------------------------

const ROUTE = [
  { name: 'Android', encryptedOnly: false },
  { name: 'Cloudflare', encryptedOnly: true },
  { name: 'Expo', encryptedOnly: true },
  { name: 'Apple / Google', encryptedOnly: true },
  { name: 'Alıcı telefon', encryptedOnly: false },
];
const STEP = 44;

export function RouteArt({ running }: ArtProps) {
  const t = useLoop(running, 2000, 0.5);
  const last = (ROUTE.length - 1) * STEP;

  return (
    <View style={styles.route}>
      <View style={[styles.routeLine, { height: last }]} />
      {ROUTE.map((node, i) => (
        <View key={node.name} style={[styles.routeRow, { top: i * STEP }]}>
          <View style={[styles.routeDot, node.encryptedOnly && styles.routeDotMiddle]} />
          <Text style={styles.routeName}>{node.name}</Text>
          {node.encryptedOnly ? (
            <View style={styles.tag}>
              <Text style={styles.tagText}>yalnızca şifreli veri</Text>
            </View>
          ) : null}
        </View>
      ))}
      <Animated.View
        style={[
          styles.packet,
          {
            opacity: at(t, [0, 0.08, 0.92, 1], [0, 1, 1, 0]),
            transform: [{ translateY: at(t, [0, 1], [0, last]) }],
          },
        ]}>
        <Lock lift={0} size={0.4} />
      </Animated.View>
    </View>
  );
}

// --- 5. Sadece alıcı telefonunda açılır ----------------------------------------------------

export function UnlockArt({ running }: ArtProps) {
  const t = useLoop(running, 2000, 0.85);
  return (
    <View style={styles.column}>
      <Lock lift={at(t, [0, 0.12, 0.25, 0.92, 1], [0, 0, -9, -9, 0])} />
      <Animated.View
        style={[
          styles.notification,
          {
            opacity: at(t, [0, 0.22, 0.38, 0.92, 1], [0, 0, 1, 1, 0]),
            transform: [{ translateY: at(t, [0, 0.22, 0.38], [-18, -18, 0]) }],
          },
        ]}>
        <Text style={styles.notificationTitle}>Banka</Text>
        <Text style={styles.notificationBody}>
          Doğrulama kodunuz: <Text style={styles.notificationCode}>482913</Text>
        </Text>
        <Animated.View
          style={[
            styles.tap,
            {
              opacity: at(t, [0, 0.5, 0.56, 0.7], [0, 0, 0.5, 0]),
              transform: [{ scale: at(t, [0, 0.5, 0.7], [0.4, 0.4, 1.4]) }],
            },
          ]}
        />
      </Animated.View>
      <Animated.View style={[styles.copied, { opacity: at(t, [0, 0.62, 0.7, 0.92, 1], [0, 0, 1, 1, 0]) }]}>
        <Text style={styles.copiedText}>Kopyalandı</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  column: { alignItems: 'center', gap: spacing.lg },
  device: { alignItems: 'center', gap: spacing.sm },
  caption: { color: colors.textMuted, fontSize: 12 },
  simBadge: { position: 'absolute', right: -10, bottom: -6 },
  track: { width: TRACK, height: BUBBLE, justifyContent: 'center' },
  bubble: {
    width: BUBBLE,
    height: 24,
    borderRadius: 12,
    borderBottomLeftRadius: 4,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleText: { color: colors.background, fontSize: 10, fontWeight: '800' },
  qrFrame: {
    width: QR + 16,
    height: QR + 16,
    padding: 8,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.accent,
    overflow: 'hidden',
  },
  scanLine: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.accent,
  },
  shackle: { position: 'absolute', top: 0, left: 0 },
  codeBox: {
    minWidth: 220,
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  code: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    textAlign: 'center',
    color: colors.text,
    fontFamily: MONO,
    fontSize: 16,
  },
  codeCipher: { color: colors.accent },
  route: { width: 260, height: (ROUTE.length - 1) * STEP + 24 },
  routeLine: {
    position: 'absolute',
    left: 11,
    top: 12,
    width: 2,
    backgroundColor: colors.border,
  },
  routeRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  routeDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.background,
  },
  routeDotMiddle: { borderColor: colors.textMuted },
  routeName: { color: colors.text, fontSize: 14, fontWeight: '600' },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagText: { color: colors.textMuted, fontSize: 11 },
  packet: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notification: {
    width: 260,
    padding: spacing.md - 4,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  notificationTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  notificationBody: { color: colors.textMuted, fontSize: 14 },
  notificationCode: { color: colors.accent, fontWeight: '700' },
  tap: {
    position: 'absolute',
    right: 46,
    bottom: 4,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
  },
  copied: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.success,
  },
  copiedText: { color: colors.background, fontSize: 13, fontWeight: '700' },
});
