import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useColorScheme } from 'react-native';

import { colors, radii, spacing } from '@/utils/theme';

type Props = TextInputProps & {
  label: string;
  helperText?: string;
  errorText?: string | null;
  required?: boolean;
};

export function TextField({
  label,
  helperText,
  errorText,
  required,
  style,
  accessibilityLabel,
  accessibilityHint,
  ...props
}: Props) {
  const scheme = useColorScheme();
  const backgroundColor = scheme === 'dark' ? 'rgba(255,255,255,0.05)' : '#ffffff';
  const borderColor = errorText ? colors.danger : scheme === 'dark' ? 'rgba(255,255,255,0.12)' : colors.borderLight;
  const textColor = scheme === 'dark' ? '#eef7f1' : colors.text;
  const placeholderColor = scheme === 'dark' ? 'rgba(255,255,255,0.5)' : colors.muted;
  const helpColor = scheme === 'dark' ? 'rgba(255,255,255,0.62)' : colors.muted;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: textColor }]}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <TextInput
        placeholderTextColor={placeholderColor}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={errorText ?? accessibilityHint}
        style={[
          styles.input,
          {
            backgroundColor,
            borderColor,
            color: textColor,
          },
          style,
        ]}
        {...props}
      />
      {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
      {!errorText && helperText ? <Text style={[styles.helper, { color: helpColor }]}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 46,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
  },
  helper: {
    fontSize: 12,
    lineHeight: 17,
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
});
