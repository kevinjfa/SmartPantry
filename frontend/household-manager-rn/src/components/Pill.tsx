import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useColorScheme } from 'react-native';
import { colors, radii, spacing } from '@/utils/theme';

export function Pill({ text }: { text: string }) {
  const scheme = useColorScheme();
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.10)' : colors.borderLight,
        },
      ]}
    >
      <Text
        style={[
          styles.txt,
          {
            color: scheme === 'dark' ? 'rgba(255,255,255,0.75)' : colors.muted,
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  txt: {
    fontSize: 12,
    fontWeight: '600',
  },
});
