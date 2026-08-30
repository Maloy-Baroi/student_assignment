import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';

import { statusTone } from '../api/format';
import type { RequestStatus } from '../api/types';
import { colors, spacing } from '../theme';

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeading({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionHeading}>{children}</Text>;
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Mono({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.mono, style]}>{children}</Text>;
}

export function StatusBadge({ status, label }: { status: RequestStatus; label: string }) {
  const tone = statusTone(status);
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <Text style={[styles.badgeText, { color: tone.fg }]}>{label}</Text>
    </View>
  );
}

export function Alert({ children, tone = 'danger' }: { children: React.ReactNode; tone?: 'danger' | 'warn' }) {
  const palette =
    tone === 'warn'
      ? { bg: colors.warnSoft, fg: colors.warn }
      : { bg: '#FBEDED', fg: colors.danger };
  return (
    <View style={[styles.alert, { backgroundColor: palette.bg }]}>
      <Text style={{ color: palette.fg, fontSize: 13, lineHeight: 19 }}>{children}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  loading,
  disabled,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  const isDisabled = disabled || loading;
  const secondary = variant === 'secondary';
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.buttonSecondary : styles.buttonPrimary,
        (pressed || isDisabled) && { opacity: 0.65 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? colors.ink : colors.white} size="small" />
      ) : (
        <Text style={secondary ? styles.buttonSecondaryText : styles.buttonPrimaryText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        style={[styles.input, props.multiline && styles.inputMultiline]}
        {...props}
      />
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 4,
    padding: spacing.md,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  mono: { fontVariant: ['tabular-nums'], fontSize: 13, color: colors.ink },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
  alert: { padding: spacing.md, borderRadius: 4, marginBottom: spacing.md },
  button: {
    height: 46,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  buttonPrimaryText: { color: colors.white, fontWeight: '600', fontSize: 15 },
  buttonSecondaryText: { color: colors.ink, fontWeight: '600', fontSize: 15 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.white,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  hint: { fontSize: 12, color: colors.muted, marginTop: 5 },
  error: { fontSize: 12, color: colors.danger, marginTop: 5 },
  empty: {
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
    borderRadius: 4,
    padding: spacing.lg,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  h1: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
});
