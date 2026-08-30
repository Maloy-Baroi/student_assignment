import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { daysUntil, formatDate } from '../api/format';
import type { RequestSummary } from '../api/types';
import { colors, spacing } from '../theme';

import { StatusBadge } from './ui';

export function RequestCard({ item, onPress }: { item: RequestSummary; onPress: () => void }) {
  const days = daysUntil(item.deadline);
  const closing = days <= 3 && item.status !== 'COMPLETED' && item.status !== 'CANCELLED';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.neutralSoft }]}
    >
      <View style={styles.top}>
        <Text style={styles.reference}>{item.reference_number}</Text>
        <StatusBadge status={item.status} label={item.status_display} />
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {item.title}
      </Text>
      <View style={styles.bottom}>
        <Text style={styles.meta}>
          {item.request_type === 'PROJECT' ? 'Project' : 'Assignment'} · {formatDate(item.deadline)}
        </Text>
        {closing ? (
          <Text style={[styles.meta, { color: colors.warn }]}>
            {days <= 0 ? 'Due' : `${days}d left`}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 4,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  reference: { fontVariant: ['tabular-nums'], fontSize: 12, color: colors.muted },
  title: { fontSize: 15, fontWeight: '600', marginTop: 6, color: colors.ink },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  meta: { fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
});
