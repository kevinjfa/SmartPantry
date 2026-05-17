import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';

import { colors, radii, spacing } from '@/utils/theme';

export type FeedbackTone = 'success' | 'info' | 'warning' | 'error';

type Props = {
  message?: string | null;
  tone?: FeedbackTone;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
};

const toneMeta: Record<FeedbackTone, {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  light: string;
  dark: string;
  accent: string;
}> = {
  success: {
    icon: 'check-circle-outline',
    light: colors.successSoft,
    dark: 'rgba(19,163,91,0.20)',
    accent: colors.success,
  },
  info: {
    icon: 'information-outline',
    light: colors.infoSoft,
    dark: 'rgba(37,99,235,0.24)',
    accent: colors.info,
  },
  warning: {
    icon: 'alert-outline',
    light: colors.warningSoft,
    dark: 'rgba(245,158,11,0.22)',
    accent: colors.warning,
  },
  error: {
    icon: 'alert-circle-outline',
    light: colors.dangerSoft,
    dark: 'rgba(239,68,68,0.20)',
    accent: colors.danger,
  },
};

export function FeedbackBanner({ message, tone = 'info', actionLabel, onAction, onDismiss }: Props) {
  const scheme = useColorScheme();

  if (!message) {
    return null;
  }

  const meta = toneMeta[tone];
  const isDark = scheme === 'dark';
  const textColor = isDark ? '#eef7f1' : colors.text;
  const backgroundColor = isDark ? meta.dark : meta.light;
  const borderColor = isDark ? `${meta.accent}99` : `${meta.accent}55`;

  return (
    <View
      style={[styles.banner, { backgroundColor, borderColor }]}
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
    >
      <MaterialCommunityIcons name={meta.icon} size={20} color={meta.accent} />
      <Text style={[styles.message, { color: textColor }]}>{message}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} style={styles.action} activeOpacity={0.85} accessibilityRole="button">
          <Text style={[styles.actionText, { color: meta.accent }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
      {onDismiss ? (
        <TouchableOpacity onPress={onDismiss} style={styles.dismiss} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Dismiss message">
          <MaterialCommunityIcons name="close" size={18} color={textColor} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 46,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  message: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
  },
  action: {
    minHeight: 32,
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '900',
  },
  dismiss: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
