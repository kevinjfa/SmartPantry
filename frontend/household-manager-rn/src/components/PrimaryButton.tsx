import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';

import { colors, radii, spacing } from '@/utils/theme';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'primary' | 'ghost' | 'danger';
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  tone = 'primary',
  icon,
  accessibilityLabel,
  accessibilityHint,
}: Props) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const backgroundColor =
    tone === 'primary' ? colors.primary : tone === 'danger' ? colors.danger : 'transparent';
  const borderColor =
    tone === 'ghost' ? (isDark ? 'rgba(255,255,255,0.16)' : colors.borderLight) : tone === 'danger' ? colors.danger : colors.primary;
  const textColor = tone === 'ghost' ? (isDark ? '#eef7f1' : colors.text) : '#ffffff';
  const iconColor = loading ? textColor : textColor;

  return (
    <TouchableOpacity
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor,
          borderColor,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <MaterialCommunityIcons name={icon} size={18} color={iconColor} /> : null}
          <Text style={[styles.label, { color: textColor }]}>{label}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  label: {
    fontWeight: '800',
    fontSize: 14,
    textAlign: 'center',
  },
});
