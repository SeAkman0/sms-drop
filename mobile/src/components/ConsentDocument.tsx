import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CONSENT_DATE,
  CONSENT_SECTIONS,
  CONSENT_TITLE,
  CONSENT_VERSION,
  type RateLimitRow,
} from '../legal/consent';
import { colors, radius, spacing } from '../theme';
import { text } from './ui';

/** `**kalın**` işaretlerini Text parçalarına çevirir. */
function RichText({ value }: { value: string }) {
  return (
    <Text style={styles.item}>
      {value.split('**').map((part, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={styles.bold}>
            {part}
          </Text>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </Text>
  );
}

/** Dar ekranda tablo yerine satır başına bir kart: Sınır / Neye göre / Limit. */
function RateLimitTable({ rows }: { rows: RateLimitRow[] }) {
  return (
    <View style={styles.table}>
      {rows.map((row) => (
        <View
          key={row.name}
          style={styles.row}
          accessible
          accessibilityLabel={`Sınır: ${row.name}. Neye göre: ${row.basis}. Limit: ${row.value}.`}>
          <View style={styles.rowTop}>
            <View style={styles.cell}>
              <Text style={styles.label}>Sınır</Text>
              <Text style={styles.rowName}>{row.name}</Text>
            </View>
            <View style={[styles.cell, styles.cellRight]}>
              <Text style={styles.label}>Limit</Text>
              <Text style={styles.rowValue}>{row.value}</Text>
            </View>
          </View>
          <Text style={styles.label}>Neye göre</Text>
          <Text style={text.muted}>{row.basis}</Text>
        </View>
      ))}
    </View>
  );
}

export function ConsentDocument() {
  return (
    <View style={styles.document}>
      <View style={styles.header}>
        <Text style={text.title} accessibilityRole="header">
          {CONSENT_TITLE}
        </Text>
        <Text style={text.muted}>
          Sürüm {CONSENT_VERSION} · {CONSENT_DATE}
        </Text>
      </View>
      {CONSENT_SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={text.heading} accessibilityRole="header">
            {section.title}
          </Text>
          {section.intro ? <Text style={styles.item}>{section.intro}</Text> : null}
          {section.table ? <RateLimitTable rows={section.table} /> : null}
          {section.items.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <Text style={styles.bullet}>•</Text>
              <RichText value={item} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  document: { gap: spacing.lg },
  header: { gap: spacing.xs },
  section: { gap: spacing.sm },
  bulletRow: { flexDirection: 'row', gap: spacing.sm },
  bullet: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
  item: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
  bold: { fontWeight: '700' },
  table: { gap: spacing.sm },
  row: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md - 4,
    gap: 2,
  },
  rowTop: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xs },
  cell: { flex: 1, gap: 2 },
  cellRight: { alignItems: 'flex-end' },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  rowName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  rowValue: { color: colors.accent, fontSize: 15, fontWeight: '700', textAlign: 'right' },
});
